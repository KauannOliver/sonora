"use client";

import { Motif } from "../motif";

// ### importação de dependências do react e componentes do estúdio voice ###
import React, { useState, useEffect, useRef, useCallback } from "react";
import { TextInput } from "./text-input";
import { VoiceSelector } from "./voice-selector";
import { AdvancedSettings } from "./advanced-settings";
import { GenerationResult } from "./generation-result";
import { HistoryDrawer } from "./history-drawer";
import { QuotaBanner } from "../api-keys/quota-banner";
import { useApiKeys } from "../api-keys/api-keys-context";
import { parseApiError } from "@/lib/client/api";
import {
  VoiceItem,
  ClientVoiceSettings,
  GenerationHistoryItem,
} from "@/types/elevenlabs";
import { STORAGE_KEYS, TTS_CONFIG } from "@/lib/constants";
import {

  Loader2,
  AudioWaveform,
  AlertTriangle,
  History,

} from "lucide-react";

// ### modelos de texto pré-configurados para teste instantâneo ###
const QUICK_TEMPLATES = [
  {
    label: "Podcast",
    text: "Sejam muito bem-vindos ao episódio de hoje! Prepare-se, porque o tema que vamos debater agora vai mudar completamente a forma como você enxerga a tecnologia no Brasil.",
  },
  {
    label: "Vídeo",
    text: "Você sabia que mais de 80% das pessoas retêm melhor a informação quando ouvem uma narração natural e expressiva? É exatamente esse o poder que a inteligência artificial traz para os seus conteúdos.",
  },
  {
    label: "Comercial",
    text: "Chegou o momento de levar o seu projeto para o próximo nível. Qualidade de áudio cristalina, vozes cativantes e entrega instantânea. Experimente agora mesmo!",
  },
];

