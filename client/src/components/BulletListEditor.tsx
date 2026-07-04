/**
 * BulletListEditor
 *
 * A lightweight bulleted-list editor that stores its value as a newline-separated
 * string (compatible with the existing `learningObjectives` text column).
 *
 * Each line is one bullet. The user can:
 *   - Type in any bullet field
 *   - Press Enter to add a new bullet below the current one
 *   - Press Backspace on an empty bullet to delete it and move focus up
 *   - Click the × button on any bullet to remove it
 *   - Click "Add objective" to append a new empty bullet
 *
 * Design note: lines are kept in local state so that empty bullets are NOT
 * stripped on every render (which would make the "Add objective" button appear
 * broken). The parent value is only updated when a line's content changes, not
 * on every intermediate empty-line insertion.
 */

import { useState, useEffect, useRef, KeyboardEvent } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  /** Newline-separated string — the raw DB value */
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

/** Parse the external value into an array of lines for display */
function parseValue(value: string): string[] {
  if (!value || value.trim() === "") return [""];
  const lines = value.split("\n");
  return lines.length === 0 ? [""] : lines;
}

/** Serialise lines back to the newline-separated string, stripping trailing empties */
function serialise(lines: string[]): string {
  // Keep all lines except trailing empty ones
  let end = lines.length;
  while (end > 1 && lines[end - 1].trim() === "") end--;
  return lines.slice(0, end).join("\n");
}

export default function BulletListEditor({ value, onChange, placeholder }: Props) {
  const [lines, setLines] = useState<string[]>(() => parseValue(value));
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Sync external value changes (e.g. when the parent resets the form) without
  // clobbering in-progress edits. Only sync when the serialised form differs.
  useEffect(() => {
    const external = parseValue(value);
    const current = serialise(lines);
    if (current !== value) {
      setLines(external);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const commitLines = (next: string[]) => {
    setLines(next);
    onChange(serialise(next));
  };

  const update = (idx: number, text: string) => {
    const next = lines.map((l, i) => (i === idx ? text : l));
    commitLines(next);
  };

  const addAfter = (idx: number) => {
    const next = [...lines.slice(0, idx + 1), "", ...lines.slice(idx + 1)];
    setLines(next); // set locally first so the new input renders
    onChange(serialise(next));
    setTimeout(() => inputRefs.current[idx + 1]?.focus(), 0);
  };

  const removeAt = (idx: number) => {
    if (lines.length === 1) {
      commitLines([""]);
      return;
    }
    const next = lines.filter((_, i) => i !== idx);
    commitLines(next);
    setTimeout(() => inputRefs.current[Math.max(0, idx - 1)]?.focus(), 0);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>, idx: number) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addAfter(idx);
    } else if (e.key === "Backspace" && lines[idx] === "" && lines.length > 1) {
      e.preventDefault();
      removeAt(idx);
    }
  };

  return (
    <div className="space-y-1.5">
      {lines.map((line, idx) => (
        <div key={idx} className="flex items-center gap-2 group">
          {/* Bullet dot */}
          <span
            className="w-1.5 h-1.5 rounded-full shrink-0 mt-0.5"
            style={{ background: "oklch(0.73 0.15 76)" }}
          />
          <input
            ref={(el) => { inputRefs.current[idx] = el; }}
            type="text"
            value={line}
            onChange={(e) => update(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            placeholder={idx === 0 ? (placeholder ?? "Type an objective…") : "Another objective…"}
            className="flex-1 bg-transparent border-0 border-b border-border focus:border-primary focus:outline-none text-sm py-0.5 placeholder:text-muted-foreground/60 transition-colors"
          />
          {lines.length > 1 && (
            <button
              type="button"
              onClick={() => removeAt(idx)}
              className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
              aria-label="Remove objective"
            >
              <X size={13} />
            </button>
          )}
        </div>
      ))}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => addAfter(lines.length - 1)}
        className="gap-1.5 text-xs text-muted-foreground hover:text-foreground mt-1 h-7 px-2"
      >
        <Plus size={12} />
        Add objective
      </Button>
    </div>
  );
}
