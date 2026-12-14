// ### rota de api para sintese neural de voz com elevenlabs multilingual v2 ###
import { synthesize } from "@/lib/server/elevenlabs";
import { ApiError, toErrorResponse } from "@/lib/server/errors";
import { getDefaultElevenLabsKey } from "@/lib/server/keys";
import { reserveQuota, isProviderExhausted } from "@/lib/server/quota";
import { enforceRateLimit, getClientId, getUserKey } from "@/lib/server/request";
import { generateAudioFilename } from "@/lib/utils";
import { TTS_CONFIG } from "@/lib/constants";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const clientId = getClientId(req);
    const userKey = getUserKey(req, "elevenlabs");

    // ### limite de requisicoes simultaneas para protecao ###
    await enforceRateLimit(`tts:${clientId}`, userKey ? 30 : 10);

    let body: any;
    try {
      body = await req.json();
    } catch {
      throw new ApiError(400, "BAD_REQUEST", "Formato de requisição inválido.");
    }

    const { text, voiceId, voiceSettings } = body ?? {};
    if (!text || typeof text !== "string" || !text.trim()) {
      throw new ApiError(400, "BAD_REQUEST", "O texto para geração é obrigatório.");
    }
    if (!voiceId || typeof voiceId !== "string") {
      throw new ApiError(400, "BAD_REQUEST", "Selecione uma voz para continuar.");
    }

    const chars = text.trim().length;
    if (chars > TTS_CONFIG.maxCharacters) {
      throw new ApiError(400, "BAD_REQUEST", "O texto excede o limite permitido.");
    }
    let apiKey = userKey;
    let remaining: number | undefined;

    // ### sem chave pessoal: usa a chave padrao do sonora com respeito a cota gratuita ###
    if (!apiKey) {
      apiKey = getDefaultElevenLabsKey();
      if (!apiKey || isProviderExhausted("elevenlabs")) {
        throw new ApiError(
          402,
          "FREE_LIMIT_REACHED",
          "O limite gratuito de Sonora Voice do site acabou. Cadastre sua própria chave ElevenLabs (é grátis) para continuar.",
          "elevenlabs"
        );
      }

      const quota = await reserveQuota(clientId, "tts", chars);
      if (quota.providerExhausted) {
        throw new ApiError(
          402,
          "FREE_LIMIT_REACHED",
          "A cota gratuita disponível para este texto foi atingida. Reduza o texto ou use sua própria chave ElevenLabs.",
          "elevenlabs"
        );
      }
      remaining = quota.remaining;
    }

    const audio = await synthesize({ apiKey, isUserKey: !!userKey }, { text, voiceId, voiceSettings });

    const headers: Record<string, string> = {
      "Content-Type": "audio/mpeg",
      "Content-Disposition": `inline; filename="${generateAudioFilename()}"`,
      "Cache-Control": "no-store",
    };

    if (!userKey) {
      headers["X-Free-Remaining"] = String(remaining);
    }

    return new Response(audio, { status: 200, headers });
  } catch (err) {
    return toErrorResponse(err, "elevenlabs", "API TTS");
  }
}