export function TtsGenerator() {
  const { getKeyHeaders, openModal, refreshUsage, keys } = useApiKeys();

  // ### estados de entrada, vozes e configuração acústica ###
  const [text, setText] = useState("");
  const [voices, setVoices] = useState<VoiceItem[]>([]);
  const [selectedVoiceId, setSelectedVoiceId] = useState("");
  const [settings, setSettings] = useState<ClientVoiceSettings>(TTS_CONFIG.defaultSettings);
  const [hasPtBr, setHasPtBr] = useState(true);

  // ### estados de carregamento e erros ###
  const [isLoadingVoices, setIsLoadingVoices] = useState(true);
  const [voicesError, setVoicesError] = useState<string | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);

  // ### estados de resultado de áudio gerado ###
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [lastGeneratedInfo, setLastGeneratedInfo] = useState<{
    voiceName: string;
    charCount: number;
  } | null>(null);

  // ### histórico local de gerações ###
  const [history, setHistory] = useState<GenerationHistoryItem[]>([]);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  const resultRef = useRef<HTMLDivElement | null>(null);

  // ### carregamento inicial de rascunhos salvos no localstorage ###
  useEffect(() => {
    try {
      const savedText = localStorage.getItem(STORAGE_KEYS.DRAFT_TEXT);
      if (savedText) setText(savedText);

      const savedSettings = localStorage.getItem(STORAGE_KEYS.VOICE_SETTINGS);
      if (savedSettings) {
        setSettings(JSON.parse(savedSettings));
      }

      const savedHistory = localStorage.getItem(STORAGE_KEYS.TTS_HISTORY);
      if (savedHistory) {
        setHistory(JSON.parse(savedHistory));
      }
    } catch (e) {
      console.warn("localstorage inacessível:", e);
    }
  }, []);

  const handleTextChange = (val: string) => {
    setText(val);
    try {
      localStorage.setItem(STORAGE_KEYS.DRAFT_TEXT, val);
    } catch (e) {
      console.warn("erro ao salvar rascunho:", e);
    }
  };

  const handleSettingsChange = (newSettings: ClientVoiceSettings) => {
    setSettings(newSettings);
    try {
      localStorage.setItem(STORAGE_KEYS.VOICE_SETTINGS, JSON.stringify(newSettings));
    } catch (e) {
      console.warn("erro ao salvar configurações:", e);
    }
  };

  const handleVoiceSelect = (voiceId: string) => {
    setSelectedVoiceId(voiceId);
    try {
      localStorage.setItem(STORAGE_KEYS.SELECTED_VOICE_ID, voiceId);
    } catch (e) {
      console.warn("erro ao salvar voz:", e);
    }
  };

  // ### busca de vozes na api com injeção de chave se disponível ###
  const fetchVoices = useCallback(async () => {
    setIsLoadingVoices(true);
    setVoicesError(null);

    try {
      const res = await fetch("/api/voices", {
        headers: {
          ...getKeyHeaders("elevenlabs"),
        },
        cache: "no-store",
      });

      if (!res.ok) {
        const err = await parseApiError(res, "elevenlabs");
        if (err.needsUserKey) {
          openModal("elevenlabs", err.message);
        }
        throw err;
      }

      const data = await res.json();
      setVoices(data.voices || []);
      setHasPtBr(data.hasPtBr);

      const savedVoiceId = localStorage.getItem(STORAGE_KEYS.SELECTED_VOICE_ID);
      const voiceExists = (data.voices || []).some((v: VoiceItem) => v.voiceId === savedVoiceId);

      if (savedVoiceId && voiceExists) {
        setSelectedVoiceId(savedVoiceId);
      } else if (data.voices && data.voices.length > 0) {
        setSelectedVoiceId(data.voices[0].voiceId);
      }
    } catch (err: unknown) {
      const e = err as Error;
      setVoicesError(e.message || "não foi possível carregar as vozes.");
    } finally {
      setIsLoadingVoices(false);
    }
  }, [keys.elevenlabs]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    fetchVoices();
  }, [fetchVoices]);

  // ### liberação de memória de urls de áudio geradas ###
  useEffect(() => {
    return () => {
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, [audioUrl]);

  // ### execução da síntese de fala no servidor ###
  const handleGenerate = async () => {
    const trimmed = text.trim();
    if (!trimmed || !selectedVoiceId || isGenerating) return;

    setIsGenerating(true);
    setGenerationError(null);

    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }

    try {
      const response = await fetch("/api/tts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getKeyHeaders("elevenlabs"),
        },
        body: JSON.stringify({
          text: trimmed,
          voiceId: selectedVoiceId,
          voiceSettings: settings,
        }),
      });

      if (!response.ok) {
        const err = await parseApiError(response, "elevenlabs");
        if (err.needsUserKey) {
          openModal("elevenlabs", err.message);
        }
        throw err;
      }

      const blob = await response.blob();
      const newUrl = URL.createObjectURL(blob);

      const selectedVoice = voices.find((v) => v.voiceId === selectedVoiceId);
      const voiceName = selectedVoice?.name || "Voz selecionada";

      setAudioUrl(newUrl);
      setLastGeneratedInfo({
        voiceName,
        charCount: trimmed.length,
      });

      // ### gravação do item gerado no histórico do localstorage ###
      const newHistoryItem: GenerationHistoryItem = {
        id: Date.now().toString(),
        text: trimmed,
        voiceId: selectedVoiceId,
        voiceName,
        characterCount: trimmed.length,
        createdAt: new Date().toISOString(),
        settings: { ...settings },
      };

      const updatedHistory = [newHistoryItem, ...history.slice(0, 19)];
      setHistory(updatedHistory);
      try {
        localStorage.setItem(STORAGE_KEYS.TTS_HISTORY, JSON.stringify(updatedHistory));
      } catch (e) {
        console.warn("erro ao salvar histórico:", e);
      }

      refreshUsage();

      setTimeout(() => {
        if (resultRef.current) {
          resultRef.current.scrollIntoView({ block: "nearest" });
        }
      }, 100);
    } catch (err: unknown) {
      const e = err as Error;
      setGenerationError(e.message || "não foi possível gerar o áudio.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSelectHistoryItem = (item: GenerationHistoryItem) => {
    handleTextChange(item.text);
    if (voices.some((v) => v.voiceId === item.voiceId)) {
      handleVoiceSelect(item.voiceId);
    }
    if (item.settings) {
      handleSettingsChange(item.settings);
    }
    setAudioUrl(null);
  };

  const handleClearHistory = () => {
    setHistory([]);
    try {
      localStorage.removeItem(STORAGE_KEYS.TTS_HISTORY);
    } catch (e) {
      console.warn("erro ao limpar histórico:", e);
    }
  };

  const handleDeleteHistoryItem = (id: string) => {
    const filtered = history.filter((h) => h.id !== id);
    setHistory(filtered);
    try {
      localStorage.setItem(STORAGE_KEYS.TTS_HISTORY, JSON.stringify(filtered));
    } catch (e) {
      console.warn("erro ao remover item:", e);
    }
  };

  const isButtonDisabled =
    text.trim().length === 0 || !selectedVoiceId || isGenerating || isLoadingVoices || text.length > TTS_CONFIG.maxCharacters;

  return (
    <section id="estudio-voice" className="workspace">
      <div className="workspace-heading">
        <div><span className="index">01</span><h1>Voice<span>.</span></h1><p>Transforme seu texto em uma narração.</p></div>
        <Motif type="voice" />
        {history.length > 0 && <button onClick={() => setIsHistoryOpen(true)} className="btn-secondary"><History size={17}/> Histórico ({history.length})</button>}
      </div>
      <QuotaBanner provider="elevenlabs" />
      <div className="editor">
        <div className="writing">
          <TextInput text={text} onChange={handleTextChange} disabled={isGenerating}/>
          <div className="templates">
            <span>Exemplos</span>
            {QUICK_TEMPLATES.map(tmpl => <button key={tmpl.label} onClick={() => handleTextChange(tmpl.text)} disabled={isGenerating}>{tmpl.label}</button>)}
          </div>
        </div>
        <aside className="tools">
          <VoiceSelector voices={voices} selectedVoiceId={selectedVoiceId} onSelectVoice={handleVoiceSelect}
            isLoading={isLoadingVoices} error={voicesError} onRetry={fetchVoices} hasPtBr={hasPtBr}/>
          <AdvancedSettings settings={settings} onChange={handleSettingsChange} disabled={isGenerating}/>
        </aside>
        <div className="generate">
          {generationError && <p className="error" role="alert"><AlertTriangle size={20}/>{generationError}</p>}
          <button className="btn-primary w-full" disabled={isButtonDisabled} onClick={handleGenerate}>
            {isGenerating ? <><Loader2 className="animate-spin" /> Gerando narração…</> : <><AudioWaveform /> Gerar narração em MP3</>}
          </button>
        </div>
      </div>
      <div ref={resultRef}>
        {audioUrl && lastGeneratedInfo && (
          <GenerationResult audioUrl={audioUrl} voiceName={lastGeneratedInfo.voiceName}
            characterCount={lastGeneratedInfo.charCount} onGenerateAgain={() => {
              setAudioUrl(null);
              document.getElementById("tts-text-input")?.focus();
            }} />
        )}
      </div>
      <HistoryDrawer
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        history={history}
        onSelectHistoryItem={handleSelectHistoryItem}
        onClearHistory={handleClearHistory}
        onDeleteItem={handleDeleteHistoryItem}
      />
    </section>
  );
}
