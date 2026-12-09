import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { lastNfcVerification } from '../../hooks/useNfcAutoVerify';
import { useApp } from '../../context/AppContext';
import { getFrameUrl } from '../../data/frames';

type RitualPhase = 'ritual' | 'converging' | 'opening' | 'done';


// Trang chào Ma Thần (mở app bằng thẻ NFC): 1 lần/ngày trên mỗi máy
const GREETING_DAY_KEY = 'lingervox.nfcGreeting.lastDay';
const GREETING_SEEN_KEY = 'lingervox.nfcGreeting.seen';
/** Thời điểm 3 trang cũ bắt đầu lật khi có 2 trang chào (khớp nhịp viết chữ & lật của trang chào 2). */
const GREETING_DELAY_MS = 7950;
const GREETING_PAGE1_FLIP_MS = 3150;
const GREETING_PAGE2_FLIP_MS = 7650;

function localDayKey(d = new Date()): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

interface NfcGreetingData {
  returning: boolean;
  name: string;
  title: string;
}

/** Kiểm tra xem có trang chào chờ hiển thị không (không ghi localStorage để có thể dựng sẵn lớp dưới bìa). */
function peekNfcGreeting(): NfcGreetingData | null {
  const v = lastNfcVerification.current;
  if (!v || !v.bearer || Date.now() - v.at > 60_000) return null;
  try {
    const today = localDayKey();
    if (localStorage.getItem(GREETING_DAY_KEY) === today) return null;
    const returning = localStorage.getItem(GREETING_SEEN_KEY) === '1';
    return { returning, name: v.bearer, title: v.deityTitle || 'Ma Thần' };
  } catch {
    return null;
  }
}

/** Ghi nhận đã hiển thị trang chào trong hôm nay. */
function markNfcGreetingShown(): void {
  try {
    localStorage.setItem(GREETING_DAY_KEY, localDayKey());
    localStorage.setItem(GREETING_SEEN_KEY, '1');
  } catch {
    // ignore storage errors
  }
}
// Tên sách trên bìa nằm sẵn trong video nên mỗi ngôn ngữ một bản (scripts/record-opening-video.cjs)
const openingVideo = (suffix: string) => ({
  url: `/assets/ritual/opening${suffix}.mp4`,
  first: `/assets/ritual/opening${suffix}-first.webp`,
  last: `/assets/ritual/opening${suffix}-last.webp`,
});

const BLACK_LEATHER_REF_URL =
  '/assets/aistudio/elegant-black-texture-of-a-book-cover_9937044__1__2342bf3e.jpg';
const GOLD_LEAF_FOIL_URL =
  '/assets/aistudio/shiny-yellow-leaf-gold-metall-texture-background_38679-986_364663a9.jpg';

/**
 * Detects whether the app is running inside a desktop shell (Electron / Tauri / WebView2)
 * or explicitly requested transparent splash mode via `?transparent=1`.
 */
function detectDesktopTransparentMode(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as any;
  if (
    w.__TAURI__ ||
    w.__TAURI_INTERNALS__ ||
    w.electron ||
    w.electronAPI ||
    w.chrome?.webview ||
    window.matchMedia?.('(display-mode: window-controls-overlay)')?.matches
  ) {
    return true;
  }
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('transparent') === '1' || params.get('desktop') === '1') {
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

interface StarParticle {
  id: number;
  x: number;
  y: number;
  size: number;
  opacity: number;
  duration: number;
  delay: number;
  color: string;
  isFourPoint?: boolean;
}

/**
 * Renders the 3D rolled/curled parchment lip along the leading right edge of a turning leaf
 * so the page edge looks softly curved and flexible rather than stiff.
 */
const CurvedPageLeadingRoll: React.FC = () => (
  <div className="absolute inset-y-0 right-0 w-24 sm:w-40 pointer-events-none overflow-hidden">
    <div
      className="w-full h-full"
      style={{
        background:
          'linear-gradient(90deg, transparent 0%, rgba(255,252,245,0.45) 35%, rgba(255,254,250,0.78) 62%, rgba(165,135,92,0.28) 86%, rgba(85,58,28,0.48) 100%)',
      }}
    />
  </div>
);

/** Tách cụm ký tự giữ nguyên dấu tiếng Việt (NFC + combining marks) để không bao giờ tách rời dấu khi hiện từng chữ. */
function splitGraphemes(word: string): string[] {
  const normalized = word.normalize('NFC');
  return normalized.match(/\P{M}\p{M}*/gu) ?? Array.from(normalized);
}

/**
 * Hiệu ứng viết mực từng chữ siêu nhẹ bằng CSS animation thuần (không dùng setInterval/setState):
 * - Mỗi chữ đã giữ sẵn kích thước thật từ khung hình đầu → không reflow/relayout.
 * - Chỉ animate opacity + translate3d ngắn, hoàn tất trước khi trang bắt đầu lật 3D.
 */
const InkWriteText: React.FC<{
  text: string;
  startDelayMs: number;
  stepMs?: number;
  maxDurationMs?: number;
  active: boolean;
  className?: string;
}> = ({ text, startDelayMs, stepMs = 32, maxDurationMs = 1100, active, className }) => {
  const tokens = useMemo(() => {
    const parts = text.normalize('NFC').split(/(\s+)/);
    const items: Array<{ isSpace: boolean; raw: string; chars: string[] }> = [];
    let totalSteps = 0;
    for (const part of parts) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        items.push({ isSpace: true, raw: part, chars: [] });
        totalSteps += 0.6;
      } else {
        const chars = splitGraphemes(part);
        items.push({ isSpace: false, raw: part, chars });
        totalSteps += chars.length;
      }
    }
    const effectiveStep =
      totalSteps > 1 ? Math.min(stepMs, maxDurationMs / totalSteps) : stepMs;
    return { items, effectiveStep };
  }, [text, stepMs, maxDurationMs]);

  let cursor = 0;
  return (
    <span className={className} aria-label={text}>
      {tokens.items.map((tok, wIdx) => {
        if (tok.isSpace) {
          cursor += 0.6;
          return <React.Fragment key={`s-${wIdx}`}>{tok.raw}</React.Fragment>;
        }
        return (
          <span key={`w-${wIdx}`} className="inline-block whitespace-nowrap">
            {tok.chars.map((ch, cIdx) => {
              const delay = Math.round(startDelayMs + cursor * tokens.effectiveStep);
              cursor += 1;
              return (
                <span
                  key={cIdx}
                  aria-hidden="true"
                  className={active ? 'animate-grimoire-ink-char' : 'opacity-0'}
                  style={active ? { animationDelay: `${delay}ms` } : undefined}
                >
                  {ch}
                </span>
              );
            })}
          </span>
        );
      })}
    </span>
  );
};

interface SpinePoint {
  x: number;
  y: number;
  nx: number;
  ny: number;
}

interface StardustMote {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  bornT: number;
  lifeDur: number;
  baseRadius: number;
  twinkleFreq: number;
  twinklePhase: number;
  isDiamond: boolean;
  color: string;
}

const ORBIT_CX = 160;
const ORBIT_CY = 160;
const ORBIT_R = 88;
// 196 deg clockwise revolution from entry tangent (-72 deg) lands at +124 deg,
// whose clockwise tangent aims straight back to the exact same Top-Left / Bottom-Right vertical screen edge!
const DEFAULT_EXIT_ARC = (196 / 180) * Math.PI * ORBIT_R; // 301.03px

/**
 * Evaluates a point at arc-length `s` along the unified Tangent -> Circle -> Tangent track:
 *  - s < 0: Straight tangent approach from Top-Left (idx=0) or Bottom-Right (idx=1) near the vertical edges of the screen
 *  - 0 <= s <= sExit: Pure circular orbit of radius R = 88 around (160, 160)
 *  - s > sExit: Straight tangent exit back toward Top-Left (idx=0) or Bottom-Right (idx=1) near the vertical edges of the screen
 */
function evalTrackPoint(
  idx: number,
  s: number,
  sExit: number
): { x: number; y: number; straightFactor: number } {
  // Entry angle (-72 deg / +108 deg) so the backward tangent extends to the Top-Left & Bottom-Right
  // corners along the two vertical edges of the screen (instead of the top/bottom horizontal edges)
  const thetaIn = idx === 0 ? (-72 * Math.PI) / 180 : (108 * Math.PI) / 180;

  // 1. Before touching the circle: straight tangent line from the vertical-edge corner
  if (s < 0) {
    const d = -s; // distance before entry point
    const x0 = ORBIT_CX + ORBIT_R * Math.cos(thetaIn);
    const y0 = ORBIT_CY + ORBIT_R * Math.sin(thetaIn);
    // Clockwise unit tangent at thetaIn
    const tx = -Math.sin(thetaIn);
    const ty = Math.cos(thetaIn);
    // Outward radial normal at thetaIn
    const nx = Math.cos(thetaIn);
    const ny = Math.sin(thetaIn);
    // Subtle, sweeping long-range arch (zero at d=0 so C1-smooth into the circle)
    const gentleArch = 10 * Math.pow(d / 480, 2);

    return {
      x: x0 - d * tx + nx * gentleArch,
      y: y0 - d * ty + ny * gentleArch,
      straightFactor: Math.min(1, d / 40),
    };
  }

  // 2. On the circular orbit: 100% pure circular arc of radius R = 88
  if (s <= sExit) {
    const theta = thetaIn + s / ORBIT_R;
    return {
      x: ORBIT_CX + ORBIT_R * Math.cos(theta),
      y: ORBIT_CY + ORBIT_R * Math.sin(theta),
      straightFactor: 0,
    };
  }

  // 3. After leaving the circle: straight tangent line gliding back to the origin vertical-edge corner
  const d = s - sExit;
  const thetaOut = thetaIn + sExit / ORBIT_R;
  const x1 = ORBIT_CX + ORBIT_R * Math.cos(thetaOut);
  const y1 = ORBIT_CY + ORBIT_R * Math.sin(thetaOut);
  const tx = -Math.sin(thetaOut);
  const ty = Math.cos(thetaOut);
  const nx = Math.cos(thetaOut);
  const ny = Math.sin(thetaOut);
  const gentleArch = 10 * Math.pow(d / 480, 2);

  return {
    x: x1 + d * tx + nx * gentleArch,
    y: y1 + d * ty + ny * gentleArch,
    straightFactor: Math.min(1, d / 40),
  };
}

/**
 * Builds a sleek, monotonically tapering comet tail ribbon (no bulge behind the head).
 */
function buildTaperedRibbonPath(
  pts: SpinePoint[],
  headHalfWidth: number,
  tipPower: number
): string {
  const n = pts.length;
  if (n < 2) return '';

  const leftX: number[] = new Array(n);
  const leftY: number[] = new Array(n);
  const rightX: number[] = new Array(n);
  const rightY: number[] = new Array(n);

  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    // Strictly monotonic sleek taper from headHalfWidth at the star core down to 0 at the tip
    const profile = headHalfWidth * Math.pow(1 - u, tipPower);

    leftX[i] = pts[i].x + pts[i].nx * profile;
    leftY[i] = pts[i].y + pts[i].ny * profile;
    rightX[i] = pts[i].x - pts[i].nx * profile;
    rightY[i] = pts[i].y - pts[i].ny * profile;
  }

  let d = `M ${leftX[0].toFixed(1)} ${leftY[0].toFixed(1)}`;
  for (let i = 1; i < n - 1; i++) {
    const mx = ((leftX[i] + leftX[i + 1]) * 0.5).toFixed(1);
    const my = ((leftY[i] + leftY[i + 1]) * 0.5).toFixed(1);
    d += ` Q ${leftX[i].toFixed(1)} ${leftY[i].toFixed(1)} ${mx} ${my}`;
  }
  const tipX = pts[n - 1].x.toFixed(1);
  const tipY = pts[n - 1].y.toFixed(1);
  d += ` L ${tipX} ${tipY}`;

  for (let i = n - 2; i >= 1; i--) {
    const mx = ((rightX[i] + rightX[i - 1]) * 0.5).toFixed(1);
    const my = ((rightY[i] + rightY[i - 1]) * 0.5).toFixed(1);
    d += ` Q ${rightX[i].toFixed(1)} ${rightY[i].toFixed(1)} ${mx} ${my}`;
  }
  d += ` L ${rightX[0].toFixed(1)} ${rightY[0].toFixed(1)} Z`;
  return d;
}

