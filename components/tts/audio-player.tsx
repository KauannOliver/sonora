"use client";

import React, { useState, useRef, useEffect } from "react";
import { formatTime } from "@/lib/utils";
import { Play, Pause, RotateCcw, Volume2, VolumeX } from "lucide-react";

interface AudioPlayerProps {
  src: string;
  onEnded?: () => void;
}

export function AudioPlayer({ src, onEnded }: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleTimeUpdate = () => setCurrentTime(audio.currentTime);
    const handleLoadedMetadata = () => {
      if (audio.duration && !isNaN(audio.duration)) {
        setDuration(audio.duration);
      }
    };
    const handleEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
      if (onEnded) onEnded();
    };

    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("ended", handleEnded);

    return () => {
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("ended", handleEnded);
    };
  }, [onEnded, src]);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().then(() => setIsPlaying(true)).catch(console.error);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    setCurrentTime(time);
    if (audioRef.current) {
      audioRef.current.currentTime = time;
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    if (audioRef.current) {
      audioRef.current.volume = val;
      setIsMuted(val === 0);
    }
  };

  const toggleMute = () => {
    if (!audioRef.current) return;
    if (isMuted) {
      audioRef.current.volume = volume || 1;
      if (!volume) setVolume(1);
      setIsMuted(false);
    } else {
      audioRef.current.volume = 0;
      setIsMuted(true);
    }
  };

  const handleRestart = () => {
    if (!audioRef.current) return;
    audioRef.current.currentTime = 0;
    setCurrentTime(0);
    if (!isPlaying) {
      audioRef.current.play().then(() => setIsPlaying(true)).catch(console.error);
    }
  };

  return (
    <div className="bg-muted rounded-2xl p-3 sm:p-5 border border-line space-y-4">
      {/* Elemento de áudio nativo */}
      <audio ref={audioRef} src={src} preload="metadata" onPause={() => setIsPlaying(false)} />

      {/* Barras do visualizador de áudio (decorativo interativo) */}
      <div className="flex items-center justify-between gap-[2px] h-12 px-3 py-1 bg-muted rounded-xl overflow-hidden border border-line">
        {Array.from({ length: 40 }).map((_, i) => {
          const baseHeight = ((Math.sin(i * 0.45) + 1.2) * (9 + 7 * Math.cos(i * 2.5))) + 6;
          const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;
          const isPassed = (i / 40) * 100 <= progressPercent;

          return (
            <div
              key={i}
              style={{ height: `${Math.round(Math.min(baseHeight, 36))}px` }}
              className={`flex-1 rounded-full transition-all duration-150 ${
                isPassed
                  ? "bg-action"
                  : "bg-track"
              } ${isPlaying ? "animate-pulse" : ""}`}
            />
          );
        })}
      </div>

      {/* Slider de progresso */}
      <div className="space-y-1">
        <input
          type="range"
          min="0"
          max={duration || 100}
          step="0.1"
          value={currentTime}
          onChange={handleSeek}
          aria-label="Progresso da reprodução"
          className="w-full h-1.5 bg-track rounded-lg appearance-none cursor-pointer"
        />
        <div className="flex items-center justify-between text-xs text-secondary font-mono">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>

      {/* Controles principais */}
      <div className="player-controls flex items-center justify-between pt-1">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? "Pausar áudio" : "Reproduzir áudio"}
            className="w-12 h-12 rounded-full bg-action hover:brightness-110 active:scale-95 text-ink flex items-center justify-center transition-all"
          >
            {isPlaying ? (
              <Pause className="w-5 h-5 fill-current" />
            ) : (
              <Play className="w-5 h-5 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={handleRestart}
            aria-label="Reiniciar do começo"
            className="p-2.5 rounded-xl text-secondary hover:text-ink hover:bg-muted transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        {/* Volume */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={isMuted ? "Ativar som" : "Silenciar"}
            className="p-2 text-secondary hover:text-ink transition-colors"
          >
            {isMuted || volume === 0 ? (
              <VolumeX className="w-4 h-4 text-danger" />
            ) : (
              <Volume2 className="w-4 h-4 text-secondary" />
            )}
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={isMuted ? 0 : volume}
            onChange={handleVolumeChange}
            aria-label="Volume"
            className="w-14 sm:w-20 h-1 bg-track rounded-lg appearance-none cursor-pointer"
          />
        </div>
      </div>
    </div>
  );
}
