#!/usr/bin/env node
// sdd-progress.mjs — mantém o painel de execução do time en-sdd (docs/painel).
//
// Grava o estado em progress.json e progress.js (o mesmo conteúdo, o .js existe
// para a página funcionar aberta direto do disco, via file://, sem servidor).
// Sem dependências: Node 18+.
//
// Uso rápido:
//   node sdd-progress.mjs init --title "Spec 0007 — Exportação Parquet" --from-plan docs/specs/0007-x/plan.md
//   node sdd-progress.mjs start P1 --step "Lendo o contrato"
//   node sdd-progress.mjs progress P1 40 --step "Escrevendo os testes"
//   node sdd-progress.mjs done P1
//   node sdd-progress.mjs help

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const SCRIPT_PATH = fileURLToPath(import.meta.url);
const SCRIPT_DIR = path.dirname(SCRIPT_PATH);
const LOG_MAX = 300;
const SIZE_MIN = { pequeno: 15, medio: 40, 'médio': 40, grande: 90 };
const STATUSES = ['running', 'waiting', 'paused', 'blocked', 'done'];

const HELP = `Painel de execução en-sdd — comandos

  init     --title "..." [--project "..."] [--spec caminho] [--phase "Plano"]
           [--from-plan plan.md] [--force]        cria/reinicia o painel
  add      ID "Título" [--agent x] [--estimate min | --size pequeno|médio|grande]
           [--covers R1,R2] [--steps "a|b|c"]      cria ou atualiza uma tarefa
  start    ID [--step "texto"]                     tarefa entra em execução
  progress ID PERCENT [--step "texto"]             percentual estimado (0–99)
  step     ID "texto"                              só troca o passo atual
  steps    ID "a|b|c"                              define a checklist da tarefa
  check    ID N [N...]                             marca itens da checklist (1 = primeiro)
  done     ID [--note "..."]                       tarefa concluída (100%)
  block    ID "motivo"   |  unblock ID             bloqueio da tarefa
  skip     ID "motivo"                             tarefa pulada (fora do escopo)
  phase    "Implementação"                         fase do ciclo SDD
  status   running|waiting|paused|blocked|done [--message "..."]
  log      "texto" [--task ID] [--type info|decision|warn]
  finish   [--message "..."]                       encerra a execução
  show                                             resumo no terminal
  serve    [--port 4173]                           serve o painel em http://127.0.0.1
  sync-todos                                       (compatibilidade legada) importa JSON de to-dos; sem hook no Codex

Opções gerais: --dir pasta (padrão: docs/painel, ou a pasta deste script se ela já tiver o painel)
Variável de ambiente: SDD_PAINEL_DIR`;

// ---------- utilidades ----------
const now = () => new Date().toISOString();

function parseArgs(argv) {
  const pos = [];
  const opt = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) opt[key] = true;
      else { opt[key] = next; i++; }
    } else pos.push(a);
  }
  return { pos, opt };
}

function resolveDir(opt) {
  if (typeof opt.dir === 'string') return path.resolve(opt.dir);
  if (process.env.SDD_PAINEL_DIR) return path.resolve(process.env.SDD_PAINEL_DIR);
  if (fs.existsSync(path.join(SCRIPT_DIR, 'index.html'))) return SCRIPT_DIR;
  return path.resolve(process.env.SDD_PROJECT_DIR || process.cwd(), 'docs/painel');
}

function fail(msg) {
  console.error(`sdd-progress: ${msg}`);
  process.exit(1);
}

function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

// Trava simples (mkdir é atômico) para vários agentes atualizarem ao mesmo tempo.
function withLock(dir, fn) {
  const lock = path.join(dir, '.progress.lock');
  const started = Date.now();
  for (;;) {
    try { fs.mkdirSync(lock); break; } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      try {
        if (Date.now() - fs.statSync(lock).mtimeMs > 5000) { fs.rmSync(lock, { recursive: true, force: true }); continue; }
      } catch { /* a trava sumiu entre as chamadas */ }
      if (Date.now() - started > 8000) throw new Error('painel ocupado por outro processo há mais de 8 s');
      sleep(40);
    }
  }
  try { return fn(); } finally { fs.rmSync(lock, { recursive: true, force: true }); }
}

function writeAtomic(file, content) {
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, content);
  fs.renameSync(tmp, file);
}

