"use client";

import React, { useState } from "react";
import { ClientVoiceSettings } from "@/types/elevenlabs";
import { TTS_CONFIG } from "@/lib/constants";
import { ChevronDown, ChevronUp, RotateCcw, Sliders } from "lucide-react";

interface AdvancedSettingsProps {
  settings: ClientVoiceSettings;
  onChange: (newSettings: ClientVoiceSettings) => void;
  disabled?: boolean;
}

export function AdvancedSettings({ settings, onChange, disabled }: AdvancedSettingsProps) {
  const [isOpen, setIsOpen] = useState(false);

  const handleReset = () => {
    onChange({ ...TTS_CONFIG.defaultSettings });
  };

  const isModified =
    settings.stability !== TTS_CONFIG.defaultSettings.stability ||
    settings.similarityBoost !== TTS_CONFIG.defaultSettings.similarityBoost ||
    settings.style !== TTS_CONFIG.defaultSettings.style ||
    settings.speed !== TTS_CONFIG.defaultSettings.speed ||
    settings.useSpeakerBoost !== TTS_CONFIG.defaultSettings.useSpeakerBoost;

  return (
    <div className="border border-line rounded-2xl bg-muted overflow-hidden">
      {/* Header bar */}
      <div className="p-3 flex flex-wrap items-center justify-between">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-action" />
          <span className="text-xs font-semibold text-secondary">Estilo de voz:</span>
          <span className="text-xs font-bold text-action bg-soft px-2 py-0.5 rounded-full border border-accent">
            {isModified ? "Personalizado" : "Natural padrão"}
          </span>
        </div>

        <button
          type="button"
          disabled={disabled}
          aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary hover:text-ink transition-colors"
        >
          <span>{isOpen ? "Ocultar ajustes" : "Ajustes avançados"}</span>
          {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {isOpen && (
        <div className="p-5 pt-3 border-t border-line space-y-5 bg-muted animate-fade-in">
          {/* Estabilidade */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-ink">Estabilidade</span>
              <span className="font-mono text-action">{settings.stability.toFixed(2)}</span>
            </div>
            <input
              type="range" aria-label="Estabilidade"
              min="0"
              max="1"
              step="0.05"
              disabled={disabled}
              value={settings.stability}
              onChange={(e) =>
                onChange({ ...settings, stability: parseFloat(e.target.value) })
              }
              className="w-full"
            />
            <p className="text-xs text-secondary">
              Valores menores tornam a fala mais dinâmica e expressiva. Valores maiores deixam o tom mais estável e uniforme.
            </p>
          </div>

          {/* Similaridade */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-ink">Similaridade (Clareza)</span>
              <span className="font-mono text-action">
                {settings.similarityBoost.toFixed(2)}
              </span>
            </div>
            <input
              type="range" aria-label="Similaridade"
              min="0"
              max="1"
              step="0.05"
              disabled={disabled}
              value={settings.similarityBoost}
              onChange={(e) =>
                onChange({ ...settings, similarityBoost: parseFloat(e.target.value) })
              }
              className="w-full"
            />
            <p className="text-xs text-secondary">
              Preserva a fidelidade máxima da voz original contra artefatos sonoros.
            </p>
          </div>

          {/* Estilo */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-ink">Exagero de Estilo</span>
              <span className="font-mono text-action">{settings.style.toFixed(2)}</span>
            </div>
            <input
              type="range" aria-label="Exagero de estilo"
              min="0"
              max="1"
              step="0.05"
              disabled={disabled}
              value={settings.style}
              onChange={(e) =>
                onChange({ ...settings, style: parseFloat(e.target.value) })
              }
              className="w-full"
            />
            <p className="text-xs text-secondary">
              Intensifica a interpretação dramática e nuance emocional da voz.
            </p>
          </div>

          {/* Velocidade */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-ink">Velocidade da Narração</span>
              <span className="font-mono text-action">{settings.speed.toFixed(2)}x</span>
            </div>
            <input
              type="range" aria-label="Velocidade"
              min="0.7"
              max="1.2"
              step="0.05"
              disabled={disabled}
              value={settings.speed}
              onChange={(e) =>
                onChange({ ...settings, speed: parseFloat(e.target.value) })
              }
              className="w-full"
            />
            <p className="text-xs text-secondary">
              Ajuste entre 0.7x (mais lento e pausado) a 1.2x (mais acelerado).
            </p>
          </div>

          {/* Speaker Boost Toggle */}
          <div className="pt-2 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-ink block">
                Fidelidade de Timbre (Speaker Boost)
              </span>
              <span className="text-xs text-secondary block">
                Otimiza a similaridade tonal com o falante original.
              </span>
            </div>

            <button
              type="button"
              role="switch" aria-label="Reforçar a voz"
              aria-checked={settings.useSpeakerBoost}
              disabled={disabled}
              onClick={() =>
                onChange({ ...settings, useSpeakerBoost: !settings.useSpeakerBoost })
              }
              className={`w-11 h-6 rounded-full transition-colors relative flex items-center px-0.5 ${
                settings.useSpeakerBoost ? "bg-action" : "bg-track"
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full bg-white shadow-sm transform transition-transform ${
                  settings.useSpeakerBoost ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* Reset button */}
          {isModified && (
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                disabled={disabled}
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-action hover:text-action"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restaurar padrão Natural</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
