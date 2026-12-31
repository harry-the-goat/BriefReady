"use client";

import { useState } from "react";

/* Single-line editor for list items. Click to edit, Enter saves, Escape cancels. */
export function EditableLine({
  value,
  onSave,
  className = "",
}: {
  value: string;
  onSave: (v: string) => void;
  className?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => {
          setDraft(value);
          setEditing(true);
        }}
        className={`block w-full cursor-text text-left decoration-subtle decoration-dotted underline-offset-4 hover:underline ${className}`}
      >
        {value || "Untitled"}
      </button>
    );
  }

  return (
    <input
      autoFocus
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        onSave(draft.trim() || value);
        setEditing(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          setDraft(value);
          e.currentTarget.blur();
        }
      }}
      className="w-full rounded-[8px] border border-accent/50 bg-canvas px-2 py-1 text-sm text-ink outline-none"
    />
  );
}

/*
 * Document line. Edits happen in place; the change is saved on blur.
 * The parent should pass key={value} so the DOM resets when the saved text changes.
 */
export function EditableBlock({
  value,
  placeholder,
  onCommit,
  className = "",
}: {
  value: string;
  placeholder: string;
  onCommit: (v: string) => void;
  className?: string;
}) {
  return (
    <div
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-label={placeholder}
      data-placeholder={placeholder}
      spellCheck
      onBlur={(e) => {
        const next = (e.currentTarget.textContent ?? "").trim();
        if (next !== value) onCommit(next);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
      className={`editable min-h-[1.75rem] outline-none ${className}`}
    >
      {value}
    </div>
  );
}