function load(dir) {
  const file = path.join(dir, 'progress.json');
  if (!fs.existsSync(file)) throw new Error(`painel não iniciado em ${dir}. Rode "init" primeiro.`);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function save(dir, s) {
  s.updatedAt = now();
  s.seq = (s.seq || 0) + 1;
  if (s.log.length > LOG_MAX) s.log = s.log.slice(-LOG_MAX);
  const json = JSON.stringify(s, null, 2);
  writeAtomic(path.join(dir, 'progress.json'), json + '\n');
  writeAtomic(path.join(dir, 'progress.js'), `window.__SDD_PROGRESS__ = ${json};\n`);
}

function addLog(s, type, text, task) {
  const entry = { at: now(), type, text };
  if (task) entry.task = task;
  s.log.push(entry);
}

function findTask(s, id) {
  const t = s.tasks.find((x) => x.id === id);
  if (!t) throw new Error(`a tarefa ${id} não existe. Crie com "add ${id} \\"Título\\"".`);
  return t;
}

function pctFromSteps(t) {
  if (!t.steps || !t.steps.length) return null;
  return Math.round((100 * t.steps.filter((x) => x.done).length) / t.steps.length);
}

function bumpFromSteps(t) {
  const auto = pctFromSteps(t);
  if (auto !== null && t.status !== 'done') t.percent = Math.max(t.percent || 0, Math.min(99, auto));
}

function parseSteps(text) {
  return String(text).split('|').map((x) => x.trim()).filter(Boolean).map((x) => ({ text: x, done: false }));
}

function estimateFrom(opt, fallback) {
  if (opt.estimate !== undefined && !Number.isNaN(Number(opt.estimate))) return Math.max(1, Number(opt.estimate));
  if (typeof opt.size === 'string' && SIZE_MIN[opt.size.toLowerCase()]) return SIZE_MIN[opt.size.toLowerCase()];
  return fallback;
}

// Lê os passos de um plan.md no formato do template do en-sdd:
//   - [ ] **P1 — Título** · cobre R1, R2 · tamanho: pequeno · ...
//     - Agente: backend-dev
function parsePlan(file) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  const tasks = [];
  let cur = null;
  for (const line of lines) {
    const m = line.match(/^\s*-\s*\[([ xX])\]\s*\*\*\s*([A-Z]{0,3}\d+[a-z]?)\s*[—–-]\s*(.+?)\s*\*\*(.*)$/);
    if (m) {
      const rest = m[4] || '';
      const covers = ((rest.match(/cobre\s+([^·|]+)/i) || [])[1] || '')
        .split(/[,\s]+/).filter((x) => /^(R|CA|AB-?)\d+/i.test(x));
      const size = ((rest.match(/tamanho:\s*([A-Za-zÀ-ú]+)/i) || [])[1] || '').toLowerCase();
      const isDone = m[1].trim() !== '';
      cur = {
        id: m[2], title: m[3].trim(), agent: null,
        status: isDone ? 'done' : 'pending', percent: isDone ? 100 : 0,
        estimateMin: SIZE_MIN[size] || 30, covers, steps: [],
      };
      tasks.push(cur);
      continue;
    }
    if (cur) {
      const a = line.match(/^\s*-\s*Agente:\s*(.+)$/i);
      if (a) cur.agent = a[1].trim().replace(/`/g, '');
    }
  }
  return tasks;
}

function copyPage(dir) {
  const candidates = [path.join(SCRIPT_DIR, '..', 'assets', 'painel.html'), path.join(SCRIPT_DIR, 'index.html')];
  const src = candidates.find((f) => fs.existsSync(f));
  const dest = path.join(dir, 'index.html');
  if (src && path.resolve(src) !== path.resolve(dest)) fs.copyFileSync(src, dest);
  const selfDest = path.join(dir, 'sdd-progress.mjs');
  if (path.resolve(SCRIPT_PATH) !== path.resolve(selfDest)) fs.copyFileSync(SCRIPT_PATH, selfDest);
  const launcher = [path.join(SCRIPT_DIR, 'run-progress.ps1'), path.join(SCRIPT_DIR, 'sdd-progress.ps1')].find((f) => fs.existsSync(f));
  if (launcher && path.resolve(launcher) !== path.resolve(path.join(dir, 'sdd-progress.ps1'))) fs.copyFileSync(launcher, path.join(dir, 'sdd-progress.ps1'));
  const gi = path.join(dir, '.gitignore');
  if (!fs.existsSync(gi)) fs.writeFileSync(gi, '# estado ao vivo do painel — não versionar\nprogress.json\nprogress.js\n.progress.lock\n*.tmp\n');
  return Boolean(src);
}

// ---------- comandos ----------
function cmdInit(dir, pos, opt) {
  fs.mkdirSync(dir, { recursive: true });
  if (fs.existsSync(path.join(dir, 'progress.json')) && !opt.force) {
    throw new Error('o painel já existe. Use --force para recomeçar do zero.');
  }
  const hasPage = copyPage(dir);
  const s = {
    version: 1,
    project: typeof opt.project === 'string' ? opt.project : path.basename(process.env.SDD_PROJECT_DIR || process.cwd()),
    title: typeof opt.title === 'string' ? opt.title : 'Execução em andamento',
    spec: typeof opt.spec === 'string' ? opt.spec : undefined,
    phase: typeof opt.phase === 'string' ? opt.phase : 'Plano',
    status: 'running',
    message: undefined,
    startedAt: now(),
    tasks: [],
    log: [],
  };
  if (typeof opt['from-plan'] === 'string') {
    s.tasks = parsePlan(path.resolve(opt['from-plan']));
    if (!s.spec) s.spec = path.relative(process.cwd(), path.resolve(path.dirname(opt['from-plan']), 'spec.md'));
    addLog(s, 'info', `Painel iniciado a partir do plano (${s.tasks.length} passos).`);
  } else {
    addLog(s, 'info', 'Painel iniciado.');
  }
  save(dir, s);
  console.log(`Painel pronto em ${path.join(dir, 'index.html')}${hasPage ? '' : ' (atenção: painel.html não encontrado para copiar)'}`);
  console.log(`Abra no navegador ou rode: node ${path.relative(process.cwd(), path.join(dir, 'sdd-progress.mjs'))} serve`);
}

function cmdAdd(s, pos, opt) {
  const [id, title] = pos;
  if (!id) throw new Error('informe o ID da tarefa (ex.: P1).');
  let t = s.tasks.find((x) => x.id === id);
  if (!t) {
    if (!title) throw new Error('informe o título da nova tarefa.');
    t = { id, title, agent: null, status: 'pending', percent: 0, estimateMin: 30, covers: [], steps: [] };
    s.tasks.push(t);
    addLog(s, 'info', `Nova tarefa no plano: ${title}`, id);
  } else if (title) t.title = title;
  if (typeof opt.agent === 'string') t.agent = opt.agent;
  t.estimateMin = estimateFrom(opt, t.estimateMin);
  if (typeof opt.covers === 'string') t.covers = opt.covers.split(/[,\s]+/).filter(Boolean);
  if (typeof opt.steps === 'string') { t.steps = parseSteps(opt.steps); bumpFromSteps(t); }
}

function cmdStart(s, pos, opt) {
  const t = findTask(s, pos[0]);
  t.status = 'active';
  t.startedAt = t.startedAt || now();
  delete t.blockedReason;
  if (typeof opt.step === 'string') t.step = opt.step;
  if (s.status !== 'running') { s.status = 'running'; s.message = undefined; }
  addLog(s, 'start', `Começou: ${t.title}`, t.id);
}

function cmdProgress(s, pos, opt) {
  const t = findTask(s, pos[0]);
  const pct = Number(pos[1]);
  if (Number.isNaN(pct)) throw new Error('informe o percentual (0–99). Para 100%, use "done".');
  if (t.status === 'pending' || t.status === 'blocked') { t.status = 'active'; t.startedAt = t.startedAt || now(); }
  t.percent = Math.max(0, Math.min(99, Math.round(pct)));
  if (typeof opt.step === 'string' && opt.step !== t.step) {
    t.step = opt.step;
    addLog(s, 'progress', opt.step, t.id);
  }
}

function cmdStep(s, pos) {
  const t = findTask(s, pos[0]);
  if (!pos[1]) throw new Error('informe o texto do passo atual.');
  t.step = pos[1];
  addLog(s, 'progress', pos[1], t.id);
}

function cmdSteps(s, pos) {
  const t = findTask(s, pos[0]);
  if (!pos[1]) throw new Error('informe os itens separados por "|".');
  const prev = new Map((t.steps || []).map((x) => [x.text, x.done]));
  t.steps = parseSteps(pos[1]).map((x) => ({ ...x, done: prev.get(x.text) || false }));
  bumpFromSteps(t);
}

function cmdCheck(s, pos) {
  const t = findTask(s, pos[0]);
  const idx = pos.slice(1).map(Number);
  if (!idx.length || idx.some((n) => Number.isNaN(n))) throw new Error('informe o número do item (1 = primeiro).');
  for (const n of idx) {
    const item = t.steps[n - 1];
    if (!item) throw new Error(`a tarefa ${t.id} não tem o item ${n}.`);
    if (!item.done) { item.done = true; addLog(s, 'check', item.text, t.id); }
  }
  if (t.status === 'pending') { t.status = 'active'; t.startedAt = t.startedAt || now(); }
  bumpFromSteps(t);
}

function cmdDone(s, pos, opt) {
  const t = findTask(s, pos[0]);
  t.status = 'done';
  t.percent = 100;
  t.startedAt = t.startedAt || now();
  t.finishedAt = now();
  (t.steps || []).forEach((x) => { x.done = true; });
  delete t.step;
  if (typeof opt.note === 'string') t.note = opt.note;
  addLog(s, 'done', `Concluiu: ${t.title}`, t.id);
}

function cmdBlock(s, pos) {
  const t = findTask(s, pos[0]);
  t.status = 'blocked';
  t.blockedReason = pos[1] || 'Sem motivo informado';
  addLog(s, 'block', `Bloqueada: ${t.blockedReason}`, t.id);
}

function cmdUnblock(s, pos) {
  const t = findTask(s, pos[0]);
  t.status = t.startedAt ? 'active' : 'pending';
  delete t.blockedReason;
  addLog(s, 'info', 'Desbloqueada.', t.id);
}

function cmdSkip(s, pos) {
  const t = findTask(s, pos[0]);
  t.status = 'skipped';
  t.note = pos[1] || t.note;
  addLog(s, 'info', `Pulada${pos[1] ? `: ${pos[1]}` : ''}`, t.id);
}

function cmdPhase(s, pos) {
  if (!pos[0]) throw new Error('informe a fase (ex.: "Implementação").');
  s.phase = pos[0];
  addLog(s, 'phase', `Fase: ${pos[0]}`);
}

function cmdStatus(s, pos, opt) {
  const st = pos[0];
  if (!STATUSES.includes(st)) throw new Error(`status inválido. Use: ${STATUSES.join(', ')}.`);
  if (st === 'done' && s.tasks.some((t) => !['done', 'skipped'].includes(t.status))) throw new Error('existem tarefas incompletas; use done ou skip antes de encerrar.');
  s.status = st;
  s.message = typeof opt.message === 'string' ? opt.message : undefined;
  const label = { running: 'Retomou a execução', waiting: 'Aguardando você', paused: 'Execução pausada', blocked: 'Execução bloqueada', done: 'Execução concluída' }[st];
  addLog(s, st === 'waiting' ? 'wait' : st === 'blocked' ? 'block' : 'info', s.message ? `${label}: ${s.message}` : label);
}

function cmdLog(s, pos, opt) {
  if (!pos[0]) throw new Error('informe o texto.');
  addLog(s, typeof opt.type === 'string' ? opt.type : 'info', pos[0], typeof opt.task === 'string' ? opt.task : undefined);
}

function cmdFinish(s, pos, opt) {
  const incomplete = s.tasks.filter((t) => t.status !== 'done' && t.status !== 'skipped');
  if (incomplete.length) throw new Error(`tarefas incompletas: ${incomplete.map((t) => t.id).join(', ')}. Conclua ou justifique com skip antes de finish.`);
  s.status = 'done';
  s.finishedAt = now();
  s.message = typeof opt.message === 'string' ? opt.message : undefined;
  s.tasks.filter((t) => t.status === 'active').forEach((t) => { t.status = 'done'; t.percent = 100; t.finishedAt = now(); });
  addLog(s, 'done', s.message || 'Execução concluída.');
}

function cmdShow(dir) {
  const s = load(dir);
  const total = s.tasks.reduce((a, t) => a + (t.status === 'skipped' ? 0 : t.estimateMin || 1), 0) || 1;
  const done = s.tasks.reduce((a, t) => a + (t.status === 'skipped' ? 0 : ((t.estimateMin || 1) * (t.percent || 0)) / 100), 0);
  console.log(`${s.title} — ${s.phase} — ${s.status} — ${Math.round((100 * done) / total)}%`);
  for (const t of s.tasks) {
    const mark = { done: '[x]', active: '[>]', blocked: '[!]', skipped: '[-]' }[t.status] || '[ ]';
    console.log(`${mark} ${t.id.padEnd(4)} ${String(t.percent || 0).padStart(3)}%  ${t.title}${t.agent ? `  (${t.agent})` : ''}${t.step ? `  — ${t.step}` : ''}`);
  }
}

function cmdServe(dir, opt) {
  const port = Number(opt.port) || 4173;
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8' };
  http.createServer((req, res) => {
    let name = path.basename(decodeURIComponent(new URL(req.url, 'http://local').pathname));
    if (!name) name = 'index.html';
    const ext = path.extname(name);
    if (!types[ext]) { res.writeHead(404); res.end('não encontrado'); return; }
    fs.readFile(path.join(dir, name), (err, body) => {
      if (err) { res.writeHead(404); res.end('não encontrado'); return; }
      res.writeHead(200, { 'Content-Type': types[ext], 'Cache-Control': 'no-store' });
      res.end(body);
    });
  }).listen(port, '127.0.0.1', () => {
    console.log(`Painel em http://127.0.0.1:${port}/  (Ctrl+C para parar)`);
  });
}

// Hook PostToolUse do Claude Code: recebe no stdin o JSON da chamada à ferramenta de to-dos.
// Nunca falha alto — um hook com erro atrapalharia a sessão.
async function cmdSyncTodos(dir) {
  try {
    let raw = '';
    for await (const chunk of process.stdin) raw += chunk;
    const input = JSON.parse(raw || '{}');
    const todos = input?.tool_input?.todos;
    if (!Array.isArray(todos) || !fs.existsSync(path.join(dir, 'progress.json'))) return;
    withLock(dir, () => {
      const s = load(dir);
      const inProgress = todos.find((t) => t.status === 'in_progress');
      const current = inProgress ? (inProgress.activeForm || inProgress.content) : null;
      const active = s.tasks.find((t) => t.status === 'active');
      if (active && s.mode !== 'todos') {
        // Plano macro ativo: os to-dos viram a checklist da tarefa em execução.
        active.steps = todos.map((t) => ({ text: t.content, done: t.status === 'completed' }));
        if (current) active.step = current;
        bumpFromSteps(active);
      } else if (!s.tasks.length || s.mode === 'todos') {
        // Sem plano: os próprios to-dos são as tarefas.
        s.mode = 'todos';
        const prev = new Map(s.tasks.map((t) => [t.title, t]));
        s.tasks = todos.map((t, i) => {
          const p = prev.get(t.content) || {};
          const status = t.status === 'completed' ? 'done' : t.status === 'in_progress' ? 'active' : 'pending';
          return {
            ...p,
            id: `T${i + 1}`,
            title: t.content,
            status,
            percent: status === 'done' ? 100 : (p.percent || 0),
            step: status === 'active' ? (t.activeForm || t.content) : undefined,
            startedAt: p.startedAt || (status !== 'pending' ? now() : undefined),
            finishedAt: status === 'done' ? (p.finishedAt || now()) : undefined,
            estimateMin: p.estimateMin || 10,
            steps: p.steps || [],
          };
        });
        if (s.status !== 'done') s.status = 'running';
      } else {
        return;
      }
      if (current && current !== s.lastTodo) addLog(s, 'progress', current, active?.id);
      s.lastTodo = current || s.lastTodo;
      save(dir, s);
    });
  } catch { /* silencioso de propósito */ }
}

// ---------- entrada ----------
const MUTATIONS = {
  add: cmdAdd, start: cmdStart, progress: cmdProgress, step: cmdStep, steps: cmdSteps,
  check: cmdCheck, done: cmdDone, block: cmdBlock, unblock: cmdUnblock, skip: cmdSkip,
  phase: cmdPhase, status: cmdStatus, log: cmdLog, finish: cmdFinish,
};

const [cmd, ...rest] = process.argv.slice(2);
const { pos, opt } = parseArgs(rest);
const dir = resolveDir(opt);

try {
  if (!cmd || cmd === 'help' || cmd === '--help') console.log(HELP);
  else if (cmd === 'init') cmdInit(dir, pos, opt);
  else if (cmd === 'show' || cmd === 'list') cmdShow(dir);
  else if (cmd === 'serve') cmdServe(dir, opt);
  else if (cmd === 'sync-todos') { await cmdSyncTodos(dir); process.exit(0); }
  else if (MUTATIONS[cmd]) withLock(dir, () => { const s = load(dir); MUTATIONS[cmd](s, pos, opt); save(dir, s); });
  else fail(`comando desconhecido "${cmd}". Rode "help".`);
} catch (e) {
  fail(e.message);
}
