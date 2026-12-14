"use client";

import { useState } from "react";
import { AudioWaveform, KeyRound, Mic, Volume2 } from "lucide-react";
import { useApiKeys } from "@/components/api-keys/api-keys-context";
import { TtsGenerator } from "@/components/tts/tts-generator";
import { TranscribeStudio } from "@/components/transcribe/transcribe-studio";

export default function Home() {
  const [activeTab, setActiveTab] = useState<"voice" | "scribe">("voice");
  const { openModal } = useApiKeys();

  return (
    <div className="min-h-screen bg-obsidian-950 text-slate-100">
      <header className="border-b border-white/10">
        <div className="container-app flex items-center justify-between py-5">
          <a href="#inicio" className="flex items-center gap-2 text-lg font-bold text-white">
            <AudioWaveform className="h-6 w-6 text-violet-400" aria-hidden="true" /> Sonora
          </a>
          <button type="button" onClick={() => openModal()} className="flex items-center gap-2 rounded-xl border border-white/15 px-3 py-2 text-sm text-slate-200 hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400">
            <KeyRound className="h-4 w-4" aria-hidden="true" /> Chaves de API
          </button>
        </div>
      </header>
      <main id="inicio">
        <section className="container-app pt-14 sm:pt-20">
          <p className="text-sm font-semibold text-violet-300">Seu estúdio de áudio com IA</p>
          <h1 className="mt-3 max-w-3xl text-4xl font-bold tracking-tight text-white sm:text-6xl">Dê voz às ideias. Transforme áudio em texto.</h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-slate-400">Gere narrações e transcreva gravações em um só lugar. Escolha um estúdio para começar.</p>
          <div className="mt-9 flex flex-wrap gap-2" aria-label="Escolher estúdio">
            <button type="button" aria-pressed={activeTab === "voice"} onClick={() => setActiveTab("voice")} className={`flex items-center gap-2 rounded-xl px-5 py-3 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400 ${activeTab === "voice" ? "bg-violet-600 text-white" : "border border-white/15 text-slate-300 hover:bg-white/5"}`}><Volume2 className="h-4 w-4" aria-hidden="true" /> Texto para voz</button>
            <button type="button" aria-pressed={activeTab === "scribe"} onClick={() => setActiveTab("scribe")} className={`flex items-center gap-2 rounded-xl px-5 py-3 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400 ${activeTab === "scribe" ? "bg-amber-600 text-white" : "border border-white/15 text-slate-300 hover:bg-white/5"}`}><Mic className="h-4 w-4" aria-hidden="true" /> Áudio para texto</button>
          </div>
        </section>
        <div hidden={activeTab !== "voice"}><TtsGenerator /></div>
        <div hidden={activeTab !== "scribe"}><TranscribeStudio /></div>
      </main>
      <footer className="container-app border-t border-white/10 py-8 text-sm text-slate-400">Sonora · Áudio e texto em um só lugar</footer>
    </div>
  );
}
