// ### componente de faixa de notificacao da cota de uso do portal sonora ###
"use client";

import React from "react";
import { useApiKeys } from "./api-keys-context";
import type { Provider } from "@/types/api";
import { Sparkles, Key, AlertTriangle, CheckCircle2 } from "lucide-react";

interface QuotaBannerProps {
  provider: Provider;
}

export function QuotaBanner({ provider }: QuotaBannerProps) {
  const { hasKey, usage, openModal, usageUnavailable } = useApiKeys();

  const isCustom = hasKey(provider);
  const quota = provider === "elevenlabs" ? usage?.tts : usage?.transcribe;

  if (usageUnavailable) {
    return <p role="status" className="rounded-xl border border-accent bg-soft p-3 text-xs text-action">O serviço está temporariamente indisponível. Tente novamente em instantes.</p>;
  }

  // ### estado com chave propria ativada pelo usuario ###
  if (isCustom) {
    return (
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 text-xs text-success">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-success flex-shrink-0" />
          <span>
            <strong>Sua chave própria de {provider === "elevenlabs" ? "ElevenLabs" : "Groq"} está ativa:</strong> o uso segue os limites da sua conta.
          </span>
        </div>
        <button
          type="button"
          onClick={() => openModal(provider)}
          className="underline hover:text-ink transition-colors text-xs font-medium flex-shrink-0"
        >
          Gerenciar
        </button>
      </div>
    );
  }

  // ### sem dados de cota disponiveis ainda ###
  if (!quota) {
    return null;
  }

  const isExhausted = quota.remaining <= 0 || quota.providerExhausted;
  const isLow = quota.remaining > 0 && quota.remaining <= (provider === "elevenlabs" ? 250 : 2);

  // ### aviso de cota gratuita do dia esgotada ###
  if (isExhausted) {
    return (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-accent bg-soft text-xs text-action animate-fade-in">
        <div className="flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 text-action flex-shrink-0" />
          <span>
            <strong>Limite gratuito diário atingido:</strong> insira sua chave gratuita de {provider === "elevenlabs" ? "ElevenLabs" : "Groq"} para continuar usando o Sonora sem interrupções.
          </span>
        </div>
        <button
          type="button"
          onClick={() =>
            openModal(
              provider,
              `O limite gratuito diário de ${
                provider === "elevenlabs" ? "Sonora Voice (TTS)" : "Sonora Scribe (STT)"
              } do site acabou hoje. Insira sua chave para continuar.`
            )
          }
          className="btn-primary btn-sm flex-shrink-0 text-xs py-1.5 px-3.5 inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Key className="w-3.5 h-3.5" />
          <span>Adicionar chave grátis</span>
        </button>
      </div>
    );
  }

  // ### banner informando saldo restante da cota gratuita ###
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-2 rounded-xl border border-line bg-muted text-xs text-secondary">
      <div className="flex items-center gap-2">
        <Sparkles className="w-3.5 h-3.5 text-action flex-shrink-0" />
        <span>
          <strong className="text-ink">
            {provider === "elevenlabs"
              ? `${quota.remaining.toLocaleString("pt-BR")} caracteres disponíveis`
              : `${quota.remaining} transcrições disponíveis`}
          </strong>{" "}
          de {provider === "elevenlabs" ? quota.limit.toLocaleString("pt-BR") : quota.limit} por dia
        </span>
        {isLow && (
          <span className="text-xs text-action font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-soft border border-accent">
            Quase no fim
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={() => openModal(provider)}
        className="inline-flex items-center gap-1 text-xs text-action hover:text-action hover:underline transition-colors flex-shrink-0"
      >
        <Key className="w-3 h-3" />
        <span>Usar chave própria</span>
      </button>
    </div>
  );
}
