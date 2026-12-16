"use client";

import React, { useState, useRef, useEffect } from "react";
import { VoiceItem } from "@/types/elevenlabs";
import { VoicePreview } from "./voice-preview";
import { Mic2, Search, AlertCircle, RefreshCw, Check } from "lucide-react";

interface VoiceSelectorProps {
  voices: VoiceItem[];
  selectedVoiceId: string;
  onSelectVoice: (voiceId: string) => void;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  hasPtBr: boolean;
}

export function VoiceSelector({
  voices,
  selectedVoiceId,
  onSelectVoice,
  isLoading,
  error,
  onRetry,
  hasPtBr,
}: VoiceSelectorProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [activePreviewId, setActivePreviewId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const handlePlayPreview = (voiceId: string, previewUrl?: string | null) => {
    if (!previewUrl) return;

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }

    const audio = new Audio(previewUrl);
    audioRef.current = audio;
    setActivePreviewId(voiceId);

    audio.play().catch((err) => {
      console.warn("Erro ao reproduzir preview:", err);
      setActivePreviewId(null);
    });

    audio.onended = () => {
      setActivePreviewId(null);
    };

    audio.onerror = () => {
      setActivePreviewId(null);
    };
  };

  const handleStopPreview = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setActivePreviewId(null);
  };

  useEffect(() => {
    const stopOnLeave = () => {
      if (location.hash !== "#estudio-voice") handleStopPreview();
    };
    window.addEventListener("hashchange", stopOnLeave);
    return () => {
      window.removeEventListener("hashchange", stopOnLeave);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const filteredVoices = voices.filter((voice) => {
    const term = searchTerm.toLowerCase();
    const nameMatch = voice.name.toLowerCase().includes(term);
    const descMatch = (voice.description || "").toLowerCase().includes(term);
    const categoryMatch = (voice.category || "").toLowerCase().includes(term);
    const accentMatch = (voice.accent || "").toLowerCase().includes(term);
    return nameMatch || descMatch || categoryMatch || accentMatch;
  });

  return (
    <div className="space-y-3">
      <div className="grid gap-3">
        <h2 className="label">
          <Mic2 className="w-4 h-4 text-action" />
          <span>Voz</span>
          {voices.length > 0 && (
            <span className="text-xs font-normal text-secondary">
              ({voices.length} disponíveis)
            </span>
          )}
        </h2>

        {voices.length > 4 && (
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search" aria-label="Buscar voz"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por nome ou estilo..."
              className="input pl-8 pr-3 py-1.5 text-xs w-full "
            />
          </div>
        )}
      </div>

      {isLoading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 rounded-2xl border border-line bg-muted p-4 flex flex-col justify-between"
            >
              <div className="h-4 bg-muted rounded w-2/3" />
              <div className="h-3 bg-muted rounded w-1/3" />
            </div>
          ))}
        </div>
      )}

      {!isLoading && error && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-danger flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-danger flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="btn-danger btn-sm inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Tentar novamente</span>
          </button>
        </div>
      )}

      {!isLoading && !error && !hasPtBr && voices.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-soft border border-accent text-action text-xs flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-action mt-0.5 flex-shrink-0" />
          <span>
            Nenhuma voz explicitamente marcada como PT-BR foi retornada da biblioteca. Você ainda pode usar qualquer voz disponível com o modelo Multilingual v2.
          </span>
        </div>
      )}

      {!isLoading && !error && (
        <div className="voices">
          {filteredVoices.map(voice => (
            <div key={voice.voiceId} className="voice-item">
              <button aria-pressed={voice.voiceId === selectedVoiceId} onClick={() => onSelectVoice(voice.voiceId)}>
                <span className="radio">{voice.voiceId === selectedVoiceId && <Check size={13}/>}</span>
                <span>{voice.name}
                  <small>{[voice.isPtBr ? "PT-BR" : voice.accent, voice.useCase?.replaceAll("_"," ") || voice.category].filter(Boolean).join(" · ")}</small>
                </span>
              </button>
              <VoicePreview previewUrl={voice.previewUrl} voiceName={voice.name}
                isPlaying={activePreviewId === voice.voiceId}
                onPlay={() => handlePlayPreview(voice.voiceId, voice.previewUrl)}
                onStop={handleStopPreview}/>
            </div>
          ))}
          {filteredVoices.length === 0 && (
            <div className="col-span-full py-8 text-center text-xs text-secondary">
              {searchTerm ? "Nenhuma voz encontrada." : "Não há vozes disponíveis."}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
