import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
const accentStyle = "border border-orange-500/20 bg-gradient-to-br from-amber-400 to-orange-500 text-amber-950 shadow-clay-button hover:brightness-105 hover:shadow-clay-button-hover active:shadow-clay-button-pressed";
const v = cva("inline-flex items-center justify-center gap-2 rounded-2xl text-sm font-semibold transition-[color,background-color,box-shadow,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/40 disabled:cursor-not-allowed disabled:opacity-50 active:translate-y-px", { variants: { variant: { default: "border border-amber-500/20 bg-gradient-to-br from-orange-500 to-amber-500 text-white shadow-clay-button hover:brightness-105 hover:shadow-clay-button-hover active:shadow-clay-button-pressed", accent: accentStyle, ghost: "text-amber-950 hover:bg-amber-100/70", outline: "border border-amber-200 bg-[#fffaf0] text-amber-950 shadow-clay-soft hover:bg-amber-50 hover:shadow-clay-button-hover active:shadow-clay-button-pressed", green: accentStyle }, size: { default: "h-10 px-4", sm: "h-8 px-3", icon: "h-10 w-10" } }, defaultVariants: { variant: "default", size: "default" } });
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof v> { asChild?: boolean }
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild, ...p }, ref) => { const C = asChild ? Slot : "button"; return <C ref={ref} className={cn(v({ variant, size }), className)} {...p} />; });
Button.displayName = "Button";
