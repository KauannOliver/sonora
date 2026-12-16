"use client";

import React from "react";
import { Play, Square, Volume2 } from "lucide-react";

interface VoicePreviewProps {
  previewUrl?: string | null;
  voiceName: string;
  isPlaying: boolean;
  onPlay: () => void;
  onStop: () => void;
}

export function VoicePreview({
  previewUrl,
  voiceName,
  isPlaying,
  onPlay,
  onStop,
}: VoicePreviewProps) {
  if (!previewUrl) {
    return (
      <span className="text-xs text-secondary italic">
        Sem amostra
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        if (isPlaying) {
          onStop();
        } else {
          onPlay();
        }
      }}
      aria-label={isPlaying ? `Pausar amostra de ${voiceName}` : `Ouvir amostra de ${voiceName}`}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
        isPlaying
          ? "bg-soft text-action border border-accent animate-pulse"
          : "bg-muted text-secondary hover:bg-muted hover:text-ink border border-line"
      }`}
    >
      {isPlaying ? (
        <>
          <Square className="w-3 h-3 fill-current" />
          <span>Parar</span>
        </>
      ) : (
        <>
          <Volume2 className="w-3 h-3 text-action" />
          <span>Ouvir</span>
        </>
      )}
    </button>
  );
}
