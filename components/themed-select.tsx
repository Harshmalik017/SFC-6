"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";

export type SelectOption = { slug: string; name: string };

type ThemedSelectProps = {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder: string;
  label: string;
  disabled?: boolean;
  searchable?: boolean;
  clearable?: boolean;
};

export function ThemedSelect({
  value,
  onChange,
  options,
  placeholder,
  label,
  disabled = false,
  searchable = false,
  clearable = true,
}: ThemedSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const selected = options.find((option) => option.slug === value);
  const filtered = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    return search
      ? options.filter((option) => option.name.toLocaleLowerCase().includes(search))
      : options;
  }, [options, query]);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  const choose = (next: string) => {
    onChange(next);
    setQuery("");
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(false);
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setOpen(true);
          }
        }}
        className="clay-inset flex min-h-12 w-full items-center justify-between gap-2 rounded-2xl px-2.5 py-2 text-left text-xs leading-snug text-amber-950 transition sm:px-3 sm:text-sm focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-400/25 disabled:cursor-not-allowed disabled:bg-amber-50/70 disabled:text-amber-900/35"
      >
        <span className={`min-w-0 whitespace-normal break-words ${selected ? "font-semibold" : "text-amber-900/55"}`}>
          {selected?.name ?? placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-orange-700 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="absolute z-30 mt-2 w-full overflow-hidden rounded-2xl border border-orange-200/80 bg-[#fffaf0] p-1.5 shadow-clay-dialog">
          {searchable && (
            <label className="mb-1 flex items-center gap-2 rounded-xl border border-amber-200/70 bg-white/70 px-3 py-2">
              <Search className="h-3.5 w-3.5 text-orange-700" aria-hidden="true" />
              <span className="sr-only">Search {label.toLowerCase()}</span>
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={`Find ${label.toLowerCase()}...`}
                className="min-w-0 flex-1 bg-transparent text-sm text-amber-950 outline-none placeholder:text-amber-900/35"
              />
            </label>
          )}
          <div id={listId} role="listbox" aria-label={label} className="max-h-64 overflow-y-auto rounded-xl">
            {selected && clearable && (
              <button
                type="button"
                role="option"
                aria-selected="false"
                onClick={() => choose("")}
                className="flex w-full items-center rounded-xl px-3 py-2 text-left text-sm text-amber-900/60 transition hover:bg-amber-100/70 focus:bg-amber-100/70 focus:outline-none"
              >
                Clear selection
              </button>
            )}
            {filtered.map((option) => {
              const active = option.slug === value;
              return (
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  key={option.slug}
                  onClick={() => choose(option.slug)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left text-xs leading-snug transition sm:px-3 sm:text-sm focus:outline-none ${active ? "bg-orange-100 font-semibold text-orange-900 focus:bg-orange-100" : "text-amber-950 hover:bg-amber-50 focus:bg-amber-50"}`}
                >
                  <span className="min-w-0 whitespace-normal break-words">{option.name}</span>
                  {active && <Check className="h-4 w-4 shrink-0 text-orange-700" aria-hidden="true" />}
                </button>
              );
            })}
            {filtered.length === 0 && (
              <p className="px-3 py-4 text-center text-sm text-amber-900/50">No matching option</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
