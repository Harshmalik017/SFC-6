"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { BarChart3, FileText, Landmark, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const navigation = [
  { href: "/", label: "Home", icon: Landmark },
  { href: "/reports", label: "Reports", icon: FileText },
];

export function Header() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const menuButton = useRef<HTMLButtonElement>(null);
  const close = () => setOpen(false);
  const item = "flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-orange-50/90 transition hover:bg-white/10 hover:text-white";
  return (
    <header onKeyDown={(event) => { if (event.key === "Escape" && open) { close(); menuButton.current?.focus(); } }} className="sticky top-0 z-50 border-b border-amber-950/30 bg-gradient-to-r from-[#542817] via-[#6c3218] to-[#8f4315] text-white shadow-[0_8px_22px_rgba(89,45,20,0.22)]">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
        <Link aria-current={pathname === "/" ? "page" : undefined} prefetch={false} href="/" className="flex items-center gap-2 font-semibold tracking-tight text-white"><span className="rounded-xl border border-white/15 bg-white/10 p-2 shadow-[3px_3px_8px_rgba(64,28,10,0.2),inset_1px_1px_0_rgba(255,255,255,0.2)]"><BarChart3 className="h-5 w-5 text-amber-300" /></span><span>SFC Dashboard</span><span className="hidden text-xs font-normal text-orange-100/75 xl:inline">· Sixth State Finance Commission, UP</span></Link>
        <nav aria-label="Main navigation" className="hidden items-center gap-2 lg:flex">{navigation.map(({ href, label, icon: Icon }) => <Link key={href} aria-current={pathname === href ? "page" : undefined} prefetch={false} href={href} onClick={close} className={`${item} bg-white/5`}><Icon aria-hidden="true" className="h-4 w-4 text-amber-300" />{label}</Link>)}</nav>
        <Button ref={menuButton} variant="ghost" size="icon" className="text-white lg:hidden" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="mobile-navigation" onClick={() => setOpen(!open)}>{open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}</Button>
      </div>
      {open && <nav id="mobile-navigation" aria-label="Mobile navigation" className="max-h-[80vh] overflow-y-auto overscroll-contain border-t border-white/10 px-4 pb-3 lg:hidden">{navigation.map(({ href, label, icon: Icon }) => <Link key={href} prefetch={false} href={href} aria-current={pathname === href ? "page" : undefined} onClick={close} className={item}><Icon className="h-4 w-4 text-amber-300" aria-hidden="true" />{label}</Link>)}</nav>}
    </header>
  );
}
