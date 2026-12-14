import { USER_KEY_HEADERS } from "@/lib/constants";
import type { Provider } from "@/types/api";
import { ApiError } from "./errors";
import { redisCommand } from "./quota";

/** Identifica o visitante pelo IP (atrás de proxy usa x-forwarded-for). */
export function getClientId(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  const ip =
    (forwarded ? forwarded.split(",")[0].trim() : "") ||
    req.headers.get("x-real-ip") ||
    req.headers.get("cf-connecting-ip") ||
    "local";
  return ip;
}

/** Lê a chave pessoal enviada pelo navegador (se houver). Nunca é armazenada. */
export function getUserKey(req: Request, provider: Provider): string | null {
  const raw = req.headers.get(USER_KEY_HEADERS[provider]);
  if (!raw) return null;
  const key = raw.trim();
  if (key.length < 10 || key.length > 256 || /\s/.test(key)) return null;
  return key;
}

export async function enforceRateLimit(id: string, limit: number) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(id));
  const key = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join("");
  const count = Number(await redisCommand(["EVAL", "local n=redis.call('INCR',KEYS[1]); if n == 1 then redis.call('EXPIRE',KEYS[1],60) end; return n", 1, `sonora:rate:${key}`]));
  if (count > limit) {
    throw new ApiError(429, "RATE_LIMIT", "Muitas solicitações. Aguarde um minuto e tente novamente.", undefined, 60);
  }
}
