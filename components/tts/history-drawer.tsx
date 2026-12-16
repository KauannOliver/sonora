"use client";
import { StudioDialog } from "../studio-dialog";

import React from "react";
import { GenerationHistoryItem } from "@/types/elevenlabs";
import { History, Trash2, ArrowUpRight, Clock, X } from "lucide-react";

interface HistoryDrawerProps {
  history: GenerationHistoryItem[];
  onSelectHistoryItem: (item: GenerationHistoryItem) => void;
  onClearHistory: () => void;
  onDeleteItem: (id: string) => void;
  isOpen: boolean;
  onClose: () => void;
}

export function HistoryDrawer({
  history,
  onSelectHistoryItem,
  onClearHistory,
  onDeleteItem,
  isOpen,
  onClose,
}: HistoryDrawerProps) {
  if (!isOpen) return null;

  return (
    <StudioDialog title="Histórico de narrações" onClose={onClose}>
      <div className="glass rounded-3xl w-full max-w-xl border border-line shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="p-5 border-b border-line flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-soft text-action flex items-center justify-center border border-accent">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-ink text-base">Histórico de narrações</h3>
              <p className="text-xs text-secondary">Salvo neste navegador</p>
            </div>
          </div>
          <button
            onClick={onClose} aria-label="Fechar histórico"
            className="p-1.5 rounded-lg text-secondary hover:text-ink hover:bg-muted"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content list */}
        <div className="p-5 overflow-y-auto space-y-3 flex-1">
          {history.length === 0 ? (
            <div className="py-12 text-center text-secondary text-sm">
              Nenhuma geração gravada no histórico ainda.
            </div>
          ) : (
            history.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-2xl border border-line bg-muted hover:bg-muted hover:border-accent transition-all space-y-2 group"
              >
                <div className="flex items-center justify-between text-xs text-secondary">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-ink">{item.voiceName}</span>
                    <span>•</span>
                    <span>{item.characterCount} caracteres</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-secondary">
                    <Clock className="w-3 h-3" />
                    <span>{new Date(item.createdAt).toLocaleString("pt-BR")}</span>
                  </div>
                </div>

                <p className="text-sm text-secondary line-clamp-2 italic">
                  &ldquo;{item.text}&rdquo;
                </p>

                <div className="pt-1 flex items-center justify-between">
                  <button
                    onClick={() => {
                      onSelectHistoryItem(item);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-action hover:text-action"
                  >
                    <span>Carregar no editor</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => onDeleteItem(item.id)}
                    className="opacity-0 group-hover:opacity-100 text-secondary hover:text-danger p-1 transition-opacity"
                    title="Remover do histórico"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {history.length > 0 && (
          <div className="p-4 border-t border-line bg-muted flex items-center justify-between">
            <span className="text-xs text-secondary">
              {history.length} {history.length === 1 ? "registro salvo" : "registros salvos"}
            </span>
            <button
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 text-xs text-danger hover:text-danger font-medium"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Limpar histórico</span>
            </button>
          </div>
        )}
      </div>
    </StudioDialog>
  );
}
