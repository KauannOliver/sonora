// ### componente de modal para visualizacao detalhada de uma transcricao individual ###
"use client";
import { StudioDialog } from "../studio-dialog";

import React, { useState } from "react";
import type { TranscriptionHistoryItem } from "@/types/transcription";
import { formatBytes, formatDuration, downloadText } from "@/lib/utils";
import { generateConsolidatedText } from "@/lib/transcripts";
import { X, Copy, Download, Check, FileText, Clock } from "lucide-react";

interface TranscriptModalProps {
  item: TranscriptionHistoryItem | null;
  onClose: () => void;
}

export function TranscriptModal({ item, onClose }: TranscriptModalProps) {
  const [copied, setCopied] = useState(false);

  if (!item) return null;

  // ### copia do conteudo da transcricao para a area de transferencia ###
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(item.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ### ignora falha de clipboard no navegador ###
    }
  };

  // ### geracao e download imediato do arquivo de texto individual ###
  const handleDownload = () => {
    const txt = generateConsolidatedText([item], `SONORA SCRIBE - TRANSCRIÇÃO INDIVIDUAL: ${item.filename}`);
    const name = `sonora_scribe_${item.filename.replace(/\.[^/.]+$/, "")}.txt`;
    downloadText(txt, name);
  };

  const dateStr = item.savedAt ? new Date(item.savedAt).toLocaleString("pt-BR") : "";

  return (
    // ### container modal com backdrop blur e animacao ###
    <StudioDialog title="Transcrição" onClose={onClose}>
      <div className="card-glass rounded-3xl w-full max-w-2xl border border-line shadow-2xl overflow-hidden flex flex-col max-h-[85vh] bg-muted">
        {/* ### cabecalho com nome do arquivo e metadados de audio ### */}
        <div className="p-6 border-b border-line flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-soft text-action flex items-center justify-center flex-shrink-0 border border-accent">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-ink text-base truncate max-w-md" title={item.filename}>
                {item.filename}
              </h3>
              <p className="text-xs text-secondary mt-0.5">
                {dateStr} • {formatBytes(item.filesize)} {item.duration ? `• ${formatDuration(item.duration)}` : ""}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-secondary hover:text-ink hover:bg-muted transition-colors"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* ### corpo com texto verbatim completo e segmentos cronometrados ### */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-secondary mb-2">
              Transcrição Verbatim Completa (PT-BR)
            </h4>
            <div className="p-4 rounded-2xl bg-muted border border-line text-sm text-ink leading-relaxed whitespace-pre-wrap selection:bg-soft">
              {item.text || "[Nenhum áudio detectado]"}
            </div>
          </div>

          {item.segments && item.segments.length > 0 && (
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-secondary mb-2 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-action" />
                <span>Segmentos com Marcação de Tempo</span>
              </h4>
              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {item.segments.map((seg, i) => {
                  const s = formatDuration(seg.start);
                  const e = formatDuration(seg.end);
                  return (
                    <div
                      key={i}
                      className="p-2.5 rounded-xl border border-line bg-muted text-xs flex items-start gap-3"
                    >
                      <span className="font-mono text-action text-xs whitespace-nowrap bg-soft px-2 py-0.5 rounded border border-accent">
                        [{s} → {e}]
                      </span>
                      <span className="text-secondary">{seg.text}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* ### botoes de acao no rodape do modal ### */}
        <div className="p-5 border-t border-line bg-muted flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="btn-secondary btn-sm"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-success" />
                <span>Copiado!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copiar texto</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="btn-primary btn-sm"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Baixar TXT individual</span>
          </button>
        </div>
      </div>
    </StudioDialog>
  );
}
