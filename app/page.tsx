"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowDown, KeyRound, Mic, Volume2 } from "lucide-react";
import { useApiKeys } from "@/components/api-keys/api-keys-context";
import { TtsGenerator } from "@/components/tts/tts-generator";
import { TranscribeStudio } from "@/components/transcribe/transcribe-studio";
import { PRODUCT_STT, PRODUCT_TTS } from "@/lib/constants";

const logo = "/brand/k1-marinho.webp";
const studios = [
  { id: "voice", name: PRODUCT_TTS, description: "Texto para voz", Icon: Volume2, accent: "text-violet-300", selected: "border-violet-400/60 bg-violet-500/15" },
  { id: "scribe", name: PRODUCT_STT, description: "Áudio para texto", Icon: Mic, accent: "text-amber-300", selected: "border-amber-400/60 bg-amber-500/15" },
] as const;

export default function Home() {
  const [activeTab, setActiveTab] = useState<"voice" | "scribe">("voice");
  const { openModal } = useApiKeys();

  return (
    <div className="min-h-screen bg-obsidian-950 text-slate-100">
      <header className="border-b border-white/10 bg-obsidian-900">
        <div className="container-app flex items-center justify-between gap-3 py-4">
          <a href="#inicio" className="inline-flex min-h-11 items-center gap-2.5 rounded-lg font-display text-xl font-semibold tracking-tight text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400">
            <Image src={logo} alt="" width={44} height={44} className="rounded-lg border border-white/15" /> Sonora
          </a>
          <button type="button" onClick={() => openModal()} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-white/15 px-3 text-sm text-slate-200 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400">
            <KeyRound className="h-4 w-4" aria-hidden="true" /> Chaves de API
          </button>
        </div>
      </header>
      <main id="inicio">
        <section className="container-app pt-10 sm:pt-14 lg:pt-16" aria-labelledby="sonora-title">
          <div className="grid items-center gap-8 rounded-3xl border border-white/10 bg-obsidian-850 bg-grad-surface px-5 py-9 sm:grid-cols-[minmax(0,1fr)_auto] sm:px-9 lg:px-12">
            <div>
              <h1 id="sonora-title" className="font-display text-4xl font-semibold leading-[1.05] tracking-tight text-white sm:text-5xl lg:text-7xl">
                Texto em voz.<br /><span className="text-violet-200">Áudio em texto.</span>
              </h1>
              <p className="mt-5 max-w-md text-sm leading-6 text-slate-300 sm:text-base">
                Gere narrações em MP3 e transcreva gravações em português.
              </p>
            </div>
            <Image src={logo} alt="" width={256} height={256} className="hidden h-auto rounded-2xl border border-white/15 sm:block sm:w-40 lg:w-56" />
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2" role="group" aria-label="Escolher estúdio">
            {studios.map(({ id, name, description, Icon, accent, selected }) => (
              <button
                key={id}
                type="button"
                aria-pressed={id === activeTab}
                aria-controls={`estudio-${id}`}
                onClick={() => setActiveTab(id)}
                className={`flex w-full items-center gap-3 rounded-2xl border p-4 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400 sm:p-5 ${id === activeTab ? selected : "border-white/15 bg-obsidian-900 hover:bg-obsidian-850"}`}
              >
                <Icon aria-hidden="true" className={`h-5 w-5 shrink-0 ${accent}`} />
                <span className="flex-1">
                  <span className="block font-semibold text-white">{name}</span>
                  <span className="block text-sm text-slate-300">{description}</span>
                </span>
                {id === activeTab && <ArrowDown aria-hidden="true" className={`h-4 w-4 ${accent}`} />}
              </button>
            ))}
          </div>
        </section>
        <div hidden={activeTab !== "voice"}><TtsGenerator /></div>
        <div hidden={activeTab !== "scribe"}><TranscribeStudio /></div>
      </main>
      <footer className="container-app border-t border-white/10 py-6 text-sm text-slate-400">Sonora</footer>
    </div>
  );
}
