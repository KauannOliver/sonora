"use client";

import { Motif } from "@/components/motif";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, AudioLines, Globe, KeyRound } from "lucide-react";
import { useApiKeys } from "@/components/api-keys/api-keys-context";
import { TtsGenerator } from "@/components/tts/tts-generator";
import { TranscribeStudio } from "@/components/transcribe/transcribe-studio";

const studios = [
  { id: "voice", title: "Voice", task: "Transformar texto em voz" },
  { id: "scribe", title: "Scribe", task: "Transformar áudio em texto" },
] as const;

type View = "inicio" | "voice" | "scribe";

function Opening() {
  return (
    <div className="opening">
      <section className="intro">
        <div className="copy">
          <div className="eyebrow"><AudioLines size={23} aria-hidden="true" /> Estúdio de áudio com IA</div>
          <h1>Do texto à voz<span>.</span><br />Da voz ao texto<span>.</span></h1>
          <p>Crie narrações naturais e transcreva gravações em português com inteligência artificial.</p>
        </div>
        <div className="art" aria-hidden="true" onPointerMove={e => {
          if (e.pointerType !== "mouse") return;
          const box = e.currentTarget.getBoundingClientRect();
          e.currentTarget.style.setProperty("--tilt", (e.clientX - box.left) / box.width * 12 - 6 + "deg");
          e.currentTarget.style.setProperty("--pitch", 5 - (e.clientY - box.top) / box.height * 10 + "deg");
        }} onPointerLeave={e => e.currentTarget.removeAttribute("style")}>
          <Image src="/brand/onda.webp" width={1600} height={1100} unoptimized preload alt="" />
        </div>
      </section>
      <nav className="choices" aria-label="Abrir estúdio">
        {studios.map(({ id, title, task }, i) => (
          <a key={id} href={`#estudio-${id}`} className={`choice ${id}`}>
            <div>
              <span className="index">0{i+1}</span>
              <h2>{title}</h2>
              <p>{task}</p>
            </div>
            <Motif type={id} />
            <span className="go"><ArrowUpRight aria-hidden="true" /></span>
          </a>
        ))}
      </nav>
    </div>
  );
}

export default function Home() {
  const { openModal } = useApiKeys();
  const [view, setView] = useState<View>("inicio");
  const [openedVoice, setOpenedVoice] = useState(false);
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    function navigate() {
      const hash = location.hash;
      const next = hash === "#historico-transcricoes" ? "scribe"
        : studios.find(s => hash === "#estudio-" + s.id)?.id ?? "inicio";
      if (next === "voice") setOpenedVoice(true);
      setView(next);
      if (next !== "voice") document.querySelector<HTMLAudioElement>("#estudio-voice audio")?.pause();
      if (hash !== "#historico-transcricoes") {
        main.current?.focus({ preventScroll: true });
        window.scrollTo(0, 0);
      }
    }
    if (location.hash) navigate();
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);

  return (
    <div className="site">
      <header className="mast">
        <div className="container-app">
          <a href="#inicio" className="brand"><Image src="/brand/k1.svg" width={36} height={27} alt="" />Sonora</a>
          <nav aria-label="Principal">
            <a href="#inicio" aria-current={view === "inicio" ? "page" : undefined}>Início</a>
            {studios.map(s => <a key={s.id} className={s.id} href={`#estudio-${s.id}`} aria-current={view === s.id ? "page" : undefined}>{s.title}</a>)}
          </nav>
          <button type="button" onClick={() => openModal(view === "scribe" ? "groq" : "elevenlabs")} className="keys">
            <KeyRound size={16} aria-hidden="true" /> Chaves de API
          </button>
        </div>
      </header>
      <main ref={main} tabIndex={-1} className="container-app" id="inicio">
        {view === "inicio" && <Opening />}
        <div className="voice" hidden={view !== "voice"}>{openedVoice && <TtsGenerator />}</div>
        <div className="scribe" hidden={view !== "scribe"}><TranscribeStudio /></div>
      </main>
      <footer className="container-app"><span>© 2026 Sonora</span><span><Globe size={14} aria-hidden="true" /> Português (BR)</span></footer>
    </div>
  );
}
