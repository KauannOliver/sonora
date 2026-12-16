"use client";

import { Motif } from "../motif";

// ### importação de dependências react e utilitários de transcrição ###
import React, { useState, useEffect, useRef } from "react";
import { upload } from "@vercel/blob/client";
import { QuotaBanner } from "../api-keys/quota-banner";
import { TranscriptModal } from "./transcript-modal";
import { TranscriptionHistory } from "./transcription-history";
import { useApiKeys } from "../api-keys/api-keys-context";
import { parseApiError } from "@/lib/client/api";
import { TRANSCRIBE_CONFIG } from "@/lib/constants";
import { formatBytes, downloadText } from "@/lib/utils";
import {
  loadTranscriptions,
  saveTranscriptions,
  toHistoryItems,
  generateConsolidatedText,
  timestampForFile,
} from "@/lib/transcripts";
import type {
  TranscriptionResult,
  TranscriptionHistoryItem,
} from "@/types/transcription";
import {
  UploadCloud,
  FileAudio,
  Trash2,
  AudioLines,
  CheckCircle2,
  AlertCircle,
  Copy,
  Download,
  RotateCcw,

  Check,

  FileCheck,
} from "lucide-react";

// ### interface de controle de arquivo na fila de processamento ###
interface QueuedFile {
  file: File;
  status: "idle" | "processing" | "success" | "error";
  uploadProgress?: number;
  error?: string;
  result?: TranscriptionResult;
}

