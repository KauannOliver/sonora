const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function loadRoute(claim, blob = null) {
  const source = fs.readFileSync('app/api/transcribe/route.ts', 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } });
  const calls = [];
  class ApiError extends Error {
    constructor(status, code, message) { super(message); this.status = status; this.code = code; }
  }
  const modules = {
    'next/server': { NextResponse: { json: (body, options) => Response.json(body, options) } },
    '@vercel/blob': { get: async () => { calls.push('get'); return blob; }, del: async () => calls.push('delete') },
    '@/lib/constants': { TRANSCRIBE_CONFIG: { maxFileBytes: 25 * 1024 * 1024, allowedExtensions: ['.mp3'] } },
    '@/lib/server/errors': { ApiError, toErrorResponse: error => Response.json({ error: error.message }, { status: error.status || 500 }) },
    '@/lib/server/groq': { transcribeWithGroq: async () => ({}) },
    '@/lib/server/keys': { getDefaultGroqKeys: () => [] },
    '@/lib/server/quota': { redisCommand: async () => claim, isProviderExhausted: () => false },
    '@/lib/server/request': { getClientId: () => 'visitor', getUserKey: () => null, enforceRateLimit: async () => {} },
  };
  const exports = {};
  vm.runInNewContext(outputText, { exports, require: name => modules[name], Response, File, console });
  return { route: exports, calls };
}

test('AB-02: referência alheia ou reutilizada é rejeitada sem acessar o arquivo', async () => {
  const { route, calls } = loadRoute(0);
  const request = new Request('https://example.test/api/transcribe', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ pathname: 'sonora-uploads/11111111-1111-4111-8111-111111111111', filename: 'teste.mp3' }),
  });
  const response = await route.POST(request);
  assert.equal(response.status, 403);
  assert.equal(calls.length, 0);
});

test('AB-02: caminho externo é rejeitado antes de acessar o Blob', async () => {
  const { route, calls } = loadRoute(1);
  const request = new Request('https://example.test/api/transcribe', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ pathname: 'https://example.com/audio.mp3', filename: 'teste.mp3' }),
  });
  const response = await route.POST(request);
  assert.equal(response.status, 400);
  assert.equal(calls.length, 0);
});

test('AB-03: áudio maior que 25 MB é recusado e removido', async () => {
  const { route, calls } = loadRoute(1, { statusCode: 200, blob: { size: 25 * 1024 * 1024 + 1 } });
  const request = new Request('https://example.test/api/transcribe', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ pathname: 'sonora-uploads/11111111-1111-4111-8111-111111111111', filename: 'teste.mp3' }),
  });
  const response = await route.POST(request);
  assert.equal(response.status, 400);
  assert.deepEqual(calls, ['get', 'delete']);
});
