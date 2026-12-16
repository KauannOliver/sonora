// ### importação de tipos do next e fontes do google ###
import type { Metadata, Viewport } from "next";
import { Manrope, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { ApiKeysProvider } from "@/components/api-keys/api-keys-context";
import { ApiKeysModal } from "@/components/api-keys/api-keys-modal";

// ### configuração das fontes do design system sonora ###
const space = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

// ### metadados de seo e compartilhamento social ###
export const metadata: Metadata = {
  metadataBase: new URL("https://k1-sonora.vercel.app"),
  title: "Sonora — Estúdio de áudio com IA",
  description:
    "Sonora Voice (Síntese Neural ElevenLabs) e Sonora Scribe (Transcrição Verbatim Groq Whisper Large V3). Alta fidelidade em Português do Brasil com cotas integradas e suporte a chaves próprias.",
  keywords: [
    "sonora",
    "sonora voice",
    "sonora scribe",
    "inteligencia vocal",
    "text to speech brasil",
    "transcricao verbatim",
    "whisper large v3",
    "groq lpu",
    "elevenlabs pt-br",
    "ia de audio",
  ],
  authors: [{ name: "Sonora Studio" }],
  openGraph: {
    title: "Sonora — Estúdio de áudio com IA",
    description:
      "Gere narrações e transcreva gravações em português com Voice e Scribe.",
    type: "website",
    locale: "pt_BR",
  },
};

// ### configuração da viewport e tema mobile ###
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F7F6F2",
};

// ### layout raiz com injeção global de provedores e modais ###
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${manrope.variable} ${space.variable} ${mono.variable}`}>
      <body className="font-sans antialiased">
        {/* ### provedor de contexto de chaves e modal global ### */}
        <ApiKeysProvider>
          {children}
          <ApiKeysModal />
        </ApiKeysProvider>
      </body>
    </html>
  );
}
