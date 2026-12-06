import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { states, labels, type Status, type Draft } from "./client";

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
      onCancel={onClose}
      className="m-auto w-[min(92vw,490px)] rounded-2xl bg-white p-6 text-slate-900 shadow-xl backdrop:bg-slate-900/40"
    >
      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-xl font-bold">{title}</h2>
        <button aria-label="閉じる" onClick={onClose} className="px-2 text-2xl">
          ×
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function TaskForm({
  initial,
  save,
  pending,
  error,
  readOnly,
}: {
  initial: Draft;
  save: (value: Draft) => void;
  pending: boolean;
  error: string;
  readOnly: boolean;
}) {
  const [draft, setDraft] = useState(initial);
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (draft.title.trim()) save(draft);
      }}
    >
      <TextInput
        label="タスク名"
        isDisabled={readOnly}
        value={draft.title}
        onChange={(title) => setDraft({ ...draft, title })}
      />
      <label className="grid gap-1 text-sm font-medium">
        説明
        <textarea
          rows={4}
          maxLength={4000}
          disabled={readOnly}
          className="rounded-lg border border-slate-300 p-3"
          value={draft.description}
          onChange={(e) => setDraft({ ...draft, description: e.target.value })}
        />
      </label>
      <label className="grid gap-1 text-sm font-medium">
        状態
        <select
          disabled={readOnly}
          className="rounded-lg border border-slate-300 p-2"
          value={draft.status}
          onChange={(e) =>
            setDraft({ ...draft, status: e.target.value as Status })
          }
        >
          {states.map((s) => (
            <option value={s} key={s}>
              {labels[s]}
            </option>
          ))}
        </select>
      </label>
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      {!readOnly && (
        <Button
          variant="primary"
          type="submit"
          label="保存"
          isDisabled={
            pending || !draft.title.trim() || draft.title.trim().length > 160
          }
        />
      )}
    </form>
  );
}
