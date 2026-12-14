import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { TRANSCRIBE_CONFIG } from "@/lib/constants";
import { redisCommand } from "@/lib/server/quota";
import { enforceRateLimit, getClientId } from "@/lib/server/request";

export async function POST(request: Request) {
  try {
    const body = await request.json() as HandleUploadBody;
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (!/^sonora-uploads\/[0-9a-f-]{36}$/.test(pathname)) throw new Error("Caminho inválido");
        const client = getClientId(request);
        await enforceRateLimit(`upload:${client}`, 10);
        await enforceRateLimit("upload:global", 50);
        const claimed = await redisCommand(["SET", `sonora:upload:${pathname}`, client, "EX", 1800, "NX"]);
        if (claimed !== "OK") throw new Error("Envio já iniciado");
        return { maximumSizeInBytes: TRANSCRIBE_CONFIG.maxFileBytes, validUntil: Date.now() + 10 * 60 * 1000, addRandomSuffix: false, allowOverwrite: false };
      },
    });
    return Response.json(result);
  } catch {
    return Response.json({ error: "Não foi possível iniciar o envio do áudio." }, { status: 400 });
  }
}
