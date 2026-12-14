// ### rota de api para transcricao de audio em lote com groq whisper large v3 ###
import { NextResponse } from "next/server";
import { del, get } from "@vercel/blob";
import { TRANSCRIBE_CONFIG } from "@/lib/constants";
import { ApiError, toErrorResponse } from "@/lib/server/errors";
import { transcribeWithGroq } from "@/lib/server/groq";
import { getDefaultGroqKeys } from "@/lib/server/keys";
import {
  reserveQuota,
  redisCommand,
  isProviderExhausted,
  providerExhaustedSecondsLeft,
} from "@/lib/server/quota";
import { enforceRateLimit, getClientId, getUserKey } from "@/lib/server/request";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(req: Request) {
  try {
    const clientId = getClientId(req);
    const userKey = getUserKey(req, "groq");

    // ### controle de taxa de chamadas por ip ###
    await enforceRateLimit(`stt:${clientId}`, userKey ? 40 : 15);

    let file: File;
    if (req.headers.get("content-type")?.includes("application/json")) {
      const body = await req.json();
      const pathname = body?.pathname;
      const filename = body?.filename;
      if (typeof pathname !== "string" || !/^sonora-uploads\/[0-9a-f-]{36}$/.test(pathname) || typeof filename !== "string" || filename.length > 255) {
        throw new ApiError(400, "BAD_REQUEST", "Referência de áudio inválida.");
      }
      const claimed = await redisCommand(["EVAL", "if redis.call('GET',KEYS[1]) == ARGV[1] then return redis.call('DEL',KEYS[1]) else return 0 end", 1, `sonora:upload:${pathname}`, clientId]);
      if (claimed !== 1) throw new ApiError(403, "FORBIDDEN", "Este envio expirou ou já foi utilizado.");
      try {
        const blob = await get(pathname, { access: "private", useCache: false });
        if (!blob || blob.statusCode !== 200 || blob.blob.size > TRANSCRIBE_CONFIG.maxFileBytes) {
          throw new ApiError(400, "BAD_REQUEST", "Áudio indisponível ou maior que 25 MB.");
        }
        const data = await new Response(blob.stream).arrayBuffer();
        file = new File([data], filename, { type: blob.blob.contentType });
      } finally {
        await del(pathname).catch(() => console.warn("Não foi possível excluir o áudio temporário"));
      }
    } else {
      let form: FormData;
      try {
        form = await req.formData();
      } catch {
        throw new ApiError(400, "BAD_REQUEST", "Envie o áudio como multipart/form-data no campo 'file'.");
      }
      const input = form.get("file");
      if (!input || typeof input === "string") {
        throw new ApiError(400, "BAD_REQUEST", "Nenhum arquivo de áudio foi enviado.");
      }
      file = input;
    }

    const name = file.name.toLowerCase();
    const okExt = TRANSCRIBE_CONFIG.allowedExtensions.some((ext) => name.endsWith(ext));
    if (!okExt && !file.type.startsWith("audio/") && !file.type.startsWith("video/")) {
      throw new ApiError(400, "BAD_REQUEST", "Formato não suportado. Envie MP3, WAV, M4A, OGG, WEBM ou FLAC.");
    }
    if (file.size === 0) {
      throw new ApiError(400, "BAD_REQUEST", "O arquivo de áudio está vazio.");
    }
    if (file.size > TRANSCRIBE_CONFIG.maxFileBytes) {
      throw new ApiError(413, "BAD_REQUEST", "O arquivo excede o limite de 25 MB por áudio.");
    }

    // ### processamento com chave pessoal do usuario se fornecida ###
    if (userKey) {
      const result = await transcribeWithGroq(file, [{ name: "Sua chave Groq", key: userKey }], true);
      return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
    }

    // ### chaves padrao integradas do sonora para cota gratuita ###
    const keys = getDefaultGroqKeys();
    if (keys.length === 0 || isProviderExhausted("groq")) {
      const wait = providerExhaustedSecondsLeft("groq");
      throw new ApiError(
        429,
        "FREE_LIMIT_REACHED",
        "O limite gratuito de Sonora Scribe do site foi atingido. Cadastre sua própria chave Groq (é grátis) para continuar.",
        "groq",
        wait
      );
    }

    // ### verificacao de cota diaria do visitante ###
    const quota = await reserveQuota(clientId, "transcribe", 1);
    if (quota.providerExhausted) {
      throw new ApiError(
        429,
        "FREE_LIMIT_REACHED",
        "A cota gratuita de transcrições foi atingida. Cadastre sua própria chave Groq para continuar.",
        "groq"
      );
    }

    const result = await transcribeWithGroq(file, keys, false);

    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "no-store",
        "X-Free-Remaining": String(quota.remaining),
      },
    });
  } catch (err) {
    return toErrorResponse(err, "groq", "API Transcribe");
  }
}
