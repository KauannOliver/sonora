// ### gerenciador em memoria de cotas gratuitas e controle de esgotamento de provedores ###
import type { Provider, QuotaInfo, UsageResponse } from "@/types/api";

export type Service = "tts" | "transcribe";

const SERVICE_PROVIDER: Record<Service, Provider> = {
  tts: "elevenlabs",
  transcribe: "groq",
};

interface QuotaStore {
  exhausted: Partial<Record<Provider, number>>;
}

const g = globalThis as unknown as { __sonoraQuota?: QuotaStore };
const store: QuotaStore = g.__sonoraQuota ?? { exhausted: {} };
g.__sonoraQuota = store;

function readLimit(envName: string, fallback: number): number {
  const raw = process.env[envName];
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isSafeInteger(value) && value >= 0 ? value : fallback;
}

export function getLimits(): Record<Service, number> {
  return {
    tts: readLimit("FREE_TTS_CHARS_PER_DAY", 1000),
    transcribe: readLimit("FREE_TRANSCRIPTIONS_PER_DAY", 10),
  };
}

export function nextResetDate(): Date {
  const date = new Date();
  date.setUTCHours(24, 0, 0, 0);
  return date;
}

// ### verifica se a chave integrada do site esta temporariamente esgotada ###
export function isProviderExhausted(provider: Provider): boolean {
  const until = store.exhausted[provider];
  if (!until) return false;
  if (Date.now() >= until) {
    delete store.exhausted[provider];
    return false;
  }
  return true;
}

// ### calcula os segundos restantes de bloqueio temporario ###
export function providerExhaustedSecondsLeft(provider: Provider): number | undefined {
  const until = store.exhausted[provider];
  if (!until) return undefined;
  return Math.max(0, Math.ceil((until - Date.now()) / 1000));
}

// ### marca um provedor como esgotado ate data especificada ###
export function markProviderExhausted(provider: Provider, untilMs: number) {
  store.exhausted[provider] = untilMs;
  console.warn(`[Quota] Chave padrão de ${provider} marcada como esgotada até ${new Date(untilMs).toISOString()}`);
}

// ### limpa o status de esgotamento de um provedor ###
export function clearProviderExhausted(provider: Provider) {
  delete store.exhausted[provider];
}

const RESERVE_SCRIPT = `
local visitor = tonumber(redis.call('GET', KEYS[1]) or '0')
local global = tonumber(redis.call('GET', KEYS[2]) or '0')
local amount = tonumber(ARGV[1])
if visitor + amount > tonumber(ARGV[2]) or global + amount > tonumber(ARGV[3]) then
  return {0, visitor, global}
end
visitor = redis.call('INCRBY', KEYS[1], amount)
global = redis.call('INCRBY', KEYS[2], amount)
redis.call('EXPIRE', KEYS[1], ARGV[4])
redis.call('EXPIRE', KEYS[2], ARGV[4])
return {1, visitor, global}
`;

export async function redisCommand(command: unknown[]): Promise<unknown> {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw new Error("Controle de cotas indisponível");
  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error("Controle de cotas indisponível");
  const data = await response.json();
  if (data.error) throw new Error("Controle de cotas indisponível");
  return data.result;
}

async function keys(clientId: string, service: Service): Promise<[string, string]> {
  const bytes = new TextEncoder().encode(clientId);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  const id = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join("");
  const date = new Date().toISOString().slice(0, 10);
  return [`sonora:quota:${date}:${service}:${id}`, `sonora:quota:${date}:${service}:global`];
}

export async function reserveQuota(clientId: string, service: Service, amount: number): Promise<QuotaInfo> {
  const limit = getLimits()[service];
  const globalLimit = service === "tts" ? 10000 : 50;
  const keyNames = await keys(clientId, service);
  const ttl = Math.max(1, Math.ceil((nextResetDate().getTime() - Date.now()) / 1000));
  const result = await redisCommand(["EVAL", RESERVE_SCRIPT, 2, ...keyNames, amount, limit, globalLimit, ttl]) as number[];
  const used = Number(result[1]);
  return { used, limit, remaining: result[0] ? Math.max(0, limit - used) : 0, providerExhausted: !result[0] || isProviderExhausted(SERVICE_PROVIDER[service]) };
}

export async function getQuota(clientId: string, service: Service): Promise<QuotaInfo> {
  const limit = getLimits()[service];
  const keyNames = await keys(clientId, service);
  const result = await redisCommand(["MGET", ...keyNames]) as (string | null)[];
  const used = Number(result[0] || 0);
  const globalLimit = service === "tts" ? 10000 : 50;
  return { used, limit, remaining: Math.max(0, Math.min(limit - used, globalLimit - Number(result[1] || 0))), providerExhausted: isProviderExhausted(SERVICE_PROVIDER[service]) };
}

export async function getUsage(clientId: string): Promise<UsageResponse> {
  const [tts, transcribe] = await Promise.all([getQuota(clientId, "tts"), getQuota(clientId, "transcribe")]);
  return { tts, transcribe, resetsAt: nextResetDate().toISOString() };
}
