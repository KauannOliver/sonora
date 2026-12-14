const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const { webcrypto } = require('node:crypto');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');

const execFileAsync = promisify(execFile);
const container = process.env.SONORA_TEST_REDIS_CONTAINER;

function load(env, fetchImpl) {
  const source = fs.readFileSync(path.join(__dirname, '../lib/server/quota.ts'), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } });
  const exports = {};
  vm.runInNewContext(outputText, { exports, process: { env }, fetch: fetchImpl, crypto: webcrypto, TextEncoder, Uint8Array, AbortSignal, console });
  return exports;
}

test('AB-04: reserva falha quando Redis não está configurado', async () => {
  const quota = load({}, fetch);
  await assert.rejects(quota.reserveQuota('visitante', 'tts', 1), /indisponível/);
});

test('AB-01: reservas concorrentes respeitam os limites por visitante e do site', { skip: !container }, async () => {
  if (container !== 'sonora-quota-verification') throw new Error('Use o contêiner de teste dedicado');
  await execFileAsync('docker', ['exec', container, 'redis-cli', '-n', '15', 'FLUSHDB']);
  const fetchRedis = async (_url, options) => {
    const command = JSON.parse(options.body).map(String);
    const { stdout } = await execFileAsync('docker', ['exec', container, 'redis-cli', '-n', '15', '--json', ...command]);
    return { ok: true, json: async () => ({ result: JSON.parse(stdout) }) };
  };
  const quota = load({ UPSTASH_REDIS_REST_URL: 'https://test.invalid', UPSTASH_REDIS_REST_TOKEN: 'test' }, fetchRedis);
  const sameVisitor = await Promise.all(Array.from({ length: 12 }, () => quota.reserveQuota('visitante-a', 'transcribe', 1)));
  assert.equal(sameVisitor.filter(item => !item.providerExhausted).length, 10);
  const global = await Promise.all(Array.from({ length: 45 }, (_, i) => quota.reserveQuota(`visitante-${i}`, 'transcribe', 1)));
  assert.equal(global.filter(item => !item.providerExhausted).length, 40);
});
