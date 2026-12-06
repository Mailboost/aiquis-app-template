import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "@astryxdesign/core/Button";
import { X } from "lucide-react";

export function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[90dvh] w-[min(94vw,640px)] overflow-y-auto rounded-2xl border border-border bg-card p-6 text-primary shadow-xl backdrop:bg-slate-900/40"
    >
      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-xl font-bold">{title}</h2>
        <Button
          label="閉じる"
          variant="ghost"
          isIconOnly
          icon={<X size={16} />}
          onClick={onClose}
        />
      </div>
      {children}
    </dialog>
  );
}
