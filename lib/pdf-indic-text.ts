import { Buffer } from "buffer";
import { create, type Font, type GlyphRun } from "fontkit";
import type { jsPDF } from "jspdf";

const indic = /[\u0900-\u097f]/;
const fonts = new Map<string, Font>();
const graphemes = new Intl.Segmenter("hi", { granularity: "grapheme" });

function readFont(data: string) {
  const cached = fonts.get(data);
  if (cached) return cached;
  const font = create(Buffer.from(data, "base64"));
  if (font.type !== "TTF") throw new Error("The Hindi PDF renderer requires a TrueType font.");
  fonts.set(data, font);
  return font;
}

export function installIndicText(doc: jsPDF, data: { regular: string; bold: string }) {
  const regular = readFont(data.regular);
  const bold = readFont(data.bold);
  const originalText = doc.text.bind(doc);
  const originalWidth = doc.getStringUnitWidth.bind(doc);
  const originalSplit = doc.splitTextToSize.bind(doc);
  const layouts = new Map<string, GlyphRun[]>();
  const currentFont = () => doc.getFont().fontStyle.includes("bold") ? bold : regular;
  const layout = (value: string, font = currentFont()) => {
    const key = `${font.postscriptName}:${value}`;
    const cached = layouts.get(key);
    if (cached) return cached;
    const runs = value.split(/([\u0900-\u097f\u200c\u200d]+)/u).filter(Boolean).map((part) => font.layout(part));
    if (runs.some((run) => run.glyphs.some((glyph) => glyph.id === 0))) throw new Error("The PDF font is missing a character required by this Hindi text.");
    layouts.set(key, runs);
    return runs;
  };
  const unitWidth = (value: string, font = currentFont()) =>
    layout(value, font).reduce((sum, run) => sum + run.positions.reduce((width, position) => width + position.xAdvance, 0), 0) / font.unitsPerEm;

  doc.getStringUnitWidth = (value, options) => {
    if (!indic.test(value)) return originalWidth(value, options);
    const font = (options?.font?.fontStyle ?? doc.getFont().fontStyle).includes("bold") ? bold : regular;
    return unitWidth(value, font);
  };
  doc.splitTextToSize = (value, maxWidth, options) => {
    const paragraphs: string[] = Array.isArray(value) ? value : String(value).split(/\r\n|\r|\n/);
    if (!paragraphs.some((paragraph) => indic.test(paragraph))) return originalSplit(value, maxWidth, options);
    if (!(maxWidth > 0)) throw new Error("Hindi PDF text requires a positive wrapping width.");
    const size = options?.fontSize ?? doc.getFontSize();
    const font = (options?.fontStyle ?? doc.getFont().fontStyle).includes("bold") ? bold : regular;
    const width = (line: string) => unitWidth(line, font) * size / doc.internal.scaleFactor;
    return paragraphs.flatMap((paragraph) => {
      const lines: string[] = [];
      let line = "";
      for (const word of paragraph.split(/\s+/).filter(Boolean)) {
        const next = line ? `${line} ${word}` : word;
        if (width(next) <= maxWidth) { line = next; continue; }
        if (line) { lines.push(line); line = ""; }
        for (const { segment } of graphemes.segment(word)) {
          if (line && width(line + segment) > maxWidth) { lines.push(line); line = ""; }
          line += segment;
        }
      }
      lines.push(line);
      return lines;
    });
  };

  // jsPDF lacks Indic GSUB/GPOS. Shaped outlines preserve appearance; invisible Unicode preserves search/copy.
  doc.text = (value, x, y, options, transform) => {
    const lines = (Array.isArray(value) ? value : [value]).flatMap((line) => line.split(/\r\n|\r|\n/));
    if (!lines.some((line) => indic.test(line))) return originalText(value, x, y, options, transform);
    if (options?.angle || transform || options?.align === "justify") throw new Error("Rotated or justified Hindi PDF text is not supported.");
    const font = currentFont();
    const em = doc.getFontSize() / doc.internal.scaleFactor;
    const scale = em / font.unitsPerEm;
    const lineHeight = (options?.lineHeightFactor ?? doc.getLineHeightFactor()) * em;
    const descent = em * (doc.getLineHeightFactor() - 1);
    let baseline = y;
    switch (options?.baseline) {
      case "top": baseline += em - descent; break;
      case "hanging": baseline += em - 2 * descent; break;
      case "middle": baseline += em / 2 - descent; break;
      case "bottom": baseline -= descent; break;
    }
    lines.forEach((line, index) => {
      const lineY = baseline + index * lineHeight;
      if (!indic.test(line)) { originalText(line, x, y + index * lineHeight, options); return; }
      const width = unitWidth(line, font) * em;
      let penX = x - (options?.align === "right" ? width : options?.align === "center" ? width / 2 : 0);
      let penY = lineY;
      doc.saveGraphicsState();
      doc.setFillColor(doc.getTextColor());
      for (const run of layout(line, font)) {
        run.glyphs.forEach((glyph, glyphIndex) => {
          const position = run.positions[glyphIndex];
          const originX = penX + position.xOffset * scale;
          const originY = penY - position.yOffset * scale;
          const point = (gx: number, gy: number) => [originX + gx * scale, originY - gy * scale];
          const path: { op: string; c: number[] }[] = [];
          let previousX = 0;
          let previousY = 0;
          for (const command of glyph.path.commands) {
            const a = command.args;
            switch (command.command) {
              case "moveTo": path.push({ op: "m", c: point(a[0], a[1]) }); break;
              case "lineTo": path.push({ op: "l", c: point(a[0], a[1]) }); break;
              case "quadraticCurveTo":
                path.push({ op: "c", c: [
                  ...point(previousX + 2 / 3 * (a[0] - previousX), previousY + 2 / 3 * (a[1] - previousY)),
                  ...point(a[2] + 2 / 3 * (a[0] - a[2]), a[3] + 2 / 3 * (a[1] - a[3])),
                  ...point(a[2], a[3]),
                ] });
                break;
              case "bezierCurveTo": path.push({ op: "c", c: [...point(a[0], a[1]), ...point(a[2], a[3]), ...point(a[4], a[5])] }); break;
              case "closePath": path.push({ op: "h", c: [] }); break;
              default: throw new Error(`Unsupported PDF glyph path: ${command.command}`);
            }
            if (a.length) { previousX = a[a.length - 2]; previousY = a[a.length - 1]; }
          }
          if (path.length) doc.path(path).fill();
          penX += position.xAdvance * scale;
          penY -= position.yAdvance * scale;
        });
      }
      doc.restoreGraphicsState();
      originalText(line, x, y + index * lineHeight, { ...options, renderingMode: "invisible" });
    });
    return doc;
  };
}