const MOTES_PER_COMET = 22;
const DUST_COLORS = ['#FFFFFF', '#E6EEFF', '#CFE0FF', '#DDD6FE', '#B8CEFF'];

// Hiệu năng: sao chổi + bụi sao vẽ bằng <canvas> (trước đây ~100 thuộc tính SVG đổi mỗi khung hình
// → tính lại style + vẽ lại SVG trên luồng chính, rất giật trên điện thoại). Toán quỹ đạo giữ nguyên.
const TAIL_STOPS: Array<[number, string]> = [
  [0, 'rgba(7,10,16,0.96)'],
  [0.16, 'rgba(14,19,31,0.86)'],
  [0.45, 'rgba(26,34,54,0.52)'],
  [0.76, 'rgba(40,51,78,0.18)'],
  [1, 'rgba(52,66,96,0)'],
];
const AURA_STOPS: Array<[number, string]> = [
  [0, 'rgba(235,242,255,0.58)'],
  [0.38, 'rgba(196,212,255,0.28)'],
  [0.78, 'rgba(155,143,230,0.08)'],
  [1, 'rgba(155,143,230,0)'],
];
const STAR_PATHS = [
  new Path2D('M 0 -7.5 L 1.9 -1.9 L 7.5 0 L 1.9 1.9 L 0 7.5 L -1.9 1.9 L -7.5 0 L -1.9 -1.9 Z'),
  new Path2D('M 0 -6.2 L 1.6 -1.6 L 6.2 0 L 1.6 1.6 L 0 6.2 L -1.6 1.6 L -6.2 0 L -1.6 -1.6 Z'),
];
const DIAMOND_PATH = new Path2D('M 0 -3.2 L 0.8 -0.8 L 3.2 0 L 0.8 0.8 L 0 3.2 L -0.8 0.8 L -3.2 0 L -0.8 -0.8 Z');

