export const DEFAULT_COLORS = ["#c2410c", "#d97706", "#0f766e", "#7c3aed", "#be123c", "#0369a1"];
const TRACK = "#efe3cf", INK = "#624733";
const fmtPct = (value: number) => `${value >= 10 ? value.toFixed(0) : value.toFixed(1)}%`;

export function Ring({ pct, size = 64, stroke = 8, color, label, caption }: { pct: number; size?: number; stroke?: number; color: string; label?: string; caption?: string }) {
  const clamped = Math.max(0, Math.min(100, pct));
  const radius = (size - stroke) / 2, circumference = 2 * Math.PI * radius;
  return <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${label ?? fmtPct(clamped)}${caption ? ` ${caption}` : ""}`} className="shrink-0">
    <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={TRACK} strokeWidth={stroke} />
    {clamped > 0 && <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${circumference * clamped / 100} ${circumference}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}
    <text x="50%" y={caption ? "47%" : "52%"} textAnchor="middle" dominantBaseline="middle" fontSize={size * 0.24} fontWeight="700" fill="#3b2a1a">{label ?? fmtPct(clamped)}</text>
    {caption && <text x="50%" y="68%" textAnchor="middle" dominantBaseline="middle" fontSize={size * 0.14} fill={INK}>{caption}</text>}
  </svg>;
}