export function TranscribeStudio() {
  const { getKeyHeaders, openModal, refreshUsage } = useApiKeys();

  // ### estados da fila, processamento e arrasto de arquivos ###
  const [queue, setQueue] = useState<QueuedFile[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [logs, setLogs] = useState<Array<{ time: string; text: string; type: "info" | "success" | "error" }>>([]);
  const [batchFinished, setBatchFinished] = useState(false);
  const [batchResults, setBatchResults] = useState<TranscriptionResult[]>([]);
  const [history, setHistory] = useState<TranscriptionHistoryItem[]>([]);
  const [selectedHistoryItem, setSelectedHistoryItem] = useState<TranscriptionHistoryItem | null>(null);
  const [isCopied, setIsCopied] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const logBoxRef = useRef<HTMLDivElement | null>(null);

  // ### carregamento das transcrições gravadas no histórico ###
  useEffect(() => {
    setHistory(loadTranscriptions());
  }, []);

  // ### inclusão de entradas no console de logs em tempo real ###
  const addLog = (text: string, type: "info" | "success" | "error" = "info") => {
    const time = new Date().toLocaleTimeString("pt-BR");
    setLogs((prev) => [...prev, { time, text, type }]);
    setTimeout(() => {
      if (logBoxRef.current) {
        logBoxRef.current.scrollTop = logBoxRef.current.scrollHeight;
      }
    }, 50);
  };

  // ### validação e inclusão de arquivos na fila do lote ###
  const handleFiles = (incoming: FileList | File[]) => {
    if (isProcessing) return;

    const filesArray = Array.from(incoming);
    const valid: File[] = [];
    const invalid: string[] = [];

    filesArray.forEach((f) => {
      const name = f.name.toLowerCase();
      if (f.size === 0 || f.size > TRANSCRIBE_CONFIG.maxFileBytes) {
        addLog(`arquivo inválido ou maior que 25 MB: ${f.name}`, "error");
        return;
      }
      const ok =
        TRANSCRIBE_CONFIG.allowedExtensions.some((ext) => name.endsWith(ext)) ||
        f.type.startsWith("audio/");
      if (ok) {
        valid.push(f);
      } else {
        invalid.push(f.name);
      }
    });

    if (invalid.length > 0) {
      addLog(`arquivos ignorados (formato não suportado): ${invalid.join(", ")}`, "error");
    }

    if (valid.length === 0) return;

    const currentCount = queue.length;
    const available = TRANSCRIBE_CONFIG.maxFiles - currentCount;

    if (available <= 0) {
      addLog(`limite máximo de ${TRANSCRIBE_CONFIG.maxFiles} arquivos por lote atingido.`, "error");
      return;
    }

    let toAdd = valid;
    if (valid.length > available) {
      toAdd = valid.slice(0, available);
      addLog(`adicionados apenas ${available} arquivos para respeitar o limite máximo do lote.`, "info");
    }

    const newItems: QueuedFile[] = [];
    toAdd.forEach((f) => {
      const exists = queue.some((q) => q.file.name === f.name && q.file.size === f.size);
      if (!exists) {
        newItems.push({ file: f, status: "idle" });
      }
    });

    if (newItems.length > 0) {
      setQueue((prev) => [...prev, ...newItems]);
      setBatchFinished(false);
      addLog(`${newItems.length} arquivo(s) adicionado(s) à fila de transcrição.`, "info");
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer?.files) {
      handleFiles(e.dataTransfer.files);
    }
  };

  const removeQueueItem = (idx: number) => {
    if (isProcessing) return;
    setQueue((prev) => prev.filter((_, i) => i !== idx));
    setBatchResults(queue.flatMap((item,i) => i !== idx && item.result ? [item.result] : []));
  };

  const clearQueue = () => {
    if (isProcessing) return;
    setQueue([]);
    setBatchFinished(false);
    setBatchResults([]);
    setLogs([]);
  };

  // ### disparo e orquestração do processamento do lote ###
  const handleStartTranscribe = async () => {
    if (queue.length === 0 || isProcessing) return;

    const controller = new AbortController();
    abortRef.current = controller;
    setIsProcessing(true);
    setBatchFinished(false);
    setBatchResults([]);
    setLogs([]);
    setCurrentIndex(0);

    addLog(
      `iniciando transcrição de ${queue.length} arquivo(s) com groq whisper large v3 (pt-br verbatim)...`,
      "info"
    );

    const results: TranscriptionResult[] = [];
    const newResults: TranscriptionResult[] = [];
    let completedCount = 0;
    let failedCount = 0;

    for (let i = 0; i < queue.length; i++) {
      setCurrentIndex(i);
      const current = queue[i];
      if (controller.signal.aborted) break;
      if (current.status === "success") {
        if (current.result) results.push(current.result);
        continue;
      }

      setQueue((prev) =>
        prev.map((item, idx) => (idx === i ? { ...item, status: "processing" } : item))
      );

      addLog(`[${i + 1}/${queue.length}] transcrevendo "${current.file.name}"...`, "info");

      try {
        const headers = getKeyHeaders("groq");
        let body: BodyInit;
        if (current.file.size > 4 * 1024 * 1024) {
          const pathname = `sonora-uploads/${crypto.randomUUID()}`;
          await upload(pathname, current.file, {
            access: "private", handleUploadUrl: "/api/uploads", abortSignal: controller.signal,
            onUploadProgress: ({ percentage }) => setQueue((prev) => prev.map((item, idx) => idx === i ? { ...item, uploadProgress: Math.round(percentage) } : item)),
          });
          headers["Content-Type"] = "application/json";
          body = JSON.stringify({ pathname, filename: current.file.name });
        } else {
          const formData = new FormData();
          formData.append("file", current.file, current.file.name);
          body = formData;
        }

        const res = await fetch("/api/transcribe", { method: "POST", headers, body, signal: controller.signal });

        if (!res.ok) {
          const err = await parseApiError(res, "groq");
          if (err.needsUserKey) {
            openModal("groq", err.message);
          }
          throw err;
        }

        const data: TranscriptionResult = await res.json();
        results.push(data);
        newResults.push(data);
        completedCount++;

        setQueue((prev) =>
          prev.map((item, idx) =>
            idx === i ? { ...item, status: "success", result: data } : item
          )
        );

        addLog(
          `✓ concluído: "${current.file.name}" (${data.elapsedSeconds}s, ${data.text.length} caracteres)`,
          "success"
        );
      } catch (err: unknown) {
        if (controller.signal.aborted) {
          setQueue((prev) => prev.map((item, idx) => idx === i ? { ...item, status: "idle" } : item));
          addLog("Lote cancelado. Os arquivos concluídos foram preservados.", "info");
          break;
        }
        failedCount++;
        const e = err as Error;
        addLog(`✕ erro em "${current.file.name}": ${e.message}`, "error");

        const fallbackItem: TranscriptionResult = {
          filename: current.file.name,
          filesize: current.file.size,
          duration: null,
          language: "pt",
          text: `[falha na transcrição]: ${e.message}`,
          segments: [],
          elapsedSeconds: "0",
          keyUsed: "N/A",
          timestamp: new Date().toISOString(),
          failed: true,
        };
        results.push(fallbackItem);


        setQueue((prev) =>
          prev.map((item, idx) =>
            idx === i ? { ...item, status: "error", error: e.message } : item
          )
        );
      }
    }

    abortRef.current = null;
    setIsProcessing(false);
    setBatchResults(results);
    setBatchFinished(!controller.signal.aborted && failedCount === 0);
    refreshUsage();

    addLog(
      `lote finalizado: ${completedCount} arquivo(s) transcrito(s) com sucesso, ${failedCount} falha(s).`,
      completedCount > 0 ? "success" : "error"
    );

    // Guarda as transcrições concluídas para revisão e download.
    if (newResults.length > 0) {
      const historyEntries = toHistoryItems(newResults);
      const updatedHistory = [...historyEntries, ...history];
      setHistory(updatedHistory);
      saveTranscriptions(updatedHistory);
    }
  };

  const handleDownloadBatchTxt = () => {
    if (batchResults.length === 0) return;
    const fileName = `sonora_transcricoes_${timestampForFile()}.txt`;
    const txt = generateConsolidatedText(
      batchResults,
      `TRANSCRIÇÕES CONSOLIDADAS (${batchResults.length} ÁUDIOS)`
    );
    downloadText(txt, fileName);
  };

  const handleCopyBatchTxt = async () => {
    if (batchResults.length === 0) return;
    const txt = generateConsolidatedText(batchResults, "LOTE DE TRANSCRIÇÕES");
    try {
      await navigator.clipboard.writeText(txt);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch {
      // ### ignora falha de clipboard do sistema ###
    }
  };

  const progressPercent = queue.length
    ? Math.round(queue.filter(item => item.status === "success").length / queue.length * 100)
    : 0;
  const hasResults = batchResults.some(result => !result.failed);

  return (
    <section id="estudio-scribe" className="workspace">
      <div className="workspace-heading">
        <div><span className="index">02</span><h1>Scribe<span>.</span></h1><p>Transcreva suas gravações em português.</p></div>
        <Motif type="scribe" />
        {history.length > 0 && <a href="#historico-transcricoes" className="btn-secondary">Histórico ({history.length})</a>}
      </div>
      <QuotaBanner provider="groq" />
      <div className="sheet">
        <div>
          <div
            role="button"
            tabIndex={0}
            aria-label="Selecionar arquivos de áudio"
            aria-disabled={isProcessing}
            onKeyDown={e => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                if (!isProcessing) fileInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => !isProcessing && fileInputRef.current?.click()}
            className={isDragging ? "drop active" : "drop"}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".mp3,.wav,.m4a,.ogg,.webm,.flac,audio/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) {
                  handleFiles(e.target.files);
                  e.target.value = "";
                }
              }}
            />

            <UploadCloud size={42} strokeWidth={1.5} />
            <h2>Arraste seus áudios aqui</h2>
            <p>MP3, WAV, M4A, OGG, WEBM ou FLAC</p>
            <span className="btn-scribe">Selecionar arquivos</span>
            <p>Até 10 arquivos por lote · 25 MB por áudio</p>
          </div>

          {/* ### fila de arquivos selecionados para envio ### */}
          {queue.length > 0 && (
            <div className="mt-8 space-y-4 animate-fade-in">
              <div className="flex items-center justify-between pb-2 border-b border-line">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-ink text-sm">
                    Fila ({queue.length}/{TRANSCRIBE_CONFIG.maxFiles})
                  </h3>
                </div>

                {!isProcessing && (
                  <button
                    type="button"
                    onClick={clearQueue}
                    className="text-xs text-secondary hover:text-danger transition-colors inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Limpar fila</span>
                  </button>
                )}
              </div>

              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {queue.map((item, idx) => (
                  <div
                    key={idx}
                    className={`glass-panel p-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 text-xs ${
                      item.status === "processing"
                        ? "border-accent bg-soft"
                        : item.status === "success"
                        ? "border-emerald-500/30 bg-emerald-500/5"
                        : item.status === "error"
                        ? "border-rose-500/30 bg-rose-500/5"
                        : ""
                    }`}
                  >
                    <div className="flex items-center gap-3 overflow-hidden">
                      <div className="w-8 h-8 rounded-xl bg-muted flex items-center justify-center flex-shrink-0 text-secondary">
                        <FileAudio className="w-4 h-4 text-action" />
                      </div>
                      <div className="overflow-hidden">
                        <span className="font-medium text-ink block truncate" title={item.file.name}>
                          {item.file.name}
                        </span>
                        <span className="text-xs text-secondary">
                          {formatBytes(item.file.size)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      {item.status === "idle" && (
                        <span className="text-xs text-secondary px-2 py-0.5 rounded bg-muted">
                          Aguardando
                        </span>
                      )}
                      {item.status === "processing" && (
                        <span className="text-xs font-semibold text-action px-2 py-0.5 rounded bg-soft border border-accent animate-pulse">
                          {item.uploadProgress != null && item.uploadProgress < 100 ? `Enviando ${item.uploadProgress}%` : "Transcrevendo..."}
                        </span>
                      )}
                      {item.status === "success" && (
                        <span className="text-xs font-semibold text-success px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Concluído</span>
                        </span>
                      )}
                      {item.status === "error" && (
                        <span className="text-xs font-semibold text-danger px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/30 flex items-center gap-1">
                          <AlertCircle className="w-3 h-3" />
                          <span>Falhou</span>
                        </span>
                      )}

                      {!isProcessing && (
                        <button
                          type="button"
                          onClick={() => removeQueueItem(idx)}
                          className="p-1 text-secondary hover:text-danger transition-colors"
                          title="Remover da fila"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* ### botão de disparo para início da transcrição ### */}
              <div className="pt-2">
                {isProcessing && <button type="button" onClick={() => abortRef.current?.abort()} className="mb-3 text-sm text-action underline">Cancelar lote</button>}
                <button
                  type="button"
                  disabled={isProcessing || queue.length === 0 || queue.every(item => item.status === "success")}
                  onClick={handleStartTranscribe}
                  className="btn-scribe w-full py-4 text-base font-bold flex items-center justify-center gap-2"
                >
                  <AudioLines className="w-5 h-5" />
                  <span>
                    {isProcessing
                      ? `Transcrevendo arquivo ${currentIndex + 1} de ${queue.length}...`
                      : queue.some(item => item.status === "error") ? "Tentar novamente" : `Transcrever (${queue.length} arquivo${queue.length > 1 ? "s" : ""})`}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* ### console de progresso e logs ao vivo ### */}
          {(isProcessing || logs.length > 0) && (
            <div role="status" className="mt-8 space-y-3 p-5 rounded-2xl bg-muted border border-line animate-fade-in">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-secondary">
                  {isProcessing
                    ? `Processando ${currentIndex + 1} de ${queue.length}...`
                    : batchFinished
                    ? "Lote finalizado com sucesso!"
                    : "Status da fila"}
                </span>
                <span className="font-mono text-action font-bold">{progressPercent}%</span>
              </div>

              <div className="w-full h-2 rounded-full bg-track overflow-hidden">
                <div
                  className="h-full bg-action transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              <div
                ref={logBoxRef} tabIndex={0} role="region" aria-label="Atividade do lote"
                className="max-h-36 overflow-y-auto space-y-1 text-xs font-mono p-3 rounded-xl bg-muted border border-line text-secondary"
              >
                {logs.map((lg, i) => (
                  <div
                    key={i}
                    className={`leading-relaxed ${
                      lg.type === "success"
                        ? "text-success"
                        : lg.type === "error"
                        ? "text-danger font-bold"
                        : "text-secondary"
                    }`}
                  >
                    <span className="text-secondary">[{lg.time}]</span> {lg.text}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ### banner de lote concluído com download imediato ### */}
          {!isProcessing && hasResults && (
            <div className="mt-8 p-6 rounded-3xl border border-emerald-500/30 bg-emerald-500/10 animate-slide-up flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-success flex-shrink-0" />
                  <h4 className="font-bold text-ink text-base">
                    {batchFinished ? "Transcrição concluída" : "Resultados parciais"}
                  </h4>
                </div>
                <p className="text-xs text-secondary max-w-xl">
                  Baixe o arquivo <strong>.txt consolidado</strong> ou copie o conteúdo.
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleDownloadBatchTxt}
                  className="btn-success btn-sm inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Baixar TXT</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyBatchTxt}
                  className="glass-button btn-sm inline-flex items-center gap-1.5"
                >
                  {isCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-success" />
                      <span>Copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-secondary" />
                      <span>Copiar texto</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setQueue([]);
                    setBatchFinished(false);
                    setBatchResults([]);
                    setLogs([]);
                  }}
                  className="btn-ghost btn-sm inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Novo lote</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ### histórico de transcrições e modal de visualização ### */}
      <TranscriptionHistory
        history={history}
        onOpenItem={(it) => setSelectedHistoryItem(it)}
        onDeleteItem={(id) => {
          const updated = history.filter((h) => h.id !== id);
          setHistory(updated);
          saveTranscriptions(updated);
        }}
        onClearHistory={() => {
          setHistory([]);
          saveTranscriptions([]);
        }}
      />

      <TranscriptModal
        item={selectedHistoryItem}
        onClose={() => setSelectedHistoryItem(null)}
      />
    </section>
  );
}
