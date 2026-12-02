"use client";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";

export type SelectOption = { slug: string; name: string };
export function ThemedSelect({ value, onChange, options, placeholder, label, disabled = false, searchable = false, clearable = true }: {
  value: string; onChange: (value: string) => void; options: SelectOption[]; placeholder: string;
  label: string; disabled?: boolean; searchable?: boolean; clearable?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [limit, setLimit] = useState(50);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const selected = options.find((option) => option.slug === value);
  const filtered = useMemo(() => {
    const text = query.trim().toLocaleLowerCase();
    const matches = text ? options.filter((option) => option.name.toLocaleLowerCase().includes(text)) : options;
    return selected && clearable && !text ? [{ slug: "", name: "Clear selection" }, ...matches] : matches;
  }, [options, query, selected, clearable]);
  const visible = filtered.slice(0, limit);
  const close = (restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) trigger.current?.focus();
  };
  const choose = (next: string) => { onChange(next); setQuery(""); setActive(0); close(true); };
  useEffect(() => {
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  useEffect(() => { if (disabled) setOpen(false); }, [disabled]);
  useEffect(() => {
    if (!open) return;
    if (searchable && matchMedia("(pointer: fine)").matches) input.current?.focus();
    else list.current?.focus();
  }, [open, searchable]);
  useEffect(() => {
    if (open) document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, open, id]);
  return <div ref={root} className="relative min-w-0" onKeyDown={(event) => {
    if (!open) return;
    if (event.key === "Escape") { event.preventDefault(); close(true); }
    if (event.key === "Tab") close();
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      setActive((current) => event.key === "Home" ? 0 : event.key === "End" ? Math.max(0, visible.length - 1) : Math.max(0, Math.min(visible.length - 1, current + (event.key === "ArrowDown" ? 1 : -1))));
    }
    if ((event.key === "Enter" || event.key === " " && event.target === list.current) && event.target !== trigger.current && (event.target === input.current || event.target === list.current)) {
      event.preventDefault();
      if (visible[active]) choose(visible[active].slug);
    }
  }}>
    <button ref={trigger} type="button" aria-label={label} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? id : undefined} disabled={disabled}
      onClick={() => { setOpen((current) => !current); setActive(0); }}
      onKeyDown={(event) => { if (!open && ["ArrowDown", "ArrowUp"].includes(event.key)) { event.preventDefault(); setOpen(true); setActive(0); } }}
      className="clay-inset flex min-h-12 w-full items-center justify-between gap-2 rounded-2xl px-2.5 py-2 text-left text-xs leading-snug text-amber-950 transition-colors focus-visible:ring-2 focus-visible:ring-orange-500 disabled:cursor-not-allowed disabled:opacity-50 sm:px-3 sm:text-sm">
      <span className="min-w-0 whitespace-normal break-words">{selected?.name ?? placeholder}</span><ChevronDown className={`h-4 w-4 shrink-0 text-orange-700 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
    </button>
    {open && <div className="absolute z-30 mt-2 w-full min-w-[160px] overflow-hidden rounded-2xl border border-orange-200 bg-[#fffaf0] p-1.5 shadow-clay-dialog">
      {searchable && <label className="mb-1 flex items-center gap-2 rounded-xl border border-amber-200 bg-white px-3 py-2"><Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /><span className="sr-only">Search {label.toLowerCase()}</span><input ref={input} role="combobox" aria-expanded="true" aria-controls={id} aria-activedescendant={visible.length ? `${id}-${active}` : undefined} name={`${id}-search`} autoComplete="off" value={query} onChange={(event) => { setQuery(event.target.value); setActive(0); setLimit(50); }} placeholder={`Find ${label.toLowerCase()}…`} className="min-w-0 flex-1 bg-transparent text-sm" /></label>}
      <div ref={list} id={id} role="listbox" tabIndex={-1} aria-label={label} aria-activedescendant={visible.length ? `${id}-${active}` : undefined} className="max-h-64 overflow-y-auto overscroll-contain rounded-xl">
        {visible.map((option, index) => <button key={option.slug} id={`${id}-${index}`} type="button" role="option" tabIndex={-1} aria-selected={value === option.slug} onClick={() => choose(option.slug)} onPointerMove={() => setActive(index)} className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm ${index === active ? "bg-orange-100" : "hover:bg-amber-50"}`}><span className="min-w-0 break-words">{option.name}</span>{value === option.slug && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}</button>)}
      </div>
      {filtered.length > visible.length && <button type="button" className="w-full rounded-xl p-2 text-sm font-semibold underline" onClick={() => setLimit((current) => current + 50)}>Show more options</button>}
      {!visible.length && <p role="status" className="p-3 text-center text-sm">No matching option</p>}
    </div>}
  </div>;
}
