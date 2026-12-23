import React, { useEffect, useRef } from 'react';

interface Glyph {
  /** Độ rộng, đường viền và các nét bút [x, y, độ dày, …] trong em 1000. */
  w: number;
  d: string;
  s: number[][];
}
interface Handwriting {
  space: number;
  ascent: number;
  descent: number;
  glyphs: Record<string, Glyph>;
}

const EM = 1000;
const LINE_EM = 1250;
/** Quãng nhấc bút giữa hai nét, tính bằng độ dài nét tương đương. */
const PEN_LIFT = 90;

/** Thời gian viết một dòng: theo số chữ, có trần để tên dài không bắt chờ lâu. */
export function handwritingMs(text: string, msPerChar: number, maxMs: number): number {
  return Math.min(maxMs, text.replace(/\s/g, '').length * msPerChar);
}

/**
 * Viết chữ từng nét như bút máy lên MỘT canvas: mỗi khung hình chỉ vẽ thêm đoạn mực mới,
 * nên lúc trang lật cả dòng chữ chỉ là một tấm ảnh tĩnh (trước đây mỗi chữ cái là một lớp GPU riêng).
 */
export const HandwrittenText: React.FC<{
  text: string;
  /** Mốc bắt đầu và thời gian viết (ms) tính từ khi `active`. */
  at: number;
  ms: number;
  active: boolean;
  className?: string;
}> = ({ text, at, ms, active, className = '' }) => {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let raf = 0;
    let cancelled = false;
    const t0 = performance.now();

    import('../../data/greetingHandwriting.json').then(({ default: raw }) => {
      if (cancelled) return;
      const font = raw as unknown as Handwriting;
      const ctx = canvas.getContext('2d');
      const boxWidth = canvas.parentElement?.clientWidth ?? 0;
      if (!ctx || !boxWidth) return;
      const style = getComputedStyle(canvas);

      // Xếp dòng: xuống hàng theo từ, căn giữa; một từ dài hơn khung thì thu nhỏ cỡ chữ
      const chars = (word: string) => Array.from(word.normalize('NFC'));
      ctx.font = `100px ${style.fontFamily}`;
      const fallbackWidth = (c: string) => ctx.measureText(c).width * 10;
      const advance = (c: string) => font.glyphs[c]?.w ?? fallbackWidth(c);
      const words = text.split(/\s+/).filter(Boolean).map((word) => {
        const cs = chars(word);
        return { cs, w: cs.reduce((sum, c) => sum + advance(c), 0) };
      });
      const margin = 160; // nét hất ra ngoài khung chữ
      const widest = Math.max(1, ...words.map((w) => w.w));
      const fit = (w: number) => (boxWidth * EM) / (w + margin * 2 + 1);
      const oneLine = words.reduce((sum, w) => sum + w.w + font.space, -font.space);
      const size = parseFloat(style.fontSize);
      // Chỉ hơi dài thì thu nhỏ tối đa 20% cho vừa một dòng, tránh rớt lại một chữ
      const px = fit(oneLine) >= size * 0.8 ? Math.min(size, fit(oneLine)) : Math.min(size, fit(widest));
      const maxLine = (boxWidth * EM) / px - margin * 2;
      const lines: { words: typeof words; w: number }[] = [];
      for (const word of words) {
        const last = lines[lines.length - 1];
        if (last && last.w + font.space + word.w <= maxLine) {
          last.words.push(word);
          last.w += font.space + word.w;
        } else lines.push({ words: [word], w: word.w });
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const height = (lines.length * LINE_EM + 200) * (px / EM);
      canvas.width = Math.round(boxWidth * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.height = `${height}px`;
      if (!active) return;

      ctx.fillStyle = ctx.strokeStyle = style.color;
      ctx.lineCap = ctx.lineJoin = 'round';
      const k = (px * dpr) / EM;

      // Mỗi chữ một mục, `from`/`to` là vị trí trên tổng quãng đường bút đi
      type Item = { c: string; x: number; y: number; from: number; to: number; path?: Path2D; strokes: number[][] };
      const items: Item[] = [];
      let travel = 0;
      lines.forEach((line, row) => {
        let x = ((boxWidth * EM) / px - line.w) / 2;
        const y = 100 + row * LINE_EM + (LINE_EM + font.ascent - font.descent) / 2;
        line.words.forEach((word, i) => {
          if (i) x += font.space;
          for (const c of word.cs) {
            const g = font.glyphs[c];
            const strokes = g?.s ?? [];
            const from = travel;
            for (const s of strokes) travel += strokeLength(s) + PEN_LIFT;
            if (!g) travel += 600;
            items.push({ c, x, y, from, to: travel, path: g && new Path2D(g.d), strokes });
            x += advance(c);
          }
        });
      });

      let done = 0;
      let pen = 0;
      const draw = (now: number) => {
        const p = Math.min(1, (now - t0 - at) / Math.max(1, ms));
        if (p > 0) {
          const target = travel * p;
          while (done < items.length) {
            const it = items[done];
            const finished = target >= it.to;
            ctx.setTransform(k, 0, 0, k, it.x * k, it.y * k);
            if (finished) {
              // Chốt chữ bằng đường viền thật của font để nét sắc và không sót mực
              if (it.path) ctx.fill(it.path);
              else {
                ctx.font = `${EM * 0.7}px ${style.fontFamily}`;
                ctx.fillText(it.c, 0, 0);
              }
              done++;
              continue;
            }
            if (it.path) {
              ctx.save();
              ctx.clip(it.path);
              inkBetween(ctx, it.strokes, pen - it.from, target - it.from);
              ctx.restore();
            }
            break;
          }
          pen = target;
        }
        if (p < 1) raf = requestAnimationFrame(draw);
      };
      raf = requestAnimationFrame(draw);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [text, at, ms, active]);

  return (
    <div className="w-full">
      <canvas ref={ref} role="img" aria-label={text} className={`block w-full font-codex ${className}`} />
    </div>
  );
};

function strokeLength(s: number[]): number {
  let len = 0;
  for (let i = 3; i < s.length; i += 3) len += Math.hypot(s[i] - s[i - 3], s[i + 1] - s[i - 2]);
  return len;
}

/** Vẽ phần mực nằm giữa hai vị trí bút (tính từ đầu chữ). */
function inkBetween(ctx: CanvasRenderingContext2D, strokes: number[][], a: number, b: number): void {
  let pos = 0;
  for (const s of strokes) {
    if (s.length === 3) {
      if (pos <= b && pos >= a) segment(ctx, s[0], s[1], s[0], s[1], s[2]);
    }
    for (let i = 3; i < s.length; i += 3) {
      const len = Math.hypot(s[i] - s[i - 3], s[i + 1] - s[i - 2]) || 1;
      const f0 = Math.max(0, (a - pos) / len);
      const f1 = Math.min(1, (b - pos) / len);
      if (f1 > f0) {
        const dx = s[i] - s[i - 3];
        const dy = s[i + 1] - s[i - 2];
        segment(
          ctx,
          s[i - 3] + dx * f0,
          s[i - 2] + dy * f0,
          s[i - 3] + dx * f1,
          s[i - 2] + dy * f1,
          Math.max(s[i + 2], s[i - 1])
        );
      }
      pos += len;
    }
    pos += PEN_LIFT;
  }
}

function segment(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w: number): void {
  // rộng hơn nét thật một chút, phần thừa đã bị cắt theo viền chữ
  ctx.lineWidth = w * 1.3 + 14;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1 + 0.01, y1);
  ctx.stroke();
}
