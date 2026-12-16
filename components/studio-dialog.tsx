"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function StudioDialog({ title, onClose, children }: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    const leave = () => dialog.requestClose();
    window.addEventListener("hashchange", leave);
    return () => {
      window.removeEventListener("hashchange", leave);
      dialog.close();
    };
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={onClose} className="overlay p-4">
      <div className="flex justify-center">{children}</div>
    </dialog>
  );
}
