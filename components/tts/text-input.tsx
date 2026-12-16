// ### componente de entrada de texto com contador de caracteres e atalhos de clipboard ###
"use client";

import React from "react";
import { TTS_CONFIG } from "@/lib/constants";
import { FileText, Trash2, Clipboard } from "lucide-react";

interface TextInputProps {
  text: string;
  onChange: (val: string) => void;
  disabled?: boolean;
}

export function TextInput({ text, onChange, disabled }: TextInputProps) {
  const currentLength = text.length;
  const maxLength = TTS_CONFIG.maxCharacters;
  const isNearLimit = currentLength > maxLength * 0.9;
  const isOverLimit = currentLength > maxLength;

  // ### colar conteudo direto da area de transferencia ###
  const handlePaste = async () => {
    try {
      const clipText = await navigator.clipboard.readText();
      if (clipText) {
        onChange(text + (text ? "\n" : "") + clipText);
      }
    } catch {
      // ### ignora erro de clipboard se bloqueado pelo navegador ###
    }
  };

  // ### limpar todo o texto da caixa ###
  const handleClear = () => {
    onChange("");
  };

  return (
    <div className="space-y-2">
      {/* ### cabecalho com rotulo e botoes de acao rapida ### */}
      <div className="flex items-center justify-between">
        <label htmlFor="tts-text-input" className="label">
          <FileText className="w-4 h-4 text-action" />
          <span>Roteiro</span>
        </label>

        <div className="flex items-center gap-2">
          {text.length > 0 && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              className="text-xs text-secondary hover:text-danger transition-colors inline-flex items-center gap-1"
              title="Limpar texto"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Limpar</span>
            </button>
          )}

          {!disabled && (
            <button
              type="button"
              onClick={handlePaste}
              className="text-xs text-action hover:text-action transition-colors inline-flex items-center gap-1"
              title="Colar da área de transferência"
            >
              <Clipboard className="w-3.5 h-3.5" />
              <span>Colar</span>
            </button>
          )}
        </div>
      </div>

      {/* ### area de texto com estilos de foco e aviso de limite ### */}
      <div className="relative">
        <textarea
          id="tts-text-input"
          value={text}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          placeholder="Escreva ou cole o texto da sua narração…"
          rows={9}
          aria-invalid={isOverLimit} aria-describedby="char-count"
          className={`input resize-y min-h-[140px] text-sm leading-relaxed p-4 ${
            isOverLimit
              ? "border-rose-500 focus:border-rose-500 focus:ring-rose-500/20"
              : ""
          }`}
        />

        {/* ### contador de caracteres com destaque visual por limite ### */}
        <div id="char-count" className="flex justify-end mt-2">
          <span
            className={`text-xs font-mono px-2 py-0.5 rounded-md ${
              isOverLimit
                ? "bg-rose-500/20 text-danger border border-rose-500/30 font-bold"
                : isNearLimit
                ? "bg-soft text-action border border-accent"
                : "bg-transparent text-secondary border border-line"
            }`}
          >
            {currentLength.toLocaleString("pt-BR")} / {maxLength.toLocaleString("pt-BR")} caracteres
          </span>
        </div>
      </div>
    </div>
  );
}