function hexToRgb(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

/** Hạt bụi có quầng: vẽ sẵn 1 lần cho mỗi màu, mỗi khung hình chỉ drawImage. */
function makeMoteSprite(color: string): HTMLCanvasElement {
  const size = 32;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const rgb = hexToRgb(color);
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, `rgba(${rgb},1)`);
  grad.addColorStop(0.4, `rgba(${rgb},0.7)`);
  grad.addColorStop(0.65, `rgba(${rgb},0.2)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function radialHalo(ctx: CanvasRenderingContext2D, r: number, rgb: string, stops: Array<[number, number]>) {
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  for (const [o, a] of stops) grad.addColorStop(o, `rgba(${rgb},${a})`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
}

const FlowingWindCometsSvg: React.FC<{ isExiting: boolean; runKey: number }> = ({
  isExiting,
  runKey,
}) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isExitingRef = useRef<boolean>(isExiting);
  isExitingRef.current = isExiting;

  useEffect(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!box || !canvas || !ctx) return;

    // Canvas phủ cả màn hình (sao chổi bay vào từ mép màn hình), toạ độ vẽ = viewBox 320×320 của vòng phép
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let scale = 1;
    let blurPx = 3;
    const layout = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const rect = box.getBoundingClientRect();
      canvas.style.left = `${-rect.left}px`;
      canvas.style.top = `${-rect.top}px`;
      canvas.style.width = `${vw}px`;
      canvas.style.height = `${vh}px`;
      canvas.width = Math.round(vw * dpr);
      canvas.height = Math.round(vh * dpr);
      scale = Math.min(rect.width, rect.height) / 320;
      const ox = rect.left + (rect.width - 320 * scale) / 2;
      const oy = rect.top + (rect.height - 320 * scale) / 2;
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
      blurPx = 3.6 * scale * dpr;
    };
    layout();
    window.addEventListener('resize', layout);

    const sprites = DUST_COLORS.map(makeMoteSprite);
    const spriteIdx = (color: string) => Math.max(0, DUST_COLORS.indexOf(color));
    const canFilter = 'filter' in ctx;

    let rafId = 0;
    const startPerf = performance.now();
    let prevT = 0;
    let exitTriggerT: number | null = null;
    let sExitLocked = DEFAULT_EXIT_ARC;
    const NUM_PTS = 38;
    const T_ENTRY = 0.8;
    const V_ORB = 132;

    const dustPools: StardustMote[][] = [0, 1].map((cIdx) =>
      Array.from({ length: MOTES_PER_COMET }, (_, mIdx) => ({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        bornT: -10,
        lifeDur: 1.15 + (mIdx % 5) * 0.16,
        baseRadius: mIdx % 4 === 0 ? 1.85 : mIdx % 2 === 0 ? 1.35 : 0.95,
        twinkleFreq: 6.5 + (mIdx % 6) * 1.4,
        twinklePhase: mIdx * 1.13 + cIdx * 2.4,
        isDiamond: mIdx % 4 === 0,
        color: DUST_COLORS[(mIdx + cIdx) % DUST_COLORS.length],
      }))
    );
    const lastSpawnT = [0, 0];
    const nextSpawnIdx = [0, 0];

    const evalHeadArcLength = (t: number): number => {
      if (t < T_ENTRY) {
        const tau = T_ENTRY - t;
        // Covers 520px from the vertical screen edge in 0.80s, joining orbit smoothly at V_ORB = 132 px/s
        return -V_ORB * tau - 648 * tau * tau;
      }
      const sLinear = V_ORB * (t - T_ENTRY);
      if (sLinear <= sExitLocked) {
        return sLinear;
      }
      // Once past sExitLocked, accelerate smoothly along the straight exit tangent so the comet
      // and its entire tail clear the vertical screen edges right as the rings finish dissolving (~1.28s)
      const overT = (sLinear - sExitLocked) / V_ORB;
      return sExitLocked + V_ORB * overT + 310 * overT * overT;
    };

    const tick = (now: number) => {
      const t = (now - startPerf) / 1000;
      const dt = Math.min(0.05, Math.max(0.001, t - prevT));
      prevT = t;

      if (isExitingRef.current && exitTriggerT === null) {
        exitTriggerT = t;
        const currentS = Math.max(0, V_ORB * (t - T_ENTRY));
        const revCircumference = 2 * Math.PI * ORBIT_R;
        const baseExitArc = DEFAULT_EXIT_ARC; // 196 deg arc = 301.03px
        let k = Math.ceil((currentS - baseExitArc) / revCircumference);
        if (k < 0) k = 0;
        sExitLocked = baseExitArc + k * revCircumference;
      }

      const sHead = evalHeadArcLength(t);

      // Long, graceful tail: 215px (~140 deg of the circle!) in orbit, 240px during straight flight
      const isStraightFlight = sHead < 0 || sHead > sExitLocked;
      const tailLen = isStraightFlight ? 240 : 215;

      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.restore();

      for (let idx = 0; idx < 2; idx++) {
        // 1. Sample 38 points backwards along the unified track (s_k = sHead - u * tailLen)
        const rawPts: Array<{ x: number; y: number; straightFactor: number }> = new Array(NUM_PTS);
        for (let k = 0; k < NUM_PTS; k++) {
          const u = k / (NUM_PTS - 1);
          const sSample = sHead - u * tailLen;
          rawPts[k] = evalTrackPoint(idx, sSample, sExitLocked);
        }

        // 2. Compute normals & apply ONLY a very gentle, single-arch breeze drift during straight flight
        //    (0px on the circular orbit so the orbital tail is a clean, pure circular arc!)
        const spinePts: SpinePoint[] = new Array(NUM_PTS);

        for (let k = 0; k < NUM_PTS; k++) {
          const u = k / (NUM_PTS - 1);
          const pPrev = rawPts[Math.max(0, k - 1)];
          const pNext = rawPts[Math.min(NUM_PTS - 1, k + 1)];
          const dx = pPrev.x - pNext.x;
          const dy = pPrev.y - pNext.y;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len;
          const ny = dx / len;

          // Gentle long-wavelength breeze ONLY when flying straight (max ~2.2px, single soft curve)
          const breezeAmp = 2.2 * rawPts[k].straightFactor;
          const gentleWave =
            breezeAmp * Math.sin(u * Math.PI) * Math.sin(2.8 * t - u * 1.8 + idx * Math.PI);

          spinePts[k] = {
            x: rawPts[k].x + nx * gentleWave,
            y: rawPts[k].y + ny * gentleWave,
            nx,
            ny,
          };
        }

        // 3. Recompute clean normals along the spine
        for (let k = 0; k < NUM_PTS; k++) {
          const pPrev = spinePts[Math.max(0, k - 1)];
          const pNext = spinePts[Math.min(NUM_PTS - 1, k + 1)];
          const dx = pPrev.x - pNext.x;
          const dy = pPrev.y - pNext.y;
          const len = Math.hypot(dx, dy) || 1;
          spinePts[k].nx = -dy / len;
          spinePts[k].ny = dx / len;
        }

        // 4. Đuôi + quầng (cùng hình dải thon như bản SVG)
        const headWidth = idx === 0 ? 2.1 : 1.75;
        const auraWidth = idx === 0 ? 4.8 : 4.0;
        const headPt = spinePts[0];
        const midTailPt = spinePts[Math.floor(NUM_PTS * 0.65)];
        const tipPt = spinePts[NUM_PTS - 1];
        const gradEndX = midTailPt.x * 0.42 + tipPt.x * 0.58;
        const gradEndY = midTailPt.y * 0.42 + tipPt.y * 0.58;
        const mkGrad = (stops: Array<[number, string]>) => {
          const g = ctx.createLinearGradient(headPt.x, headPt.y, gradEndX, gradEndY);
          for (const [o, c] of stops) g.addColorStop(o, c);
          return g;
        };

        // 7. Mờ dần khi vào / khi bay ra khỏi màn hình
        let cometOpacity = 1;
        if (t < 0.16) cometOpacity = Math.max(0, t / 0.16);
        if (sHead > sExitLocked) {
          const exitDist = sHead - sExitLocked;
          if (exitDist > 360) cometOpacity = Math.max(0, 1 - (exitDist - 360) / 290);
        }
        const breatheOpacity = 0.88 + 0.12 * Math.sin(t * 2.2 + idx * 1.6);

        // 8. Bụi sao (vẽ trước, nằm dưới sao chổi)
        {
          const pool = dustPools[idx];
          if (t - lastSpawnT[idx] > 0.048 && cometOpacity > 0.15) {
            lastSpawnT[idx] = t;
            const mIdx = nextSpawnIdx[idx];
            nextSpawnIdx[idx] = (mIdx + 1) % MOTES_PER_COMET;
            const mote = pool[mIdx];

            // Spawn along the front 45% of the comet tail so stardust sheds along the wake
            const spawnNodeIdx = (mIdx * 3) % Math.floor(NUM_PTS * 0.45);
            const sp = spinePts[spawnNodeIdx];
            const rand1 = Math.sin(t * 17.3 + mIdx * 4.7 + idx * 9.1);
            const rand2 = Math.cos(t * 23.1 + mIdx * 7.3 + idx * 5.4);

            // Initial lateral offset + slow outward dispersion velocity (8 to 20 px/s)
            const lateralSpread = rand1 * 3.2;
            const lateralVel = rand1 * 15.5 + (mIdx % 2 === 0 ? 4.5 : -4.5) * Math.sign(rand2 || 1);
            // Slight backward/tangential drift
            const tx = -sp.ny;
            const ty = sp.nx;
            const backwardVel = -6 - Math.abs(rand2) * 10;

            mote.active = true;
            mote.x = sp.x + sp.nx * lateralSpread;
            mote.y = sp.y + sp.ny * lateralSpread;
            mote.vx = sp.nx * lateralVel + tx * backwardVel;
            mote.vy = sp.ny * lateralVel + ty * backwardVel;
            mote.bornT = t;
          }

          for (let m = 0; m < MOTES_PER_COMET; m++) {
            const mote = pool[m];
            if (!mote.active) continue;
            const age = t - mote.bornT;
            if (age >= mote.lifeDur || age < 0) {
              mote.active = false;
              continue;
            }
            const drag = Math.exp(-age * 1.15);
            mote.x += mote.vx * drag * dt;
            mote.y += mote.vy * drag * dt;
            const lifeProgress = age / mote.lifeDur;
            const envelope =
              lifeProgress < 0.18
                ? lifeProgress / 0.18
                : Math.pow(1 - (lifeProgress - 0.18) / 0.82, 1.45);
            const twinkle =
              0.38 + 0.62 * (0.5 + 0.5 * Math.sin(t * mote.twinkleFreq + mote.twinklePhase));
            const finalAlpha = Math.max(0, envelope * twinkle * cometOpacity * 0.82);
            if (finalAlpha < 0.01) continue;
            const sc = (1.15 - 0.45 * lifeProgress) * (0.85 + 0.25 * twinkle);
            ctx.globalAlpha = finalAlpha;
            if (mote.isDiamond) {
              ctx.save();
              ctx.translate(mote.x, mote.y);
              ctx.scale(sc, sc);
              ctx.fillStyle = mote.color;
              ctx.fill(DIAMOND_PATH);
              ctx.restore();
            } else {
              const r = (mote.baseRadius + 1.8) * sc;
              ctx.drawImage(sprites[spriteIdx(mote.color)], mote.x - r, mote.y - r, r * 2, r * 2);
            }
          }
        }

        ctx.globalAlpha = cometOpacity * breatheOpacity;
        if (ctx.globalAlpha > 0.005) {
          // quầng bạc mờ quanh đuôi
          ctx.fillStyle = mkGrad(AURA_STOPS);
          if (canFilter) ctx.filter = `blur(${blurPx.toFixed(1)}px)`;
          ctx.fill(new Path2D(buildTaperedRibbonPath(spinePts, auraWidth, 1.05)));
          if (canFilter) ctx.filter = 'none';
          // đuôi khói đen thon
          const body = new Path2D(buildTaperedRibbonPath(spinePts, headWidth, 1.15));
          const tailGrad = mkGrad(TAIL_STOPS);
          ctx.fillStyle = tailGrad;
          ctx.fill(body);
          ctx.strokeStyle = tailGrad;
          ctx.lineWidth = 0.6;
          ctx.lineJoin = 'round';
          ctx.stroke(body);

          // 6. Đầu sao 4 cánh + quầng
          const headAngle = Math.atan2(spinePts[0].y - spinePts[1].y, spinePts[0].x - spinePts[1].x);
          const breatheScale = 0.94 + 0.12 * Math.sin(t * 2.2 + idx * 1.6);
          ctx.save();
          ctx.translate(headPt.x, headPt.y);
          ctx.rotate(headAngle);
          ctx.scale(breatheScale, breatheScale);
          radialHalo(ctx, idx === 0 ? 12 : 10.8, '220,232,255', [[0, 0.7], [0.45, 0.38], [1, 0]]);
          radialHalo(ctx, idx === 0 ? 6 : 5, '255,255,255', [[0, 0.7], [0.4, 0.25], [1, 0]]);
          ctx.fillStyle = '#FFFFFF';
          ctx.fill(STAR_PATHS[idx]);
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', layout);
    };
  }, [runKey]);

  return (
    <div ref={boxRef} className="absolute inset-0 pointer-events-none" aria-hidden="true">
      {/* Vòng phép trong: <svg> riêng để xoay/hiện/tan trên GPU (trước đây là <g> trong SVG → vẽ lại mỗi khung hình) */}
      <div className={`absolute inset-0 ${isExiting ? 'animate-ritual-ring-inner-dissolve' : ''}`}>
        <div className="absolute inset-0 animate-ritual-orbit-tracks-appear">
          <svg viewBox="0 0 320 320" className="w-full h-full overflow-visible animate-ritual-spin-inner">
            {/* Multi-layered soft vector glow halo (0 GPU blur cost, silky 120fps) */}
            <circle
              cx="160"
              cy="160"
              r="88"
              fill="none"
              stroke="#B8CCFF"
              strokeWidth="6.5"
              opacity="0.06"
            />
            <circle
              cx="160"
              cy="160"
              r="88"
              fill="none"
              stroke="#C9D8FF"
              strokeWidth="2.4"
              opacity="0.14"
            />
            {/* Main slender sanctum ring ( matches comet orbit r=88 ) */}
            <circle
              cx="160"
              cy="160"
              r="88"
              fill="none"
              stroke="#E2ECFF"
              strokeWidth="0.68"
              opacity="0.62"
            />
            {/* Whisper-thin inner companion ring */}
            <circle
              cx="160"
              cy="160"
              r="82"
              fill="none"
              stroke="#D4CCFA"
              strokeWidth="0.4"
              opacity="0.38"
            />

            {/* 4 Cardinal Elven Crescent Filigrees & Concave 4-Point Stars (0°, 90°, 180°, 270°) */}
            {[0, 90, 180, 270].map((angle) => (
              <g key={angle} transform={`rotate(${angle} 160 160)`}>
                {/* Delicate sweeping crescent wing hugging the inner sanctum rim */}
                <path
                  d="M 144 73.5 Q 160 77.5 176 73.5"
                  fill="none"
                  stroke="#DCE8FF"
                  strokeWidth="0.5"
                  opacity="0.48"
                />
                {/* Soft aura behind cardinal star */}
                <circle cx="160" cy="72" r="3.2" fill="#BFD2FF" opacity="0.18" />
                {/* True concave 4-point fantasy star (✦) */}
                <path
                  d="M 160 66.8 C 160.2 70.6 161.1 71.8 164.2 72 C 161.1 72.2 160.2 73.4 160 77.2 C 159.8 73.4 158.9 72.2 155.8 72 C 158.9 71.8 159.8 70.6 160 66.8 Z"
                  fill="#F2F6FF"
                  opacity="0.9"
                />
              </g>
            ))}

            {/* 4 Intercardinal Pearl Dewdrops (45°, 135°, 225°, 315°) */}
            {[45, 135, 225, 315].map((angle) => (
              <g key={angle} transform={`rotate(${angle} 160 160)`}>
                <circle cx="160" cy="72" r="2.2" fill="#C8BEFA" opacity="0.16" />
                <circle cx="160" cy="72" r="1.05" fill="#EBF2FF" opacity="0.78" />
                <circle cx="160" cy="78" r="0.65" fill="#D4CCFA" opacity="0.52" />
              </g>
            ))}
          </svg>
        </div>
      </div>
      <canvas ref={canvasRef} className="absolute pointer-events-none" />
    </div>
  );
};

export const OpeningRitualOverlay: React.FC = () => {
  const { strings } = useApp();
  const [phase, setPhase] = useState<RitualPhase>('ritual');
  const [runKey, setRunKey] = useState<number>(0);
  const [isTransparentDesktop] = useState<boolean>(() => detectDesktopTransparentMode());
  const logoUrl = getFrameUrl('logoapp');
  const video = openingVideo(strings.t('', '-en'));

  // Điện thoại: phát video dựng sẵn của pháp trận (mượt hơn nhiều so với vẽ trực tiếp).
  // ?ritualCapture dùng khi dựng lại video (scripts/record-opening-video.cjs) để vẽ bản gốc.
  const [videoFailed, setVideoFailed] = useState(false);
  const isCaptureMode = useMemo(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('ritualCapture'),
    []
  );
  const useVideo = !isTransparentDesktop && !isCaptureMode && !videoFailed;
  const videoEndRef = useRef<(() => void) | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [greeting, setGreeting] = useState<NfcGreetingData | null>(() => peekNfcGreeting());
  // Giai đoạn dọn lớp GPU: ẩn bìa & từng trang chào ngay khi lật xong, chỉ kích hoạt 3 trang sau đúng nhịp
  const [coverDone, setCoverDone] = useState(false);
  const [greeting1Done, setGreeting1Done] = useState(false);
  const [greeting2Done, setGreeting2Done] = useState(false);
  const [mountExtraLeaves, setMountExtraLeaves] = useState(false);
  const [leavesActive, setLeavesActive] = useState(false);

  // Bắt sự kiện xác thực NFC trong lúc video pháp trận đang phát để dựng sẵn 2 trang chào trước khi bìa mở
  useEffect(() => {
    const syncGreeting = () => {
      if (phase === 'opening' || phase === 'done') return;
      const g = peekNfcGreeting();
      if (g) setGreeting(g);
    };
    window.addEventListener('lingervox:nfc-verified', syncGreeting);
    return () => window.removeEventListener('lingervox:nfc-verified', syncGreeting);
  }, [phase]);

  // 68 Galactic Stars in pale blue-violet-white palette matching the app's astral galaxy concept
  const stars = useMemo<StarParticle[]>(() => {
    const palette = [
      '#F4F7FF', // Pure icy starlight white-blue
      '#DCE7FF', // Pale celestial blue
      '#C7D4FF', // Soft periwinkle blue
      '#DDD6FE', // Pale astral violet-white
      '#B8C8FF', // Galactic ice blue
      '#E9E4FF', // Whisper lavender-white
    ];
    const list: StarParticle[] = [];
    for (let i = 0; i < 68; i++) {
      const seed1 = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
      const seed2 = Math.sin(i * 45.164 + 19.13) * 28461.129;
      const seed3 = Math.sin(i * 93.712 + 5.71) * 19283.441;
      const rx = (seed1 - Math.floor(seed1)) * 100;
      const ry = (seed2 - Math.floor(seed2)) * 100;
      const rSize = seed3 - Math.floor(seed3);

      list.push({
        id: i,
        x: Number(rx.toFixed(2)),
        y: Number(ry.toFixed(2)),
        size: i % 9 === 0 ? 3.1 : rSize > 0.65 ? 2.1 : 1.35,
        opacity: 0.3 + (i % 7) * 0.1,
        duration: 2.4 + (i % 5) * 0.85,
        delay: (i % 8) * 0.35,
        color: palette[i % palette.length],
        isFourPoint: i % 10 === 0,
      });
    }
    return list;
  }, []);

  // Preserve transparent html/body background when running on Desktop shell during ritual
  useEffect(() => {
    if (!isTransparentDesktop) return;
    const html = document.documentElement;
    const body = document.body;
    if (phase !== 'done') {
      html.classList.add('ritual-desktop-transparent');
      body.classList.add('ritual-desktop-transparent');
    } else {
      html.classList.remove('ritual-desktop-transparent');
      body.classList.remove('ritual-desktop-transparent');
    }
    return () => {
      html.classList.remove('ritual-desktop-transparent');
      body.classList.remove('ritual-desktop-transparent');
    };
  }, [isTransparentDesktop, phase]);

  // Listen for manual replay trigger
  useEffect(() => {
    const handleReplay = () => {
      setPhase('ritual');
      setCoverDone(false);
      setGreeting1Done(false);
      setGreeting2Done(false);
      setMountExtraLeaves(false);
      setLeavesActive(false);
      setGreeting(peekNfcGreeting());
      setRunKey((k) => k + 1);
    };
    window.addEventListener('lingervox:replay-opening-ritual', handleReplay);
    return () => window.removeEventListener('lingervox:replay-opening-ritual', handleReplay);
  }, []);

  // Step 1: Preload textures + wait for data readiness + minimum ritual time, then enter 'converging'
  useEffect(() => {
    let cancelled = false;

    const minRitualTimer = new Promise<void>((resolve) => {
      if (useVideo) {
        // Video gồm cả pháp trận + bìa da hiện ra (4.48s); hết video thì mở sách. Phòng video kẹt: tối đa 9s.
        videoEndRef.current = resolve;
        setTimeout(resolve, 9000);
        return;
      }
      // 0.80s entry + 2.28s orbit = 3.08s: transitions to 'converging' at the exact moment
      // the comets reach their tangent exit points!
      setTimeout(resolve, 3080);
    });

    const fontsReady =
      typeof document !== 'undefined' && (document as any).fonts?.ready
        ? (document as any).fonts.ready.catch(() => {})
        : Promise.resolve();

    const preloadImg = (src?: string | null) =>
      new Promise<void>((resolve) => {
        if (!src) {
          resolve();
          return;
        }
        const img = new Image();
        img.onload = () => resolve();
        img.onerror = () => resolve();
        img.src = src;
        setTimeout(resolve, 1200);
      });

    // API ghi dữ liệu chỉ có khi `npm run dev`; bản build/APK kiểm tra file tĩnh
    const worldDataReady = fetch(
      import.meta.env.DEV ? '/api/world-canonical' : '/world-updates/world-canonical.json',
      { method: 'HEAD' }
    )
      .then(() => {})
      .catch(() => {});

    Promise.all([
      minRitualTimer,
      fontsReady,
      preloadImg(logoUrl),
      preloadImg(BLACK_LEATHER_REF_URL),
      preloadImg(GOLD_LEAF_FOIL_URL),
      worldDataReady,
    ]).then(() => {
      if (cancelled) return;
      const nextGreeting = peekNfcGreeting();
      setGreeting(nextGreeting);
      if (nextGreeting) markNfcGreetingShown();
      setPhase(useVideo ? 'opening' : 'converging');
    });

    return () => {
      cancelled = true;
      videoEndRef.current = null;
    };
  }, [runKey, logoUrl, useVideo]);

  // Step 2: During 'converging' (1400ms), the rotating rings & starfield dissolve (1.20s–1.35s)
  // in exact sync with the two comets flying off-screen (~1.28s) as the leather book cover solidifies.
  useEffect(() => {
    if (phase !== 'converging') return;
    const openTimer = setTimeout(() => setPhase('opening'), 1400);
    return () => clearTimeout(openTimer);
  }, [phase]);

  // Step 3: Điều phối vòng đời các lớp trang khi mở sách để GPU di động chỉ xử lý 1–2 lớp cùng lúc
  useEffect(() => {
    if (phase !== 'opening') return;
    const timers: number[] = [];

    if (!greeting) {
      setMountExtraLeaves(true);
      setLeavesActive(true);
      window.dispatchEvent(new CustomEvent('lingervox:book-opening-start'));
      timers.push(window.setTimeout(() => setCoverDone(true), 950));
      timers.push(window.setTimeout(() => setPhase('done'), 1760));
    } else {
      // Ẩn bìa ngay sau khi lật xong (880ms) → giải phóng lớp toàn màn hình
      timers.push(window.setTimeout(() => setCoverDone(true), 960));
      // Trang chào 1 lật từ 3150ms (1.35s → xong 4500ms): gỡ bỏ & dựng sẵn Leaf 2–3 dưới Leaf 1
      timers.push(
        window.setTimeout(() => {
          setGreeting1Done(true);
          setMountExtraLeaves(true);
        }, GREETING_PAGE1_FLIP_MS + 1430)
      );
      // Trang chào 2 lật từ 7150ms (1.35s): tại 7450ms nối mượt sang 3 trang cũ + hiện trang chủ
      timers.push(
        window.setTimeout(() => {
          setLeavesActive(true);
          window.dispatchEvent(new CustomEvent('lingervox:book-opening-start'));
        }, GREETING_DELAY_MS)
      );
      timers.push(window.setTimeout(() => setGreeting2Done(true), GREETING_PAGE2_FLIP_MS + 1430));
      timers.push(window.setTimeout(() => setPhase('done'), GREETING_DELAY_MS + 1760));
    }

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [phase, greeting]);

  const handleSkipToBookOpen = useCallback(() => {
    if (phase !== 'ritual') return;
    if (useVideo) videoEndRef.current?.();
    else setPhase('converging');
  }, [phase, useVideo]);

  if (phase === 'done') return null;

  const isDissolvingOrOpening = phase === 'converging' || phase === 'opening';

  return (
    <div
      onClick={handleSkipToBookOpen}
      role="presentation"
      className="fixed inset-0 z-[10000] overflow-hidden select-none cursor-pointer"
      style={{
        pointerEvents: phase === 'ritual' ? 'auto' : 'none',
        perspective: '2200px',
      }}
    >
      {/* Shared SVG Filters & Patterns for:
          1. Blind-debossed floral/baroque black calfskin leather (creased, worn, matte charcoal-black like Reference 1)
          2. Scratched, crinkled gold-leaf hot-foil stamping (vermicular wrinkles + fine diagonal wear scratches like Reference 2) */}
      <svg className="absolute w-0 h-0 pointer-events-none" aria-hidden="true">
        <defs>
          {/* Filter 1: Creased & Worn Black Calfskin Leather with Raking Top-Right Slate Sheen */}
          <filter id="creasedBlackLeatherFilter" x="0%" y="0%" width="100%" height="100%">
            {/* Large soft leather hide creases & undulations */}
            <feTurbulence
              type="turbulence"
              baseFrequency="0.018 0.024"
              numOctaves="3"
              seed="8"
              stitchTiles="stitch"
              result="macroCreases"
            />
            {/* Fine skin pores & micro-scratches */}
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.42"
              numOctaves="4"
              seed="21"
              stitchTiles="stitch"
              result="microPores"
            />
            <feBlend in="macroCreases" in2="microPores" mode="multiply" result="combinedHide" />
            <feDiffuseLighting
              in="combinedHide"
              lightingColor="#6e7a8a"
              surfaceScale="2.6"
              diffuseConstant="0.88"
              result="leatherRelief"
            >
              <feDistantLight azimuth="55" elevation="28" />
            </feDiffuseLighting>
            <feColorMatrix
              in="leatherRelief"
              type="matrix"
              values="
                0.24 0    0    0 0.03
                0    0.26 0    0 0.035
                0    0    0.30 0 0.045
                0    0    0    0.65 0"
            />
          </filter>

          {/* Filter 2: Deeply Aged, Subdued Tarnished Bronze-Gold Filter for the Cover Border */}
          <filter id="scratchedCrinkledGoldLeaf" x="-15%" y="-15%" width="130%" height="130%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.85 0.12"
              numOctaves="3"
              seed="19"
              result="scratchNoise"
            />
            <feTurbulence
              type="turbulence"
              baseFrequency="0.16"
              numOctaves="3"
              seed="7"
              result="crinkleNoise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="crinkleNoise"
              scale="1.4"
              xChannelSelector="R"
              yChannelSelector="G"
              result="crinkledShape"
            />
            {/* Deeply muted, dark antique bronze-gold */}
            <feColorMatrix
              in="scratchNoise"
              type="matrix"
              values="
                0 0 0 0 0.44
                0 0 0 0 0.36
                0 0 0 0 0.21
                0.35 0.35 0.35 0 0.38"
              result="scratchMask"
            />
            <feComposite
              in="crinkledShape"
              in2="scratchMask"
              operator="in"
              result="scratchedGold"
            />
            <feDropShadow
              in="scratchedGold"
              dx="-1.1"
              dy="-1.2"
              stdDeviation="0.8"
              floodColor="#040507"
              floodOpacity="0.92"
              result="debossShadow"
            />
            <feDropShadow
              in="debossShadow"
              dx="0.8"
              dy="1"
              stdDeviation="0.5"
              floodColor="#6E5B38"
              floodOpacity="0.22"
              result="finalFoil"
            />
          </filter>

          {/* Filter 3: True 3D Blind-Debossed Leather Carving for the Logo
              Combines 3 physical layers so the logo is NEVER flat grey:
              - Layer A: High-contrast S-curve dark leather tonal volume (#040508 -> #161B22 -> #384252) preserving internal shading
              - Layer B: 3D beveled slope & specular ridge catchlights on every internal stroke/detail
              - Layer C: Deep 3px true inner cast shadow from the top-left leather rim + outer incised trench & bottom-right raised lip */}
          <filter
            id="blindEmbossedLeatherLogo"
            x="-28%"
            y="-28%"
            width="156%"
            height="156%"
            colorInterpolationFilters="sRGB"
          >
            {/* === LAYER A: High-Contrast Dark Charcoal-Leather Internal Volume === */}
            {/* Convert SourceGraphic to grayscale luminance while keeping full SourceAlpha */}
            <feColorMatrix
              in="SourceGraphic"
              type="matrix"
              values="
                0.30 0.59 0.11 0 0
                0.30 0.59 0.11 0 0
                0.30 0.59 0.11 0 0
                0    0    0    1 0"
              result="grayLogo"
            />
            {/* Apply S-curve gamma (exponent 1.55) so darks sink into deep charred black (#040507)
                and only true highlights reach slate leather (#323B49) — eliminates flat mid-grey! */}
            <feComponentTransfer in="grayLogo" result="tonedLeatherBody">
              <feFuncR type="gamma" amplitude="0.24" exponent="1.55" offset="0.02" />
              <feFuncG type="gamma" amplitude="0.28" exponent="1.55" offset="0.025" />
              <feFuncB type="gamma" amplitude="0.34" exponent="1.55" offset="0.032" />
            </feComponentTransfer>

            {/* === LAYER B: 3D Concave Bevel Relief on Every Internal Detail === */}
            {/* Extract luminance * alpha as a 3D heightmap for internal strokes */}
            <feColorMatrix
              in="SourceGraphic"
              type="matrix"
              values="
                0    0    0    0 0
                0    0    0    0 0
                0    0    0    0 0
                0.33 0.50 0.17 0 0"
              result="internalLumaAlpha"
            />
            <feComposite
              in="internalLumaAlpha"
              in2="SourceAlpha"
              operator="arithmetic"
              k1="0"
              k2="0.75"
              k3="0.25"
              k4="0"
              result="combinedHeightMap"
            />
            <feGaussianBlur
              in="combinedHeightMap"
              stdDeviation="0.9"
              result="smoothHeightMap"
            />

            {/* Directional 3D Bevel Shading (dark top-left inner walls, lit bottom-right slopes) */}
            <feDiffuseLighting
              in="smoothHeightMap"
              surfaceScale="-5.2"
              diffuseConstant="0.95"
              lightingColor="#2C3544"
              result="bevelDiffuse"
            >
              <feDistantLight azimuth="225" elevation="28" />
            </feDiffuseLighting>

            {/* Crisp Specular Rim Catchlight on steep bottom-right leather ridges */}
            <feSpecularLighting
              in="smoothHeightMap"
              surfaceScale="-5.5"
              specularConstant="0.95"
              specularExponent="18"
              lightingColor="#687890"
              result="bevelSpecular"
            >
              <feDistantLight azimuth="225" elevation="26" />
            </feSpecularLighting>

            {/* Combine Layer A (dark leather tonal depth) with Layer B (3D bevel diffuse + specular)
                k1=0.65 multiplies tonedLeatherBody * bevelDiffuse for deep shadow modulation,
                k2=0.55 preserves dark tonal body, k3=0.35 adds bevel relief */}
            <feComposite
              in="tonedLeatherBody"
              in2="bevelDiffuse"
              operator="arithmetic"
              k1="0.75"
              k2="0.58"
              k3="0.28"
              k4="0"
              result="shadedLeatherBody"
            />
            <feComposite
              in="shadedLeatherBody"
              in2="bevelSpecular"
              operator="arithmetic"
              k1="0"
              k2="1"
              k3="0.95"
              k4="0"
              result="beveledLeatherWithCatchlight"
            />
            {/* Mask strictly to the Logo's alpha channel */}
            <feComposite
              in="beveledLeatherWithCatchlight"
              in2="SourceAlpha"
              operator="in"
              result="maskedCarvedLogo"
            />

            {/* === LAYER C: True Deep Inner Cast Shadow (Top-Left Rim -> Carved Cavity) === */}
            {/* Invert SourceAlpha so only the surrounding leather rim is opaque (1), interior is (0) */}
            <feComponentTransfer in="SourceAlpha" result="invertedSilhouette">
              <feFuncA type="table" tableValues="1 0" />
            </feComponentTransfer>
            <feOffset
              in="invertedSilhouette"
              dx="2.6"
              dy="3.0"
              result="innerRimOffset"
            />
            <feGaussianBlur
              in="innerRimOffset"
              stdDeviation="1.65"
              result="innerRimBlur"
            />
            <feFlood
              floodColor="#010203"
              floodOpacity="0.94"
              result="abyssalBlack"
            />
            <feComposite
              in="abyssalBlack"
              in2="innerRimBlur"
              operator="in"
              result="innerRimShadowRaw"
            />
            <feComposite
              in="innerRimShadowRaw"
              in2="SourceAlpha"
              operator="in"
              result="trueInnerShadow"
            />

            {/* Also cast an internal stroke shadow from dark crevices inside the logo */}
            <feComponentTransfer in="combinedHeightMap" result="invertedInternalStrokes">
              <feFuncA type="table" tableValues="1 0" />
            </feComponentTransfer>
            <feOffset
              in="invertedInternalStrokes"
              dx="1.5"
              dy="1.7"
              result="internalStrokeOffset"
            />
            <feGaussianBlur
              in="internalStrokeOffset"
              stdDeviation="0.9"
              result="internalStrokeBlur"
            />
            <feComposite
              in="abyssalBlack"
              in2="internalStrokeBlur"
              operator="in"
              result="internalStrokeShadowRaw"
            />
            <feComposite
              in="internalStrokeShadowRaw"
              in2="SourceAlpha"
              operator="in"
              result="internalCreviceShadow"
            />

            {/* Merge the 3D carved body + internal crevice shadow + deep outer rim inner shadow */}
            <feMerge result="deepCarvedLogo">
              <feMergeNode in="maskedCarvedLogo" />
              <feMergeNode in="internalCreviceShadow" />
              <feMergeNode in="trueInnerShadow" />
            </feMerge>

            {/* === OUTER STAMPED TRENCH & RAISED LEATHER LIP === */}
            {/* 1. Sharp top-left incised trench wall shadow */}
            <feDropShadow
              in="deepCarvedLogo"
              dx="-1.6"
              dy="-1.8"
              stdDeviation="0.85"
              floodColor="#010203"
              floodOpacity="0.98"
              result="outerTopLeftTrench"
            />

            {/* 2. Crisp bottom-right raised leather lip highlight (catching raking slate light) */}
            <feDropShadow
              in="outerTopLeftTrench"
              dx="1.5"
              dy="1.7"
              stdDeviation="0.65"
              floodColor="#546379"
              floodOpacity="0.82"
              result="outerBottomRightLip"
            />

            {/* 3. Soft depressed-leather cushion shadow around the stamped emblem */}
            <feDropShadow
              in="outerBottomRightLip"
              dx="0"
              dy="1.8"
              stdDeviation="2.8"
              floodColor="#020305"
              floodOpacity="0.82"
              result="finalDebossedLogo"
            />
          </filter>

          {/* Pattern: Blind-Tooled / Debossed Baroque Floral & Scroll Arabesque on Black Leather (as in Reference 1) */}
          <pattern
            id="blindTooledLeatherPattern"
            width="220"
            height="220"
            patternUnits="userSpaceOnUse"
          >
            {/* Dark indented trench (blind tooling shadow) */}
            <g
              fill="none"
              stroke="#050608"
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity="0.72"
            >
              <path d="M 20 110 C 20 55, 75 25, 110 55 C 145 25, 200 55, 200 110 C 200 165, 145 195, 110 165 C 75 195, 20 165, 20 110 Z" />
              <path d="M 55 110 C 55 78, 88 68, 110 92 C 132 68, 165 78, 165 110 C 165 142, 132 152, 110 128 C 88 152, 55 142, 55 110 Z" />
              <path d="M 0 0 C 35 15, 45 45, 25 65 C 10 80, -10 65, 5 45 C 18 28, 48 32, 65 55" />
              <path d="M 220 0 C 185 15, 175 45, 195 65 C 210 80, 230 65, 215 45 C 202 28, 172 32, 155 55" />
              <path d="M 0 220 C 35 205, 45 175, 25 155 C 10 140, -10 155, 5 175 C 18 192, 48 188, 65 165" />
              <path d="M 220 220 C 185 205, 175 175, 195 155 C 210 140, 230 155, 215 175 C 202 192, 172 188, 155 165" />
              <circle cx="110" cy="110" r="14" />
              <circle cx="110" cy="24" r="8" />
              <circle cx="110" cy="196" r="8" />
            </g>
            {/* Raised leather lip highlight offset by (1px, 1px) */}
            <g
              fill="none"
              stroke="#343B46"
              strokeWidth="1.2"
              strokeLinecap="round"
              transform="translate(1.1, 1.1)"
              opacity="0.48"
            >
              <path d="M 20 110 C 20 55, 75 25, 110 55 C 145 25, 200 55, 200 110 C 200 165, 145 195, 110 165 C 75 195, 20 165, 20 110 Z" />
              <path d="M 55 110 C 55 78, 88 68, 110 92 C 132 68, 165 78, 165 110 C 165 142, 132 152, 110 128 C 88 152, 55 142, 55 110 Z" />
              <path d="M 0 0 C 35 15, 45 45, 25 65 C 10 80, -10 65, 5 45 C 18 28, 48 32, 65 55" />
              <path d="M 220 0 C 185 15, 175 45, 195 65 C 210 80, 230 65, 215 45 C 202 28, 172 32, 155 55" />
              <circle cx="110" cy="110" r="14" />
            </g>
            {/* Very faint flecks of deeply aged tarnished bronze in the floral crevices */}
            <g
              fill="none"
              stroke="#5E4D30"
              strokeWidth="1"
              strokeDasharray="5 45 10 75"
              opacity="0.11"
            >
              <path d="M 20 110 C 20 55, 75 25, 110 55 C 145 25, 200 55, 200 110 C 200 165, 145 195, 110 165 C 75 195, 20 165, 20 110 Z" />
              <path d="M 55 110 C 55 78, 88 68, 110 92 C 132 68, 165 78, 165 110" />
            </g>
          </pattern>
        </defs>
      </svg>

      <div
        className="relative w-screen h-screen"
        style={{ transformStyle: 'preserve-3d' }}
      >
        {/* =================================================================================
            UNDERLYING PARCHMENT LEAVES (Mounted during 'converging' & 'opening' beneath the Cover)
           ================================================================================= */}
        {(isDissolvingOrOpening || useVideo) && (
          <>
            {/* LEAF 3 & LEAF 2: khi có trang chào chỉ dựng sau khi trang chào 1 lật xong để không chiếm bộ nhớ GPU sớm */}
            {(!greeting || mountExtraLeaves) && (
              <>
                {/* LEAF 3 (Page 3 — Directly covers Page 4 [the real Living Page] until 38% of leaves turn, then curls open) */}
                <div
                  className={`
                    absolute left-0 -top-[14vh] w-[104vw] h-[128vh] z-10
                    border-r-2 border-[#C4AC82]/80
                    bg-gradient-to-r from-[#DDD0B8] via-[#F4EFE6] to-[#E9DEC9]
                    dark:from-[#141413] dark:via-[#1B1B19] dark:to-[#171715]
                    px-6 sm:px-14 py-[18vh] flex flex-col justify-between
                    ${leavesActive ? 'animate-grimoire-leaf-flip-3' : ''}
                  `}
                  style={{ transformOrigin: 'left center', backfaceVisibility: 'hidden', contain: 'layout style paint' }}
                >
                  <div className="grimoire-page-spine-shadow" />
                  <div className="grimoire-page-curl-highlight" />
                  <CurvedPageLeadingRoll />

                  <div className="max-w-2xl mx-auto w-full my-auto space-y-5 opacity-40">
                    <div className="text-center font-codex italic text-sm tracking-[0.3em] text-[#8A7255]">
                      ✦ LIBER III ✦
                    </div>
                    <div className="h-px w-3/4 bg-gradient-to-r from-transparent via-[#8A7255]/50 to-transparent mx-auto" />
                    <div className="space-y-3 pt-4">
                      <div className="h-2.5 w-11/12 rounded-full bg-[#8A7255]/25 mx-auto" />
                      <div className="h-2.5 w-4/5 rounded-full bg-[#8A7255]/20 mx-auto" />
                      <div className="h-2.5 w-10/12 rounded-full bg-[#8A7255]/22 mx-auto" />
                    </div>
                  </div>
                  <div className="text-center font-codex italic text-xs tracking-[0.25em] text-[#8A7255]/45">
                    • ◇ •
                  </div>
                </div>

                {/* LEAF 2 (Page 2 — Deeply arched flexible parchment leaf) */}
                <div
                  className={`
                    absolute left-0 -top-[14vh] w-[104vw] h-[128vh] z-20
                    border-r-2 border-[#BEA478]/85
                    bg-gradient-to-r from-[#D8C8AE] via-[#EFE7D8] to-[#E4D6BE]
                    dark:from-[#131311] dark:via-[#191917] dark:to-[#151513]
                    px-6 sm:px-14 py-[18vh] flex flex-col justify-between
                    ${leavesActive ? 'animate-grimoire-leaf-flip-2' : ''}
                  `}
                  style={{ transformOrigin: 'left center', backfaceVisibility: 'hidden', contain: 'layout style paint' }}
                >
                  <div className="grimoire-page-spine-shadow" />
                  <div className="grimoire-page-curl-highlight" />
                  <CurvedPageLeadingRoll />

                  <div className="max-w-xl mx-auto w-full my-auto space-y-5 opacity-45">
                    <div className="w-24 h-24 rounded-full border border-[#8A7255]/35 mx-auto flex items-center justify-center">
                      <span className="font-codex text-xl text-[#8A7255]/50">◇</span>
                    </div>
                    <div className="h-px w-2/3 bg-gradient-to-r from-transparent via-[#8A7255]/45 to-transparent mx-auto" />
                    <div className="space-y-2.5 pt-2">
                      <div className="h-2 w-full rounded-full bg-[#8A7255]/25" />
                      <div className="h-2 w-5/6 rounded-full bg-[#8A7255]/20 mx-auto" />
                      <div className="h-2 w-4/6 rounded-full bg-[#8A7255]/25 mx-auto" />
                    </div>
                  </div>
                  <div className="text-center font-codex italic text-xs tracking-[0.25em] text-[#8A7255]/50">
                    • ◇ •
                  </div>
                </div>
              </>
            )}

            {/* LEAF 1 (Page 1 / Flyleaf — luôn làm nền tĩnh dưới trang chào 2, chỉ kích hoạt lật khi leavesActive) */}
            <div
              className={`
                absolute left-0 -top-[14vh] w-[104vw] h-[128vh] z-30
                border-r-2 border-[#B29568]/90
                bg-gradient-to-r from-[#D2C0A3] via-[#E8DEC9] to-[#DDD0B6]
                dark:from-[#121110] dark:via-[#171614] dark:to-[#141312]
                px-6 sm:px-14 py-[18vh] flex items-center justify-center
                ${leavesActive ? 'animate-grimoire-leaf-flip-1' : ''}
              `}
              style={{ transformOrigin: 'left center', backfaceVisibility: 'hidden', contain: 'layout style paint' }}
            >
              <div className="grimoire-page-spine-shadow" />
              <div className="grimoire-page-curl-highlight" />
              <CurvedPageLeadingRoll />

              <div className="w-48 h-48 rounded-full border border-[#8A7255]/30 flex flex-col items-center justify-center gap-2">
                <span className="font-codex text-2xl text-[#8A7255]/45">✦</span>
                <span className="font-codex italic text-xs tracking-[0.28em] text-[#8A7255]/55">
                  EX LIBRIS
                </span>
              </div>
            </div>

            {/* 2 TRANG CHÀO DANH VỊ (mở app bằng thẻ NFC, 1 lần/ngày):
                Chỉ dùng họa tiết hình thoi nhỏ & đường kẻ mảnh cổ điển, viết mực từng chữ mượt trên GPU */}
            {greeting && (() => {
              const isWriting = phase === 'opening';
              const nameWriteDuration = Math.min(640, Math.max(220, greeting.name.length * 52));
              const returnSubStart = 3700 + nameWriteDuration + 260;
              const firstNameStart = 4800;
              // Giãn thêm nhịp nghỉ sau khi tên hiện trọn vẹn rồi mới viết "Chào mừng ghé thăm."
              const firstWelcomeStart = firstNameStart + nameWriteDuration + 680;
              const bottomRuleDelay = greeting.returning ? returnSubStart + 360 : firstWelcomeStart + 180;
              return (
              <React.Fragment key={`nfc-greeting-${runKey}`}>
                {!greeting2Done && (
                  <div
                    className={`
                      absolute left-0 -top-[14vh] w-[104vw] h-[128vh] z-[32]
                      border-r-2 border-[#B09366]/90
                      bg-gradient-to-r from-[#CFC0A2] via-[#E7DDC8] to-[#DBCEB4]
                      dark:from-[#121110] dark:via-[#171614] dark:to-[#141312]
                      px-6 sm:px-14 py-[18vh] flex flex-col justify-between
                      ${isWriting ? 'animate-grimoire-greeting-flip' : ''}
                    `}
                    style={{
                      transformOrigin: 'left center',
                      backfaceVisibility: 'hidden',
                      contain: 'layout style paint',
                      animationDelay: isWriting ? `${GREETING_PAGE2_FLIP_MS}ms` : undefined,
                    }}
                  >
                    <div className="grimoire-page-spine-shadow" />
                    <div className="grimoire-page-curl-highlight" />
                    <CurvedPageLeadingRoll />

                    <div className="text-center font-codex italic text-xs tracking-[0.3em] text-[#8A7255]/55 dark:text-[#BFA886]/50">
                      {strings.t('◇ KÝ DANH LƯU BẢN ◇', '◇ INSCRIBED SEAL ◇')}
                    </div>

                    <div className="relative max-w-xl mx-auto w-full my-auto flex flex-col items-center justify-center text-center space-y-5 px-4">
                      {/* Đường kẻ trên + hình thoi nhỏ */}
                      <div
                        className={`flex items-center justify-center gap-3 w-48 sm:w-64 mx-auto ${
                          isWriting ? 'animate-grimoire-rule-draw' : 'opacity-0'
                        }`}
                        style={{ animationDelay: isWriting ? '3520ms' : undefined }}
                      >
                        <div className="h-px flex-1 bg-gradient-to-r from-transparent to-[#8A7255]/48" />
                        <span className="font-codex text-xs text-[#8A7255]/70 dark:text-[#C8AE88]/70">◇</span>
                        <div className="h-px flex-1 bg-gradient-to-l from-transparent to-[#8A7255]/48" />
                      </div>

                      {greeting.returning ? (
                        <>
                          {/* Quay lại: Tên lớn → đường kẻ → câu lưu danh vĩnh viễn */}
                          <div className="font-codex font-semibold not-italic text-4xl sm:text-5xl tracking-[0.08em] leading-snug text-[#5B452B] dark:text-[#E2CFAF] max-w-[82vw] mx-auto">
                            <InkWriteText
                              text={greeting.name}
                              startDelayMs={3700}
                              stepMs={52}
                              maxDurationMs={640}
                              active={isWriting}
                            />
                          </div>

                          <div
                            className={`h-px w-44 sm:w-56 bg-gradient-to-r from-transparent via-[#8A7255]/48 to-transparent mx-auto ${
                              isWriting ? 'animate-grimoire-rule-draw' : 'opacity-0'
                            }`}
                            style={{ animationDelay: isWriting ? `${returnSubStart - 160}ms` : undefined }}
                          />

                          <div className="font-codex italic text-base sm:text-lg tracking-[0.08em] leading-relaxed text-[#7A6144]/90 dark:text-[#C4AD8D]/85 max-w-md mx-auto">
                            <InkWriteText
                              text={strings.t(
                                'Danh tính này sẽ vĩnh viễn lưu lại trong biển sao vô tận.',
                                'This name shall endure eternally within the endless starry sea.'
                              )}
                              startDelayMs={returnSubStart}
                              stepMs={27}
                              maxDurationMs={1520}
                              active={isWriting}
                            />
                          </div>
                        </>
                      ) : (
                        <>
                          {/* Lần đầu: Bản Thảo Du Ngữ đã khắc danh tính → đường kẻ → Tên lớn → đường kẻ → Chào mừng ghé thăm. */}
                          <div className="font-codex italic text-base sm:text-lg tracking-[0.08em] leading-relaxed text-[#7A6144]/90 dark:text-[#C4AD8D]/85 max-w-md mx-auto">
                            <InkWriteText
                              text={strings.t(
                                'Bản Thảo Du Ngữ đã khắc danh tính',
                                'The Lingervox Codex has inscribed the name'
                              )}
                              startDelayMs={3700}
                              stepMs={28}
                              maxDurationMs={920}
                              active={isWriting}
                            />
                          </div>

                          <div
                            className={`h-px w-44 sm:w-56 bg-gradient-to-r from-transparent via-[#8A7255]/48 to-transparent mx-auto ${
                              isWriting ? 'animate-grimoire-rule-draw' : 'opacity-0'
                            }`}
                            style={{ animationDelay: isWriting ? `${firstNameStart - 180}ms` : undefined }}
                          />

                          <div className="font-codex font-semibold not-italic text-4xl sm:text-5xl tracking-[0.08em] leading-snug text-[#5B452B] dark:text-[#E2CFAF] max-w-[82vw] mx-auto">
                            <InkWriteText
                              text={greeting.name}
                              startDelayMs={firstNameStart}
                              stepMs={52}
                              maxDurationMs={640}
                              active={isWriting}
                            />
                          </div>

                          <div
                            className={`h-px w-44 sm:w-56 bg-gradient-to-r from-transparent via-[#8A7255]/48 to-transparent mx-auto ${
                              isWriting ? 'animate-grimoire-rule-draw' : 'opacity-0'
                            }`}
                            style={{ animationDelay: isWriting ? `${firstWelcomeStart - 220}ms` : undefined }}
                          />

                          <div className="font-codex italic text-base sm:text-lg tracking-[0.12em] text-[#8A7255]/90 dark:text-[#BFA886]/85">
                            <InkWriteText
                              text={strings.t('Chào mừng ghé thăm.', 'Welcome, traveler.')}
                              startDelayMs={firstWelcomeStart}
                              stepMs={30}
                              maxDurationMs={560}
                              active={isWriting}
                            />
                          </div>
                        </>
                      )}

                      {/* Đường kẻ dưới + hình thoi nhỏ */}
                      <div
                        className={`flex items-center justify-center gap-3 w-36 sm:w-48 mx-auto pt-1 ${
                          isWriting ? 'animate-grimoire-rule-draw' : 'opacity-0'
                        }`}
                        style={{ animationDelay: isWriting ? `${bottomRuleDelay}ms` : undefined }}
                      >
                        <div className="h-px flex-1 bg-gradient-to-r from-transparent to-[#8A7255]/40" />
                        <span className="font-codex text-[10px] text-[#8A7255]/60 dark:text-[#C8AE88]/55">◇</span>
                        <div className="h-px flex-1 bg-gradient-to-l from-transparent to-[#8A7255]/40" />
                      </div>
                    </div>

                    <div className="text-center font-codex italic text-xs tracking-[0.25em] text-[#8A7255]/50 dark:text-[#BFA886]/45">
                      • ◇ •
                    </div>
                  </div>
                )}

                {!greeting1Done && (
                  <div
                    className={`
                      absolute left-0 -top-[14vh] w-[104vw] h-[128vh] z-[34]
                      border-r-2 border-[#AC8E61]/90
                      bg-gradient-to-r from-[#CCBA9C] via-[#E5DAC4] to-[#D9CBB0]
                      dark:from-[#11100F] dark:via-[#161513] dark:to-[#131211]
                      px-6 sm:px-14 py-[18vh] flex flex-col justify-between
                      ${isWriting ? 'animate-grimoire-greeting-flip' : ''}
                    `}
                    style={{
                      transformOrigin: 'left center',
                      backfaceVisibility: 'hidden',
                      contain: 'layout style paint',
                      animationDelay: isWriting ? `${GREETING_PAGE1_FLIP_MS}ms` : undefined,
                    }}
                  >
                    <div className="grimoire-page-spine-shadow" />
                    <div className="grimoire-page-curl-highlight" />
                    <CurvedPageLeadingRoll />

                    <div className="text-center font-codex italic text-xs tracking-[0.3em] text-[#8A7255]/55 dark:text-[#BFA886]/50">
                      {strings.t('◇ BẢN THẢO DU NGỮ ◇', '◇ LINGERVOX CODEX ◇')}
                    </div>

                    <div className="max-w-xl mx-auto w-full my-auto text-center space-y-5 px-4">
                      {/* Đường kẻ trên + hình thoi nhỏ */}
                      <div
                        className={`flex items-center justify-center gap-3 w-48 sm:w-64 mx-auto ${
                          isWriting ? 'animate-grimoire-rule-draw' : 'opacity-0'
                        }`}
                        style={{ animationDelay: isWriting ? '320ms' : undefined }}
                      >
                        <div className="h-px flex-1 bg-gradient-to-r from-transparent to-[#8A7255]/48" />
                        <span className="font-codex text-xs text-[#8A7255]/70 dark:text-[#C8AE88]/70">◇</span>
                        <div className="h-px flex-1 bg-gradient-to-l from-transparent to-[#8A7255]/48" />
                      </div>

                      <div className="font-codex italic text-xl sm:text-2xl tracking-[0.1em] leading-relaxed text-[#7A6144] dark:text-[#BCA585]">
                        <InkWriteText
                          text={
                            greeting.returning
                              ? strings.t('Chào mừng quay lại,', 'Welcome back,')
                              : strings.t('Đáp lại lệnh người,', 'Answering your call,')
                          }
                          startDelayMs={460}
                          stepMs={34}
                          maxDurationMs={720}
                          active={isWriting}
                        />
                      </div>

                      <div
                        className={`h-px w-44 sm:w-56 bg-gradient-to-r from-transparent via-[#8A7255]/48 to-transparent mx-auto ${
                          isWriting ? 'animate-grimoire-rule-draw' : 'opacity-0'
                        }`}
                        style={{ animationDelay: isWriting ? '1060ms' : undefined }}
                      />

                      <div className="font-codex font-semibold not-italic text-3xl sm:text-5xl tracking-[0.1em] text-[#5B452B] dark:text-[#DCC7A6]">
                        <InkWriteText
                          text={greeting.title}
                          startDelayMs={1240}
                          stepMs={46}
                          maxDurationMs={740}
                          active={isWriting}
                        />
                      </div>

                      {/* Đường kẻ dưới + hình thoi nhỏ */}
                      <div
                        className={`flex items-center justify-center gap-3 w-48 sm:w-64 mx-auto ${
                          isWriting ? 'animate-grimoire-rule-draw' : 'opacity-0'
                        }`}
                        style={{ animationDelay: isWriting ? '1180ms' : undefined }}
                      >
                        <div className="h-px flex-1 bg-gradient-to-r from-transparent to-[#8A7255]/45" />
                        <span className="font-codex text-xs text-[#8A7255]/65 dark:text-[#C8AE88]/60">◇</span>
                        <div className="h-px flex-1 bg-gradient-to-l from-transparent to-[#8A7255]/45" />
                      </div>
                    </div>

                    <div className="text-center font-codex italic text-xs tracking-[0.25em] text-[#8A7255]/50 dark:text-[#BFA886]/45">
                      • ◇ •
                    </div>
                  </div>
                )}
              </React.Fragment>
              );
            })()}
          </>
        )}

        {/* =================================================================================
            TOP CONTINUOUS PLANE: COSMIC RITUAL -> BLIND-TOOLED BLACK LEATHER BOOK COVER
           ================================================================================= */}
        {!coverDone && (
        <div
          className={`
            absolute inset-0 w-full h-full z-40 flex items-center justify-center overflow-hidden
            ${phase === 'opening' ? 'animate-grimoire-cover-open-rtl' : ''}
          `}
          style={{ transformOrigin: 'left center', backfaceVisibility: 'hidden' }}
        >
          {useVideo ? (
            phase === 'opening' ? (
              <img
                src={video.last}
                alt=""
                className="absolute inset-0 w-full h-full object-cover"
                draggable={false}
              />
            ) : (
              <video
                key={runKey}
                ref={videoRef}
                src={video.url}
                poster={video.first}
                className="absolute inset-0 w-full h-full object-cover"
                autoPlay
                muted
                playsInline
                preload="auto"
                disablePictureInPicture
                onEnded={() => videoEndRef.current?.()}
                onError={() => setVideoFailed(true)}
                onLoadedData={(e) => {
                  e.currentTarget.play().catch(() => setVideoFailed(true));
                }}
              />
            )
          ) : (
          <>
          {/* A. Cosmic Night Base */}
          <div
            className="absolute inset-0 transition-opacity duration-1200 ease-in-out will-change-transform"
            style={{
              background: isTransparentDesktop
                ? isDissolvingOrOpening
                  ? 'radial-gradient(ellipse at 50% 48%, #16181d 0%, #0e1014 55%, #07080a 100%)'
                  : 'radial-gradient(circle at 50% 50%, rgba(12, 16, 36, 0.58) 0%, rgba(14, 18, 42, 0.2) 30%, transparent 58%)'
                : 'radial-gradient(ellipse at 50% 48%, #161d3f 0%, #0d1229 40%, #070916 74%, #03040a 100%)',
            }}
          >
            {!isTransparentDesktop && (
              <>
                <div
                  className={`absolute inset-0 mix-blend-screen bg-center bg-cover transition-all duration-1200 ease-in-out ${
                    isDissolvingOrOpening ? 'opacity-0 scale-105 blur-xs' : 'opacity-22 scale-100'
                  }`}
                  style={{
                    backgroundImage: `url('/assets/aistudio/sigilstarrysea.webp')`,
                    filter: 'saturate(1.15) contrast(1.08)',
                  }}
                />
                <div
                  className={`absolute inset-0 pointer-events-none transition-opacity duration-1200 ease-in-out ${
                    isDissolvingOrOpening ? 'opacity-0' : 'opacity-100'
                  }`}
                  style={{
                    background:
                      'radial-gradient(circle at 50% 50%, rgba(165, 185, 255, 0.16) 0%, rgba(125, 115, 220, 0.12) 28%, rgba(78, 68, 150, 0.07) 52%, transparent 74%), radial-gradient(ellipse at 24% 30%, rgba(110, 140, 235, 0.14) 0%, transparent 52%), radial-gradient(ellipse at 78% 72%, rgba(148, 130, 230, 0.12) 0%, transparent 52%)',
                  }}
                />

                {/* 68 Galactic Blue-Violet-White Stars */}
                <div
                  className={`absolute inset-0 pointer-events-none ${
                    isDissolvingOrOpening ? 'animate-ritual-starfield-dissolve' : ''
                  }`}
                >
                  {stars.map((s) =>
                    s.isFourPoint ? (
                      // drop-shadow nằm ở thẻ con tĩnh: vẽ 1 lần, lớp cha nhấp nháy chỉ đổi opacity/transform trên GPU
                      <span
                        key={s.id}
                        className="absolute animate-ritual-star-twinkle"
                        style={{
                          left: `${s.x}%`,
                          top: `${s.y}%`,
                          width: `${s.size * 3.4}px`,
                          height: `${s.size * 3.4}px`,
                          opacity: s.opacity,
                          animationDuration: `${s.duration}s`,
                          animationDelay: `${s.delay}s`,
                        }}
                      >
                        <svg
                          viewBox="0 0 12 12"
                          className="block w-full h-full overflow-visible"
                          style={{ color: s.color, filter: `drop-shadow(0 0 5px ${s.color})` }}
                        >
                          <path
                            d="M6 0 L7.1 4.9 L12 6 L7.1 7.1 L6 12 L4.9 7.1 L0 6 L4.9 4.9 Z"
                            fill="currentColor"
                          />
                        </svg>
                      </span>
                    ) : (
                      <span
                        key={s.id}
                        className="absolute rounded-full animate-ritual-star-twinkle"
                        style={{
                          left: `${s.x}%`,
                          top: `${s.y}%`,
                          width: `${s.size}px`,
                          height: `${s.size}px`,
                          backgroundColor: s.color,
                          opacity: s.opacity,
                          boxShadow: `0 0 ${s.size * 2.8}px ${s.color}`,
                          animationDuration: `${s.duration}s`,
                          animationDelay: `${s.delay}s`,
                        }}
                      />
                    )
                  )}
                </div>
              </>
            )}
          </div>

          {/* B. ANTIQUE BLACK BLIND-TOOLED LEATHER BOOK COVER (Theo sát ảnh mẫu 1)
              Matte charcoal-black calfskin with blind-debossed floral/scroll arabesques,
              natural leather wrinkles, Reference 1 texture overlay, and distressed double gold-leaf border! */}
          <div
            className={`absolute inset-0 pointer-events-none transition-opacity duration-1200 ease-in-out will-change-transform ${
              isDissolvingOrOpening ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {/* 1. Matte Charcoal-Black Calfskin Base with Slate-Blue Raking Light */}
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse at 65% 32%, #242932 0%, #171A20 38%, #101216 72%, #08090B 100%)',
              }}
            />

            {/* 2. Reference 1 Black Book Cover Texture Overlay for authentic organic leather creases & wear */}
            <div
              className="absolute inset-0 bg-center bg-cover opacity-55 mix-blend-soft-light"
              style={{
                backgroundImage: `url('${BLACK_LEATHER_REF_URL}')`,
                filter: 'contrast(1.25) brightness(0.95)',
              }}
            />

            {/* 3. Blind-Tooled / Debossed Floral & Baroque Arabesque Pattern across the leather */}
            <svg className="absolute inset-0 w-full h-full opacity-85" aria-hidden="true">
              <rect width="100%" height="100%" fill="url(#blindTooledLeatherPattern)" />
            </svg>

            {/* 4. 3D Creased & Scratched Hide Relief Filter */}
            <div
              className="absolute inset-0 opacity-70 mix-blend-hard-light"
              style={{ filter: 'url(#creasedBlackLeatherFilter)' }}
            />

            {/* 5. Deep Book-Edge Bevel & Worn Leather Corner Vignette */}
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 50%, transparent 48%, rgba(4, 5, 7, 0.78) 100%)',
                boxShadow:
                  'inset 0 2px 6px rgba(140, 155, 175, 0.18), inset 0 -8px 24px rgba(0, 0, 0, 0.85)',
              }}
            />

            {/* 6. Left Leather Spine Crease / Groove (Rãnh gáy sách da đen) */}
            <div
              className="absolute left-0 top-0 bottom-0 w-5 sm:w-8"
              style={{
                background:
                  'linear-gradient(90deg, #060709 0%, #1E222A 35%, #090A0D 72%, #262B34 88%, #0D0F13 100%)',
                boxShadow: '6px 0 18px rgba(0, 0, 0, 0.8)',
              }}
            />

            {/* 7. Distressed Double Hairline Deeply Subdued Antique Bronze Border */}
            <div
              className="absolute inset-5 sm:inset-8 left-8 sm:left-13 pointer-events-none"
              style={{
                filter: 'url(#scratchedCrinkledGoldLeaf) brightness(0.46) saturate(0.48) contrast(1.12)',
              }}
            >
              {/* Outer thin aged-bronze line */}
              <div
                className="w-full h-full p-[3px]"
                style={{
                  backgroundImage: `url('${GOLD_LEAF_FOIL_URL}')`,
                  backgroundSize: '360px 360px',
                  WebkitMask:
                    'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                  WebkitMaskComposite: 'xor',
                  maskComposite: 'exclude',
                  padding: '1.5px',
                  opacity: 0.45,
                }}
              />
              {/* Inner thin aged-bronze line */}
              <div
                className="absolute inset-[5px]"
                style={{
                  backgroundImage: `url('${GOLD_LEAF_FOIL_URL}')`,
                  backgroundSize: '360px 360px',
                  WebkitMask:
                    'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                  WebkitMaskComposite: 'xor',
                  maskComposite: 'exclude',
                  padding: '1px',
                  opacity: 0.3,
                }}
              />
            </div>
          </div>

          {/* C. CENTERPIECE: 3 SEQUENTIAL MAGIC CIRCLES (ĐẠI TRẬN MA PHÁP) + THE SINGLE CONTINUOUS LOGO
              1. Inner Sanctum Ring (0.05s) -> 2. Middle Runic Ring (0.48s) -> 3. Outer Grand Celestial Ring (0.96s)
              all radiating soft misty light, while the Book Title glows softly below and then dims to meld into the cover! */}
          <div
            key={`centerpiece-${runKey}`}
            className="relative z-20 flex flex-col items-center justify-center pointer-events-none"
          >
            <div className="relative w-72 h-72 sm:w-84 sm:h-84 flex items-center justify-center">
              {/* Ambient Blue-Violet & Astral Core Halo */}
              <div
                className={`absolute w-56 h-56 sm:w-68 sm:h-68 rounded-full pointer-events-none transition-all duration-1200 ease-in-out ${
                  isDissolvingOrOpening
                    ? 'scale-90 opacity-0'
                    : 'animate-ritual-core-pulse'
                }`}
                style={{
                  background:
                    // gradient mềm sẵn thay cho filter blur(16px) (blur trên lớp đang animate tính lại mỗi khung hình)
                    'radial-gradient(circle, rgba(190, 210, 255, 0.27) 0%, rgba(152, 140, 236, 0.17) 45%, rgba(125, 145, 235, 0.075) 65%, rgba(125, 145, 235, 0.02) 80%, transparent 92%)',
                }}
              />

              {/* Blind-Debossed Black Leather Medallion Ring around the Logo */}
              <div
                className={`absolute w-40 h-40 sm:w-44 sm:h-44 rounded-full pointer-events-none transition-all duration-1200 ease-in-out flex items-center justify-center ${
                  isDissolvingOrOpening
                    ? 'opacity-95 scale-100'
                    : 'opacity-0 scale-110'
                }`}
                style={{
                  background:
                    'radial-gradient(circle at 42% 40%, rgba(4, 5, 7, 0.82) 0%, rgba(11, 13, 18, 0.65) 62%, rgba(20, 24, 31, 0.25) 100%)',
                  boxShadow:
                    'inset 3px 4px 12px rgba(0, 0, 0, 0.98), inset -1.5px -1.5px 3px rgba(84, 98, 118, 0.42), -1.5px -1.5px 2px rgba(2, 3, 5, 0.95), 1.5px 1.5px 2px rgba(82, 95, 115, 0.48)',
                  border: '1px solid rgba(12, 15, 20, 0.85)',
                }}
              >
                <div
                  className="w-[90%] h-[90%] rounded-full border border-dashed border-[#07090C]/90"
                  style={{
                    boxShadow:
                      'inset 1px 1px 1px rgba(82, 95, 115, 0.35), 1px 1px 1px rgba(82, 95, 115, 0.35)',
                  }}
                />
              </div>

              {/* STAGE 3 (OUTER GRAND CELESTIAL RING):
                  Manifests 3rd (at 1.02s) to complete the Grand Magic Array (Đại Trận Ma Pháp), radiating soft misty light */}
              <div
                className={`absolute inset-0 w-full h-full ${
                  isDissolvingOrOpening ? 'animate-ritual-ring-outer-dissolve' : ''
                }`}
              >
                <div className="w-full h-full animate-magic-ring-outer-appear">
                  <svg
                    viewBox="0 0 320 320"
                    className="w-full h-full pointer-events-none animate-ritual-spin-slow"
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id="astralGalacticGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#F0F6FF" stopOpacity="0.92" />
                        <stop offset="50%" stopColor="#D2C6FA" stopOpacity="0.72" />
                        <stop offset="100%" stopColor="#C4D8FF" stopOpacity="0.92" />
                      </linearGradient>
                    </defs>

                    {/* Soft multi-layer vector glow halos (zero blur filter lag) */}
                    <circle
                      cx="160"
                      cy="160"
                      r="145"
                      fill="none"
                      stroke="#BDD0FF"
                      strokeWidth="9"
                      opacity="0.055"
                    />
                    <circle
                      cx="160"
                      cy="160"
                      r="145"
                      fill="none"
                      stroke="#C9DAFF"
                      strokeWidth="2.8"
                      opacity="0.14"
                    />

                    {/* Primary continuous celestial rim (sleek, unbroken hairline — no octagon!) */}
                    <circle
                      cx="160"
                      cy="160"
                      r="145"
                      fill="none"
                      stroke="url(#astralGalacticGrad)"
                      strokeWidth="0.78"
                      opacity="0.78"
                    />
                    {/* Delicate inner framing hairline */}
                    <circle
                      cx="160"
                      cy="160"
                      r="138"
                      fill="none"
                      stroke="url(#astralGalacticGrad)"
                      strokeWidth="0.42"
                      opacity="0.46"
                    />

                    {/* 4 Cardinal Celestial Crown Finials (0°, 90°, 180°, 270°) */}
                    {[0, 90, 180, 270].map((deg) => (
                      <g key={`cardinal-${deg}`} transform={`rotate(${deg} 160 160)`}>
                        {/* Twin sweeping elven crescent wings hugging the circular rim */}
                        <path
                          d="M 138 16.8 Q 150 11.5 160 15 Q 170 11.5 182 16.8"
                          fill="none"
                          stroke="#E6F0FF"
                          strokeWidth="0.58"
                          opacity="0.68"
                        />
                        {/* Soft starlight halo */}
                        <circle cx="160" cy="15" r="4.2" fill="#C6D8FF" opacity="0.18" />
                        {/* Elongated concave 4-point celestial spire star (✦) */}
                        <path
                          d="M 160 5.5 C 160.3 12.2 161.3 14.6 166.2 15 C 161.3 15.4 160.3 17.8 160 24.5 C 159.7 17.8 158.7 15.4 153.8 15 C 158.7 14.6 159.7 12.2 160 5.5 Z"
                          fill="#F4F8FF"
                          opacity="0.94"
                        />
                        {/* Flanking pearl nodes */}
                        <circle cx="149" cy="15.5" r="0.95" fill="#DCE8FF" opacity="0.75" />
                        <circle cx="171" cy="15.5" r="0.95" fill="#DCE8FF" opacity="0.75" />
                      </g>
                    ))}

                    {/* 4 Intercardinal Astrolabe Moon Rings (45°, 135°, 225°, 315°) */}
                    {[45, 135, 225, 315].map((deg) => (
                      <g key={`inter-${deg}`} transform={`rotate(${deg} 160 160)`}>
                        {/* Hollow celestial ringlet straddling r=141.5 */}
                        <circle
                          cx="160"
                          cy="18.5"
                          r="3.4"
                          fill="#0D1119"
                          stroke="#E2ECFF"
                          strokeWidth="0.6"
                          opacity="0.82"
                        />
                        {/* Tiny concave star inside ringlet */}
                        <path
                          d="M 160 14.2 C 160.15 17.3 160.8 18.3 163.5 18.5 C 160.8 18.7 160.15 19.7 160 22.8 C 159.85 19.7 159.2 18.7 156.5 18.5 C 159.2 18.3 159.85 17.3 160 14.2 Z"
                          fill="#F0F5FF"
                          opacity="0.88"
                        />
                      </g>
                    ))}
                  </svg>
                </div>
              </div>

              {/* STAGE 2 (MIDDLE ARCANE FILIGREE RING — No Rune Text):
                  Manifests 2nd (at 0.52s) with graceful crescent-moon & starlight filigree */}
              <div
                className={`absolute inset-0 w-full h-full ${
                  isDissolvingOrOpening ? 'animate-ritual-ring-middle-dissolve' : ''
                }`}
              >
                <div className="w-full h-full animate-magic-ring-middle-appear">
                  <svg
                    viewBox="0 0 320 320"
                    className="w-full h-full pointer-events-none animate-ritual-spin-reverse"
                    aria-hidden="true"
                  >
                    {/* Soft multi-layer vector glow halos */}
                    <circle
                      cx="160"
                      cy="160"
                      r="116"
                      fill="none"
                      stroke="#C4B8FA"
                      strokeWidth="7.5"
                      opacity="0.06"
                    />
                    <circle
                      cx="160"
                      cy="160"
                      r="120"
                      fill="none"
                      stroke="#C9D8FF"
                      strokeWidth="2.4"
                      opacity="0.13"
                    />

                    {/* Outer & inner slender circular filigree boundaries of Stage 2 (r=120 and r=112) */}
                    <circle
                      cx="160"
                      cy="160"
                      r="120"
                      fill="none"
                      stroke="#E0ECFF"
                      strokeWidth="0.68"
                      opacity="0.68"
                    />
                    <circle
                      cx="160"
                      cy="160"
                      r="112"
                      fill="none"
                      stroke="#D8CFFA"
                      strokeWidth="0.45"
                      opacity="0.48"
                    />

                    {/* 8 Alternating Starlight Nodes & Crescent Moons along r=116 (pure circular flow, no octagons) */}
                    {[0, 45, 90, 135, 180, 225, 270, 315].map((deg, idx) => (
                      <g key={`node-${deg}`} transform={`rotate(${deg} 160 160)`}>
                        {/* Delicate circular filigree scroll hugging r=116 around each node */}
                        <path
                          d="M 146 41.2 Q 160 46.5 174 41.2"
                          fill="none"
                          stroke="#DCE8FF"
                          strokeWidth="0.48"
                          opacity="0.46"
                        />
                        {idx % 2 === 0 ? (
                          <>
                            {/* Concave 4-point filigree star at 0°, 90°, 180°, 270° */}
                            <circle cx="160" cy="40" r="2.8" fill="#C4D4FF" opacity="0.18" />
                            <path
                              d="M 160 35.2 C 160.2 38.6 161 39.8 164.2 40 C 161 40.2 160.2 41.4 160 44.8 C 159.8 41.4 159 40.2 155.8 40 C 159 39.8 159.8 38.6 160 35.2 Z"
                              fill="#F0F6FF"
                              opacity="0.88"
                            />
                            <circle cx="160" cy="48" r="0.85" fill="#DCD4FC" opacity="0.68" />
                          </>
                        ) : (
                          <>
                            {/* Delicate crescent moon cradle at 45°, 135°, 225°, 315° */}
                            <path
                              d="M 155.5 44.5 A 4.8 4.8 0 0 0 164.5 44.5 A 5.4 4.2 0 0 1 155.5 44.5 Z"
                              fill="#E4EEFF"
                              opacity="0.78"
                            />
                            <circle cx="160" cy="42.5" r="1.05" fill="#F4F8FF" opacity="0.85" />
                          </>
                        )}
                      </g>
                    ))}
                  </svg>
                </div>
              </div>

              {/* STAGE 1 (INNER COMETS & INNER MAGIC SANCTUM RING):
                  - Inner Sanctum Ring manifests 1st (at 0.05s) with soft misty light
                  - Entry: Comet 1 flies in from Top-Left vertical edge, Comet 2 from Bottom-Right vertical edge
                  - Orbit: Both revolve clockwise around the Logo with long tails & twinkling stardust
                  - Exit: Both uncoil tangentially and streak back out to their vertical screen edges */}
              <div className="absolute inset-0 w-full h-full pointer-events-none overflow-visible">
                <FlowingWindCometsSvg isExiting={isDissolvingOrOpening} runKey={runKey} />
              </div>

              {/* THE SINGLE CONTINUOUS APP LOGO:
                  Its original colors gradually fade out while sinking into a 3D Blind-Embossed
                  Black Leather Relief Carving matching the exact charcoal-leather color of the cover! */}
              <div
                className={`relative z-10 w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center ${
                  isDissolvingOrOpening
                    ? 'animate-ritual-logo-emboss-into-leather'
                    : 'animate-ritual-logo-float'
                }`}
              >
                {logoUrl && logoUrl.trim() ? (
                  <div className="relative w-full h-full">
                    {/* 1. Original Colored Cosmic Logo — pure opacity transition (no filter interpolation lag!) */}
                    <img
                      src={logoUrl.trim()}
                      alt="Lingervox Logo"
                      referrerPolicy="no-referrer"
                      className={`absolute inset-0 w-full h-full object-contain select-none transition-opacity duration-1200 ease-in-out ${
                        isDissolvingOrOpening ? 'opacity-0' : 'opacity-100'
                      }`}
                      style={{
                        filter:
                          'drop-shadow(0 0 16px rgba(190, 208, 255, 0.52)) drop-shadow(0 0 32px rgba(135, 128, 230, 0.34))',
                      }}
                    />

                    {/* 2. 3D Blind-Embossed Charcoal Leather Relief Logo — emerges seamlessly in the exact cover color */}
                    <img
                      src={logoUrl.trim()}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className={`absolute inset-0 w-full h-full object-contain select-none transition-opacity duration-1200 ease-in-out ${
                        isDissolvingOrOpening ? 'opacity-100' : 'opacity-0'
                      }`}
                      style={{
                        filter: 'url(#blindEmbossedLeatherLogo)',
                      }}
                    />
                  </div>
                ) : (
                  <div className="w-16 h-16 rounded-full border border-[#D4E0FF]/60 flex items-center justify-center text-[#F0F5FF] font-codex text-2xl">
                    ✦
                  </div>
                )}
              </div>
            </div>

            {/* Book Title below the Logo ('Bản Thảo Du Ngữ' / 'Lingervox Scripts') in SVN-Magellin font:
                First glows with a soft, misty ethereal light during the ritual, then gently dims
                to meld seamlessly into the 3D blind-debossed charcoal leather book cover! */}
            <div className="relative mt-1 text-center overflow-visible">
              {/* Soft misty ambient halo behind the book title during the ritual (pure radial gradient, zero filter blur) */}
              <div
                className={`absolute -inset-x-10 -inset-y-2 rounded-full pointer-events-none transition-opacity duration-1200 ease-in-out ${
                  isDissolvingOrOpening ? 'opacity-0' : 'opacity-100'
                }`}
                style={{
                  background:
                    'radial-gradient(ellipse at center, rgba(188, 208, 255, 0.24) 0%, rgba(148, 136, 236, 0.11) 48%, transparent 76%)',
                }}
              />

              {/* LAYER 1: Softly Glowing Astral Title — breathes gently with misty light, then fades out to meld into the cover */}
              <div
                className={`transition-opacity duration-1200 ease-in-out overflow-visible ${
                  isDissolvingOrOpening ? 'opacity-0' : 'opacity-100'
                }`}
              >
                <div className="animate-ritual-title-soft-glow pt-4 pb-1 px-8 overflow-visible">
                  <p
                    className="text-xl sm:text-2xl tracking-[0.08em] leading-[2.1] overflow-visible"
                    style={{
                      fontFamily: "'SVN-Magellin-V5', 'SVN-Magellin', 'Cormorant Garamond', serif",
                      color: 'rgba(238, 244, 255, 0.95)',
                      textShadow:
                        '0 0 8px rgba(215, 230, 255, 0.65), 0 0 18px rgba(176, 196, 255, 0.45), 0 0 34px rgba(144, 132, 236, 0.28)',
                    }}
                  >
                    {strings.t('Bản Thảo Du Ngữ', 'Lingervox Scripts')}
                  </p>
                  <div
                    className="mt-0.5 flex items-center justify-center gap-2 text-[10px] tracking-[0.28em] uppercase"
                    style={{
                      color: 'rgba(205, 220, 255, 0.78)',
                      textShadow:
                        '0 0 6px rgba(195, 215, 255, 0.55), 0 0 14px rgba(155, 142, 238, 0.32)',
                    }}
                  >
                    <span>•</span>
                    <span>◇</span>
                    <span>•</span>
                  </div>
                </div>
              </div>

              {/* LAYER 2: 3D Blind-Debossed Charcoal Leather Cover Title — emerges as the glowing light melds into the leather */}
              <div
                aria-hidden="true"
                className={`absolute inset-0 pt-4 pb-1 px-8 flex flex-col items-center justify-center overflow-visible transition-opacity duration-1200 ease-in-out ${
                  isDissolvingOrOpening ? 'opacity-100' : 'opacity-0'
                }`}
              >
                <p
                  className="text-xl sm:text-2xl tracking-[0.08em] leading-[2.1] overflow-visible"
                  style={{
                    fontFamily: "'SVN-Magellin-V5', 'SVN-Magellin', 'Cormorant Garamond', serif",
                    color: '#171B22',
                    textShadow:
                      '-1.5px -1.5px 1px rgba(1, 2, 4, 0.98), -2.5px -2.5px 4px rgba(0, 0, 0, 0.9), 1.2px 1.3px 1px rgba(88, 102, 124, 0.58), 0 2px 6px rgba(0, 0, 0, 0.85)',
                  }}
                >
                  {strings.t('Bản Thảo Du Ngữ', 'Lingervox Scripts')}
                </p>
                <div
                  className="mt-0.5 flex items-center justify-center gap-2 text-[10px] tracking-[0.28em] uppercase"
                  style={{
                    color: '#171B22',
                    textShadow:
                      '-1.2px -1.2px 1px rgba(1, 2, 4, 0.98), 1.1px 1.2px 1px rgba(88, 102, 124, 0.52)',
                  }}
                >
                  <span>•</span>
                  <span>◇</span>
                  <span>•</span>
                </div>
              </div>
            </div>
          </div>
          </>
          )}
        </div>
        )}
      </div>
    </div>
  );
};
