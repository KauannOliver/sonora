import { NextResponse } from "next/server";
import { getUsage } from "@/lib/server/quota";
import { getClientId } from "@/lib/server/request";

export const dynamic = "force-dynamic";

/** Retorna o consumo da cota gratuita do visitante atual. */
export async function GET(req: Request) {
  try {
    return NextResponse.json(await getUsage(getClientId(req)), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json({ error: "Cota temporariamente indisponível." }, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
