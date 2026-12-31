import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../../context/AppContext';
import { recordCatalog } from '../../data/recordCatalog';
import { richRecordCatalog } from '../../data/richRecordCatalog';
import { getFrameUrl, handleCodexImageError } from '../../data/frames';
import { LingervoxMedia, RichRecordSection, RecordRelationshipEntry } from '../../types';
import { extractTextFromSection } from '../../utils/searchIndex';
import {
  resolveRelationshipsForRecord,
  resolveRecordTargetMeta,
  buildLinkableRecordTerms,
} from '../../utils/relationshipResolver';
import {
  ArrowLeft,
  BookmarkPlus,
  BookmarkCheck,
  ListOrdered,
  Network,
  Search,
  ExternalLink,
  ChevronRight,
  ChevronLeft,
  X,
  BookOpen,
  Scroll,
  ArrowUp,
  Type,
  SlidersHorizontal,
} from 'lucide-react';
import { AstralDivider } from '../layout/AstralDivider';
import { GrimoireCornerFiligree } from '../layout/CodexFrame';

export interface CodexFontOption {
  id: string;
  label: string;
  styleTagVi: string;
  styleTagEn: string;
}

export const CODEX_FONT_OPTIONS: CodexFontOption[] = [
  {
    id: 'EB Garamond',
    label: 'EB Garamond',
    styleTagVi: 'Sách in Cổ điển (Mặc định Tiêu đề & Nội dung)',
    styleTagEn: 'Renaissance Print Serif (Default Title & Body)',
  },
  {
    id: 'kus-SingleGhost',
    label: 'Single Ghost',
    styleTagVi: 'Cổ tự Ma pháp (Mặc định Chữ đầu chương)',
    styleTagEn: 'Arcane Display (Default Drop-Cap)',
  },
  {
    id: 'Nunito',
    label: 'Nunito',
    styleTagVi: 'Tròn trịa Dịu mắt',
    styleTagEn: 'Soft Rounded Sans',
  },
  {
    id: 'Be Vietnam Pro',
    label: 'Be Vietnam Pro',
    styleTagVi: 'Hiện đại Không chân',
    styleTagEn: 'Crisp Modern Sans',
  },
  {
    id: 'LF Sacred Letter',
    label: 'LF Sacred Letter',
    styleTagVi: 'Thư tịch Thiêng liêng',
    styleTagEn: 'Sacred Letter Script',
  },
  {
    id: 'LF Shantay',
    label: 'LF Shantay',
    styleTagVi: 'Nghệ thuật Cổ phong',
    styleTagEn: 'Shantay Vintage Script',
  },
  {
    id: 'LF Fagibestin',
    label: 'LF Fagibestin',
    styleTagVi: 'Bút tích Điển tích',
    styleTagEn: 'Fagibestin Elegant Serif',
  },
  {
    id: 'LF Tisk',
    label: 'LF Tisk',
    styleTagVi: 'Cổ thư Khắc nét',
    styleTagEn: 'Tisk Archaic Serif',
  },
  {
    id: 'LF Rose Gard',
    label: 'LF Rose Gard',
    styleTagVi: 'Vườn Hồng Thư pháp',
    styleTagEn: 'Rose Garden Calligraphy',
  },
  {
    id: 'LF Study Notes',
    label: 'LF Study Notes',
    styleTagVi: 'Ghi chú Học giả',
    styleTagEn: 'Scholar Study Notes',
  },
  {
    id: '1FTV-VIP-Perfect-Signature',
    label: 'Perfect Signature',
    styleTagVi: 'Chữ ký Mực tàu',
    styleTagEn: 'Signature Calligraphy',
  },
  {
    id: 'SVN-Magellin',
    label: 'SVN Magellin',
    styleTagVi: 'Hoàng gia Điển nhã',
    styleTagEn: 'Regal Serif Display',
  },
  {
    id: 'UTM-Novido',
    label: 'UTM Novido',
    styleTagVi: 'Khắc đá Cổ đại',
    styleTagEn: 'Carved Inscription',
  },
  {
    id: 'UVF-Centeria',
    label: 'UVF Centeria',
    styleTagVi: 'Thư pháp Quý tộc',
    styleTagEn: 'Noble Script',
  },
  {
    id: 'MTD-Hijrnotes',
    label: 'MTD Hijrnotes',
    styleTagVi: 'Bút ký Thủ bản',
    styleTagEn: 'Handwritten Notes',
  },
  {
    id: 'MTD-William-Letter',
    label: 'MTD William Letter',
    styleTagVi: 'Thư tín Cổ điển',
    styleTagEn: 'Vintage Epistolary',
  },
  {
    id: 'Cormorant Garamond',
    label: 'Cormorant Garamond',
    styleTagVi: 'Điển tịch Serif thanh mảnh',
    styleTagEn: 'Classic Book Serif',
  },
  {
    id: 'Dancing Script',
    label: 'Dancing Script',
    styleTagVi: 'Thư pháp Mềm mại',
    styleTagEn: 'Flowing Script',
  },
];

interface RecordReaderViewProps {
  recordId: string;
  initialAnchor?: string;
  searchQuery?: string;
}

// Atomic content units for reliable Kindle-style pagination
type DocItem =
  | { id: string; type: 'hero'; media: LingervoxMedia }
  | {
      id: string;
      type: 'frontispiece';
      title: string;
      subtitle: string;
      lead: string;
      typeLabel: string;
      hasEnTranslation?: boolean;
      readerLang?: 'vi' | 'en';
    }
  | { id: string; type: 'search'; query: string }
  | { id: string; type: 'overlay'; summary: string; revision: number }
  | {
      id: string;
      type: 'backlinks';
      links: Array<{ scriptTitle: string; surfaceText: string }>;
    }
  | { id: string; type: 'section_heading'; sectionId: string; title: string }
  | { id: string; type: 'paragraph'; text: string; sectionId: string; isContinuation?: boolean }
  | { id: string; type: 'flavor'; text: string; sectionId: string }
  | { id: string; type: 'quote'; text: string; attribution?: string; sectionId: string }
  | { id: string; type: 'infoCard'; label: string; value: string; note?: string; sectionId: string }
  | { id: string; type: 'callout'; title?: string; body: string; sectionId: string; isContinuation?: boolean }
  | { id: string; type: 'image'; url: string; caption?: string; sectionId: string }
  | { id: string; type: 'stats'; items: Array<{ label: string; value: string }>; sectionId: string }
  | {
      id: string;
      type: 'table';
      title?: string;
      caption?: string;
      headers: string[];
      rows: (string | { text: string; colSpan?: number })[][];
      sectionId: string;
    }
  | { id: string; type: 'divider'; sectionId: string }
  | {
      id: string;
      type: 'relationships';
      items: RecordRelationshipEntry[];
      sectionId: string;
    }
  | {
      id: string;
      type: 'related';
      items: Array<{ id: string; title: string; subtitle: string }>;
      sectionId: string;
    };

/**
 * Tokenizes text into word units, strictly enforcing typography rules:
 * Punctuation marks (., !? :; ... … ” " ’ ) ] — etc.) MUST always attach to the PRECEDING word,
 * ensuring punctuation never starts a new page, line, or split.
 */
function tokenizeIntoWordTokens(text: string): string[] {
  if (!text) return [];

  // Match:
  // 1. Explicit codex links [[target|label]] or markdown links [label](target) with any trailing punctuation
  // 2. Newline sequences \n+
  // 3. Or any non-whitespace sequence
  const tokenRegex =
    /\[\[[^\]]+\]\][.,!?:;…”"’')\]—–]*|\[[^\]]+\]\([^)]+\)[.,!?:;…”"’')\]—–]*|\n+|[^\s]+/g;
  const rawTokens = text.match(tokenRegex) || [];

  const mergedTokens: string[] = [];
  // Trailing punctuation characters that must NEVER start a new line or page by themselves
  const trailingPunctuationRegex = /^[.,!?:;…”"’')\]—–]+$/;
  // Opening punctuation characters that should attach to the following word
  const leadingPunctuationRegex = /^[(“"‘'\[{]+$/;

  for (let i = 0; i < rawTokens.length; i++) {
    const tok = rawTokens[i];

    // If current token is a newline sequence: attach to the preceding token if possible
    if (/^\n+$/.test(tok)) {
      if (mergedTokens.length > 0) {
        mergedTokens[mergedTokens.length - 1] += tok;
      }
      continue;
    }

    // If current token is trailing punctuation (e.g. "," or "." or "..."):
    // Attach to the preceding token!
    if (trailingPunctuationRegex.test(tok) && mergedTokens.length > 0) {
      mergedTokens[mergedTokens.length - 1] += tok;
      continue;
    }

    // If current token is leading punctuation (e.g. "(" or "“") and there's a next token:
    // Attach to the next token so it doesn't get left orphaned!
    if (leadingPunctuationRegex.test(tok) && i + 1 < rawTokens.length) {
      rawTokens[i + 1] = tok + rawTokens[i + 1];
      continue;
    }

    mergedTokens.push(tok);
  }

  return mergedTokens;
}

/**
 * Balances Markdown formatting tags (bold **, italic *, bold-italic ***)
 * across a page split boundary so neither page has unclosed tags or broken styling.
 */
function balanceMarkdownAcrossSplit(
  textLeft: string,
  textRight: string
): { text1: string; text2: string } {
  let t1 = textLeft;
  let t2 = textRight;

  // Check unclosed triple asterisks ***
  const tripleCount = (t1.match(/\*\*\*/g) || []).length;
  const isTripleOpen = tripleCount % 2 === 1;

  // Check unclosed double asterisks ** (excluding ***)
  const withoutTriple = t1.replace(/\*\*\*/g, '');
  const doubleCount = (withoutTriple.match(/\*\*/g) || []).length;
  const isDoubleOpen = doubleCount % 2 === 1;

  // Check unclosed single asterisks * (excluding *** and **)
  const withoutDouble = withoutTriple.replace(/\*\*/g, '');
  const singleCount = (withoutDouble.match(/\*/g) || []).length;
  const isSingleOpen = singleCount % 2 === 1;

  let closeTags = '';
  let openTags = '';

  if (isTripleOpen) {
    closeTags += '***';
    openTags += '***';
  }
  if (isDoubleOpen) {
    closeTags += '**';
    openTags += '**';
  }
  if (isSingleOpen) {
    closeTags += '*';
    openTags += '*';
  }

  if (closeTags) {
    t1 = t1 + closeTags;
    t2 = openTags + t2;
  }

  return { text1: t1, text2: t2 };
}

interface CodexTableViewProps {
  item: {
    id: string;
    title?: string;
    caption?: string;
    headers: string[];
    rows: (string | { text: string; colSpan?: number })[][];
  };
  renderLinkedText: (text: string) => React.ReactNode;
  isPaginated?: boolean;
  maxHeight?: number | string;
  readerLang?: 'vi' | 'en';
}

const CodexTableView: React.FC<CodexTableViewProps> = ({
  item,
  renderLinkedText,
  isPaginated,
  maxHeight,
  readerLang,
}) => {
  const { settings } = useApp();
  const isEn = (readerLang || settings.languageCode) === 'en';
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const [isMouseDown, setIsMouseDown] = useState(false);
  const mouseStartPos = useRef({ x: 0, y: 0, scrollLeft: 0, scrollTop: 0 });

  // Dynamically analyze column density and content metrics for harmonious proportions
  const columnMetrics = useMemo(() => {
    const colCount = Math.max(
      item.headers.length,
      ...item.rows.map((r) => r.length),
      1
    );

    const stats = Array.from({ length: colCount }, (_, cIdx) => {
      const headerText = (item.headers[cIdx] || '').trim();
      const headerLen = headerText.length;

      const cellTexts = item.rows
        .map((r) => {
          const c = r[cIdx];
          return (typeof c === 'object' && c !== null ? c.text : String(c ?? '')).trim();
        })
        .filter((t) => t.length > 0);

      const cellLengths = cellTexts.map((t) => t.length);
      const maxCellLen = cellLengths.length > 0 ? Math.max(...cellLengths) : 0;
      const avgCellLen =
        cellLengths.length > 0
          ? cellLengths.reduce((a, b) => a + b, 0) / cellLengths.length
          : headerLen;

      const isShort = maxCellLen <= 24 && avgCellLen <= 15;
      const isLong = avgCellLen >= 30 || maxCellLen >= 50;
      const rawScore = Math.max(headerLen * 1.15, avgCellLen * 0.7 + maxCellLen * 0.3);

      return { cIdx, headerLen, maxCellLen, avgCellLen, rawScore, isShort, isLong };
    });

    const totalDampened = stats.reduce(
      (sum, s) => sum + Math.pow(Math.max(s.rawScore, 6), 0.72),
      0
    );

    let totalMinPx = 0;

    const cols = stats.map((s, idx) => {
      const share = Math.pow(Math.max(s.rawScore, 6), 0.72) / (totalDampened || 1);

      let minPct = 15;
      let maxPct = 70;
      if (colCount === 2) {
        minPct = 26;
        maxPct = 74;
      } else if (colCount === 3) {
        minPct = 18;
        maxPct = 62;
      } else {
        minPct = 10;
        maxPct = 48;
      }

      const clampedPct = Math.min(maxPct, Math.max(minPct, share * 100));

      let minColPx = 100;
      if (s.isShort) {
        minColPx = Math.min(130, Math.max(85, s.maxCellLen * 7 + 25));
      } else if (s.isLong) {
        minColPx = Math.min(260, Math.max(160, Math.round(s.avgCellLen * 3.5 + 40)));
      } else {
        minColPx = Math.min(180, Math.max(110, Math.round(s.avgCellLen * 4.5 + 35)));
      }

      totalMinPx += minColPx;

      return {
        cIdx: s.cIdx,
        width: `${clampedPct.toFixed(1)}%`,
        minWidth: `${minColPx}px`,
        isShort: s.isShort,
        maxCellLen: s.maxCellLen,
        isPrimary: idx === 0,
      };
    });

    return {
      cols,
      colCount,
      tableMinPx: colCount <= 2 ? '100%' : `${Math.max(320, totalMinPx)}px`,
      hasOverflowPotential: colCount > 2 || totalMinPx > 420,
    };
  }, [item.headers, item.rows]);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement)?.closest('button, a, input')) return;
    if (!tableScrollRef.current) return;
    setIsMouseDown(true);
    mouseStartPos.current = {
      x: e.clientX,
      y: e.clientY,
      scrollLeft: tableScrollRef.current.scrollLeft,
      scrollTop: tableScrollRef.current.scrollTop,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isMouseDown || !tableScrollRef.current) return;
    const dx = e.clientX - mouseStartPos.current.x;
    const dy = e.clientY - mouseStartPos.current.y;
    tableScrollRef.current.scrollLeft = mouseStartPos.current.scrollLeft - dx;
    tableScrollRef.current.scrollTop = mouseStartPos.current.scrollTop - dy;
  };

  const handleMouseUpOrLeave = () => {
    setIsMouseDown(false);
  };

  return (
    <div
      data-scrollable="true"
      onTouchStart={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="my-2.5 sm:my-3.5 w-full rounded-2xl p-[4px] relative grimoire-double-frame bg-[var(--color-paper-sunken)]/75 flex flex-col"
      style={{
        maxHeight: isPaginated
          ? maxHeight
            ? typeof maxHeight === 'number'
              ? `${maxHeight}px`
              : maxHeight
            : 'calc(100vh - 210px)'
          : '75vh',
      }}
    >
      <GrimoireCornerFiligree position="tl" />
      <GrimoireCornerFiligree position="tr" />
      <GrimoireCornerFiligree position="bl" />
      <GrimoireCornerFiligree position="br" />
      <div className="w-full flex-1 flex flex-col rounded-[12px] overflow-hidden min-h-0">
      {/* Optional Table Header Title/Caption (Only displayed when title or caption is provided) */}
      {(item.title?.trim() || item.caption?.trim()) && (
        <div className="px-3.5 sm:px-4 pt-3 pb-2.5 border-b border-[var(--color-border-strong)] bg-[var(--color-paper-raised)]/85 shrink-0">
          {item.title?.trim() && (
            <h3 className="font-grimoire-title text-lg sm:text-xl font-bold text-[var(--color-ink)] tracking-wide flex items-center gap-2">
              <span className="text-[var(--color-astral)] text-xs select-none">❖</span>
              <span>{renderLinkedText(item.title.trim())}</span>
            </h3>
          )}
          {item.caption?.trim() && (
            <p className="text-xs text-[var(--color-ink-muted)] italic font-serif mt-0.5">
              {renderLinkedText(item.caption.trim())}
            </p>
          )}
        </div>
      )}

      {/* View Mode Toggle: Sits on its own separate row, auto-stretching to fill 100% width, no outer boxed frame */}
      <div className="w-full grid grid-cols-2 bg-[var(--color-paper-sunken)]/55 border-b border-[var(--color-border)]/70 divide-x divide-[var(--color-border)]/50 shrink-0">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setViewMode('table');
          }}
          className={`w-full py-2 px-3 font-reading text-xs sm:text-sm transition-colors cursor-pointer text-center flex items-center justify-center gap-1.5 ${
            viewMode === 'table'
              ? 'grimoire-toggle-active rounded-md'
              : 'bg-transparent text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] font-medium'
          }`}
        >
          <span className="text-[10px] text-inherit">✦</span>
          <span>{isEn ? 'Scroll Table' : 'Bảng cuộn'}</span>
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setViewMode('cards');
          }}
          className={`w-full py-2 px-3 font-reading text-xs sm:text-sm transition-colors cursor-pointer text-center flex items-center justify-center gap-1.5 ${
            viewMode === 'cards'
              ? 'grimoire-toggle-active rounded-md'
              : 'bg-transparent text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] font-medium'
          }`}
        >
          <span className="text-[10px] text-inherit">❖</span>
          <span>{isEn ? 'Cards View' : 'Dạng thẻ'}</span>
        </button>
      </div>

      {/* Mode 1: Table Mode (Responsive Horizontal & Vertical Scroll + Sticky Header + Mouse Drag) */}
      {viewMode === 'table' ? (
        <div className="flex-1 min-h-[140px] flex flex-col overflow-hidden bg-[var(--color-paper)]">
          <div
            ref={tableScrollRef}
            data-scrollable="true"
            tabIndex={0}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUpOrLeave}
            onMouseLeave={handleMouseUpOrLeave}
            onTouchStart={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
            className={`w-full flex-1 overflow-x-auto overflow-y-auto relative codex-scroll overscroll-contain select-text bg-[var(--color-paper)] ${
              isMouseDown ? 'cursor-grabbing select-none' : 'cursor-grab'
            }`}
          >
            <table
              className="w-full text-left border-collapse"
              style={{ minWidth: columnMetrics.tableMinPx }}
            >
              <colgroup>
                {columnMetrics.cols.map((col, idx) => (
                  <col
                    key={idx}
                    style={{
                      width: col.width,
                      minWidth: col.minWidth,
                    }}
                  />
                ))}
              </colgroup>
              {item.headers.length > 0 && (
                <thead className="sticky top-0 z-20 bg-[var(--color-paper-raised)] shadow-2xs">
                  <tr className="border-b-3 border-double border-[var(--color-border-strong)] divide-x divide-[var(--color-border)]/40">
                    {item.headers.map((h, hIdx) => {
                      const col = columnMetrics.cols[hIdx];
                      return (
                        <th
                          key={hIdx}
                          style={{
                            width: col?.width,
                            minWidth: col?.minWidth,
                          }}
                          className="py-3 px-3.5 sm:px-4 font-grimoire-title font-bold text-sm sm:text-base tracking-wide break-words whitespace-normal align-middle bg-[var(--color-paper-raised)] text-[var(--color-ink)]"
                        >
                          {renderLinkedText(h)}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
              )}
              <tbody className="divide-y divide-[var(--color-border)]/45 font-reading">
                {item.rows.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    className={`transition-colors group divide-x divide-[var(--color-border)]/30 ${
                      rIdx % 2 === 1
                        ? 'bg-[var(--color-paper-sunken)]/35'
                        : 'bg-transparent'
                    } hover:bg-[var(--color-hover-tint)]`}
                  >
                    {row.map((cell, cIdx) => {
                      const text =
                        typeof cell === 'object' && cell !== null
                          ? cell.text
                          : String(cell ?? '');
                      const colSpan =
                        typeof cell === 'object' && cell !== null
                          ? cell.colSpan
                          : undefined;
                      const col = columnMetrics.cols[cIdx];
                      return (
                        <td
                          key={cIdx}
                          colSpan={colSpan}
                          style={{
                            width: col?.width,
                            minWidth: col?.minWidth,
                          }}
                          className={`py-3 px-3.5 sm:px-4 text-xs sm:text-sm align-top leading-relaxed break-words whitespace-normal ${
                            cIdx === 0
                              ? 'font-semibold text-[var(--color-ink)]'
                              : 'text-[var(--color-ink-secondary)] group-hover:text-[var(--color-ink)]'
                          }`}
                        >
                          {text.trim() ? (
                            renderLinkedText(text)
                          ) : (
                            <span className="text-[var(--color-ink-muted)]/40 select-none italic">
                              —
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {columnMetrics.hasOverflowPotential && (
            <div className="shrink-0 px-3 py-1.5 text-[11px] italic text-[var(--color-ink-muted)] text-center border-t border-[var(--color-border)]/40 bg-[var(--color-paper-sunken)]/30">
              {isEn
                ? `← Swipe horizontally for columns · Scroll vertically for all ${item.rows.length} rows →`
                : `← Vuốt ngang để xem các cột · Cuộn dọc để xem đủ ${item.rows.length} hàng dữ liệu →`}
            </div>
          )}
        </div>
      ) : (
        /* Mode 2: Card Mode (Ultra readable, fully scrollable vertically on all screen sizes) */
        <div className="flex-1 min-h-[140px] flex flex-col overflow-hidden">
          <div
            data-scrollable="true"
            tabIndex={0}
            onTouchStart={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
            className="p-3 space-y-2.5 overflow-y-auto flex-1 codex-scroll overscroll-contain select-text"
          >
            {item.rows.map((row, rIdx) => {
              const cells = row.map((c) => (typeof c === 'object' && c !== null ? c.text : String(c ?? '')));
              const firstCell = cells[0]?.trim();
              const secondCell = cells[1]?.trim();
              const primaryTitle = firstCell || secondCell || `${isEn ? 'Item #' : 'Mục #'}${rIdx + 1}`;
              const titleColIdx = firstCell ? 0 : (secondCell ? 1 : -1);

              // Cột thứ 2 chỉ thành huy hiệu ở góc khi mọi hàng đều ngắn, để các thẻ trong cùng bảng giống nhau
              const badge =
                titleColIdx === 0 && (columnMetrics.cols[1]?.maxCellLen ?? 0) <= 12 ? secondCell : '';
              const otherFields: Array<{ label: string; val: string }> = [];

              item.headers.forEach((h, hIdx) => {
                const val = cells[hIdx]?.trim();
                if (val && hIdx !== titleColIdx && (hIdx !== 1 || !badge)) {
                  otherFields.push({ label: h, val });
                }
              });

              return (
                <div
                  key={rIdx}
                  className="p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper-raised)]/90 shadow-2xs space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-reading font-bold text-base text-[var(--color-ink)]">
                      {renderLinkedText(primaryTitle)}
                    </div>
                    {badge && (
                      <span
                        title={item.headers[1] || undefined}
                        className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--color-paper-sunken)] border border-[var(--color-border)]/60 text-[var(--color-ink)] shrink-0"
                      >
                        {renderLinkedText(badge)}
                      </span>
                    )}
                  </div>
                  {otherFields.length > 0 && (
                    <div className="space-y-1.5 pt-1 text-sm">
                      {otherFields.map((f, fIdx) => (
                        <div key={fIdx} className="flex items-baseline gap-2">
                          <span className="text-xs text-[var(--color-ink-muted)] font-medium shrink-0">
                            {f.label}:
                          </span>
                          <span className="text-[var(--color-ink-secondary)] leading-relaxed">
                            {renderLinkedText(f.val)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="shrink-0 px-3 py-1.5 text-[11px] italic text-[var(--color-ink-muted)] text-center border-t border-[var(--color-border)]/40 bg-[var(--color-paper-sunken)]/30">
            {isEn
              ? `↑ Scroll vertically for all ${item.rows.length} cards ↓`
              : `↑ Cuộn dọc để xem đủ ${item.rows.length} thẻ dữ liệu ↓`}
          </div>
        </div>
      )}
      </div>
    </div>
  );
};

export const RecordReaderView: React.FC<RecordReaderViewProps> = ({
  recordId,
  initialAnchor,
  searchQuery,
}) => {
  const {
    strings,
    route,
    navigationDirection,
    navigate,
    goBack,
    settings,
    updateSettings,
    recordsRuntime,
    updateReadingProgress,
    markCurrentRevisionViewed,
    addPositionBookmark,
    removePositionBookmark,
    scriptDraft,
    worldOverlayRecords,
    isCreatorAdmin,
    openMediaViewer,
    showToast,
    markRecentItem,
    identity,
    allAchievements,
  } = useApp();

  // Ghi điển tịch vừa mở vào danh sách "Gần đây" (trang chủ: ô Gần đây và mục mở lại)
  useEffect(() => {
    if (recordId) markRecentItem(recordId);
  }, [recordId, markRecentItem]);

  const overlay = worldOverlayRecords[recordId];
  const baseRecord = recordCatalog[recordId];

  const record = useMemo(() => {
    const validOvTitle =
      overlay?.title &&
      overlay.title.trim().toLowerCase() !== 'điển tịch mới' &&
      overlay.title.trim().toLowerCase() !== 'dien tich moi'
        ? overlay.title
        : '';
    const getDefaultTypeLabel = (cat?: string) => {
      switch (cat) {
        case 'characters':
          return 'OFFICIAL RECORD · CHARACTER';
        case 'places':
          return 'OFFICIAL RECORD · LOCATION';
        case 'items':
          return 'OFFICIAL RECORD · ARTIFACT';
        case 'factions':
          return 'OFFICIAL RECORD · FACTION';
        case 'lore':
          return 'OFFICIAL RECORD · LORE';
        case 'monsters':
        case 'monster':
          return 'OFFICIAL RECORD · MONSTER';
        case 'races':
        case 'race':
          return 'OFFICIAL RECORD · RACE';
        case 'spells':
        case 'spell':
          return 'OFFICIAL RECORD · SPELL';
        case 'classes':
        case 'class':
          return 'OFFICIAL RECORD · CLASS';
        default:
          return 'OFFICIAL RECORD · EXPANSION';
      }
    };
    if (baseRecord) {
      return {
        ...baseRecord,
        title: validOvTitle || baseRecord.title,
        title_en: overlay?.title_en || baseRecord.title_en,
        subtitle: overlay?.subtitle || baseRecord.subtitle,
        subtitle_en: overlay?.subtitle_en || baseRecord.subtitle_en,
        lead: overlay?.lead || baseRecord.lead,
        lead_en: overlay?.lead_en || baseRecord.lead_en,
        typeLabel:
          overlay?.typeLabel ||
          (baseRecord.typeLabel === 'OFFICIAL RECORD'
            ? getDefaultTypeLabel(overlay?.category)
            : baseRecord.typeLabel),
      };
    }
    if (overlay) {
      return {
        id: overlay.recordId,
        title: overlay.title,
        title_en: overlay.title_en,
        subtitle: overlay.subtitle,
        subtitle_en: overlay.subtitle_en,
        typeLabel: overlay.typeLabel || getDefaultTypeLabel(overlay.category),
        aliases: [],
        lead: overlay.lead || '',
        lead_en: overlay.lead_en || '',
        sections: [],
      };
    }
    return Object.values(recordCatalog)[0] || {
      id: '',
      title: '',
      subtitle: '',
      typeLabel: 'OFFICIAL RECORD',
      aliases: [],
      lead: '',
      sections: [],
    };
  }, [baseRecord, overlay]);

  // Reader language state: defaults to settings.languageCode, can be toggled on-the-fly
  const [readerLang, setReaderLang] = useState<'vi' | 'en'>(() => settings.languageCode || 'vi');

  useEffect(() => {
    setReaderLang(settings.languageCode || 'vi');
  }, [settings.languageCode]);

  const recordRelationships = useMemo(
    () => resolveRelationshipsForRecord(record.id, worldOverlayRecords),
    [record.id, worldOverlayRecords]
  );

  const linkableTerms = useMemo(
    () =>
      settings.suggestLinks !== false
        ? buildLinkableRecordTerms(worldOverlayRecords, record.id)
        : [],
    [worldOverlayRecords, record.id, settings.suggestLinks]
  );

  const richDoc = useMemo(() => {
    const baseRich = richRecordCatalog[recordId];
    let mergedSections: RichRecordSection[] = baseRich
      ? [...baseRich.sections]
      : (record.sections || []).map((s) => ({
          id: s.id,
          title: s.title,
          blocks: (s.blocks || []).map((b) => {
            if (b.type === 'paragraph') {
              return {
                kind: 'paragraph' as const,
                text: b.paragraph.fragments
                  .map((f) =>
                    f.type === 'reference' ? `[[${f.reference.id}|${f.text}]]` : f.text
                  )
                  .join(''),
              };
            }
            if (b.type === 'quote') {
              return {
                kind: 'quote' as const,
                text: b.text,
              };
            }
            if (b.type === 'information') {
              return {
                kind: 'infoCard' as const,
                label: b.content.label,
                value: b.content.paragraphs
                  .map((p) =>
                    p.fragments
                      .map((f) =>
                        f.type === 'reference' ? `[[${f.reference.id}|${f.text}]]` : f.text
                      )
                      .join('')
                  )
                  .join('\n'),
              };
            }
            if (b.type === 'relationships') {
              return {
                kind: 'relationships' as const,
                items: b.items.map((it) => ({
                  targetId: it.target.id,
                  name: it.target.title,
                  relation: it.relationship,
                  detail: it.detail || it.target.summary,
                  subtitle: it.target.typeLabel,
                })),
              };
            }
            return {
              kind: 'paragraph' as const,
              text: '',
            };
          }),
        }));

    if (overlay?.sections && overlay.sections.length > 0) {
      const isPartialPatch =
        overlay.sections.some((s) => s.deleted === true || s.operation === 'delete') ||
        (overlay.sections.length === 1 && overlay.sections[0]?.id === 'starkeeper_dialogue');

      if (isPartialPatch) {
        for (const ovSec of overlay.sections) {
          const isSecDeleted = ovSec.deleted === true || ovSec.operation === 'delete';
          const existingIdx = mergedSections.findIndex((s) => s.id === ovSec.id);
          if (isSecDeleted) {
            if (existingIdx >= 0) {
              mergedSections.splice(existingIdx, 1);
            }
            continue;
          }
          if (existingIdx >= 0) {
            mergedSections[existingIdx] = {
              ...mergedSections[existingIdx],
              ...ovSec,
              blocks:
                ovSec.blocks && ovSec.blocks.length > 0
                  ? [...ovSec.blocks]
                  : mergedSections[existingIdx].blocks,
            };
          } else {
            mergedSections.push({
              ...ovSec,
              blocks: [...(ovSec.blocks || [])],
            });
          }
        }
      } else {
        // Full record update from GitHub or editor: replace sections with overlay.sections while inheriting any missing _en fields from baseRich
        const baseSecs = baseRich?.sections || [];
        mergedSections = overlay.sections.map((ovSec, sIdx) => {
          const bSec = baseSecs.find((bs) => bs.id === ovSec.id) || baseSecs[sIdx];
          return {
            ...ovSec,
            ...(bSec?.title_en && !ovSec.title_en ? { title_en: bSec.title_en } : {}),
            blocks: (ovSec.blocks || []).map((blk, bIdx) => {
              const bBlk = bSec?.blocks?.[bIdx] as any;
              if (!bBlk || bBlk.kind !== blk.kind) return blk;
              return {
                ...blk,
                ...(bBlk.text_en && !(blk as any).text_en ? { text_en: bBlk.text_en } : {}),
                ...(bBlk.title_en && !(blk as any).title_en ? { title_en: bBlk.title_en } : {}),
                ...(bBlk.body_en && !(blk as any).body_en ? { body_en: bBlk.body_en } : {}),
                ...(bBlk.label_en && !(blk as any).label_en ? { label_en: bBlk.label_en } : {}),
                ...(bBlk.value_en && !(blk as any).value_en ? { value_en: bBlk.value_en } : {}),
                ...(bBlk.note_en && !(blk as any).note_en ? { note_en: bBlk.note_en } : {}),
                ...(bBlk.caption_en && !(blk as any).caption_en ? { caption_en: bBlk.caption_en } : {}),
              };
            }),
          };
        });
      }
    } else if (!baseRich && mergedSections.length === 0 && overlay) {
      mergedSections = [
        {
          id: 'overview',
          title: 'Ghi chép Điển tịch',
          blocks: [
            {
              kind: 'paragraph' as const,
              text: overlay.summary,
            },
          ],
        },
      ];
    }

    return {
      recordId: record.id,
      meta: baseRich
        ? {
            ...baseRich.meta,
            lastUpdatedLabel: overlay ? `Revision v${overlay.revision}` : baseRich.meta.lastUpdatedLabel,
          }
        : {
            category: record.typeLabel,
            lastUpdatedLabel: overlay ? `Revision v${overlay.revision}` : 'World Data v2',
          },
      sections: mergedSections,
    };
  }, [recordId, record, overlay]);

  const backlinks = useMemo(() => {
    return (scriptDraft.confirmedLinks || [])
      .filter((l) => l.target?.id === record.id)
      .map((l) => ({
        scriptTitle: scriptDraft.title || strings.untitledScript,
        surfaceText: l.surfaceText,
      }));
  }, [scriptDraft.confirmedLinks, scriptDraft.title, record.id, strings.untitledScript]);

  const hasEnTranslation = useMemo(() => {
    if (record?.lead_en && record.lead_en.trim()) return true;
    const secs = richDoc?.sections || [];
    return secs.some((s) => {
      if (s.title_en && s.title_en.trim()) return true;
      return (s.blocks || []).some((b) => {
        if ('text_en' in b && b.text_en && b.text_en.trim()) return true;
        if ('body_en' in b && b.body_en && b.body_en.trim()) return true;
        if ('value_en' in b && b.value_en && b.value_en.trim()) return true;
        return false;
      });
    });
  }, [record, richDoc]);

  const handleSelectLanguage = useCallback((lang: 'vi' | 'en') => {
    if (readerLang === lang) return;
    setReaderLang(lang);
    if (lang === 'en') {
      if (!hasEnTranslation) {
        showToast(
          'English translation for this codex is in preparation. Displaying original Vietnamese record.'
        );
      } else {
        showToast('Switched to English');
      }
    } else {
      showToast('Đã chuyển sang Tiếng Việt');
    }
  }, [readerLang, hasEnTranslation, showToast]);

  const handleSelectReaderMode = useCallback((mode: 'continuous' | 'paginated') => {
    if (settings.readerMode === mode) return;
    updateSettings({ readerMode: mode });
    showToast(
      mode === 'paginated'
        ? strings.t('Đã chuyển sang chế độ chia trang', 'Switched to paginated mode')
        : strings.t('Đã chuyển sang chế độ cuộn liên tục', 'Switched to continuous scroll mode')
    );
  }, [settings.readerMode, updateSettings, showToast, strings]);

  const displayTitle = useMemo(() => {
    if (readerLang === 'en' && record.title_en && record.title_en.trim()) {
      return record.title_en.trim();
    }
    return record.title;
  }, [readerLang, record.title, record.title_en]);

  const displaySubtitle = useMemo(() => {
    if (readerLang === 'en' && record.subtitle_en && record.subtitle_en.trim()) {
      return record.subtitle_en.trim();
    }
    return record.subtitle;
  }, [readerLang, record.subtitle, record.subtitle_en]);

  const displayLead = useMemo(() => {
    if (readerLang === 'en' && record.lead_en && record.lead_en.trim()) {
      return record.lead_en.trim();
    }
    return record.lead;
  }, [readerLang, record.lead, record.lead_en]);

  const isPaginated = settings.readerMode === 'paginated';

  // Titled sections for Table of Contents (Mục lục) - localized section title
  const titledSections = useMemo(() => {
    return richDoc.sections.filter((s) => {
      const t = readerLang === 'en' && s.title_en ? s.title_en : s.title;
      return !s.deleted && typeof t === 'string' && t.trim().length > 0;
    });
  }, [richDoc.sections, readerLang]);

  const [activeSectionId, setActiveSectionId] = useState<string>('');
  const [activeSectionTitle, setActiveSectionTitle] = useState<string>('');
  const [scrollProgress, setScrollProgress] = useState(0);
  const [showSectionIndexModal, setShowSectionIndexModal] = useState(false);
  const [showFontPickerDrawer, setShowFontPickerDrawer] = useState(false);
  const [isFontDrawerClosing, setIsFontDrawerClosing] = useState(false);
  const [showFormatMenu, setShowFormatMenu] = useState(false);
  const [isFormatMenuClosing, setIsFormatMenuClosing] = useState(false);
  const [headerBottom, setHeaderBottom] = useState<number>(48);
  const [activeFontCategory, setActiveFontCategory] = useState<'all' | 'title' | 'dropcap' | 'body'>('all');
  const [showScrollTopBtn, setShowScrollTopBtn] = useState(false);

  // Measure bottom coordinate of the top sticky/fixed reader bar
  useEffect(() => {
    const updateHeaderBottom = () => {
      if (topNavBarRef.current) {
        const rect = topNavBarRef.current.getBoundingClientRect();
        if (rect.bottom > 0) {
          setHeaderBottom(Math.round(rect.bottom));
        }
      }
    };
    updateHeaderBottom();
    const t = setTimeout(updateHeaderBottom, 120);
    window.addEventListener('resize', updateHeaderBottom);
    return () => {
      clearTimeout(t);
      window.removeEventListener('resize', updateHeaderBottom);
    };
  }, []);

  // When clicking "Font chữ" in the format banner:
  // Format banner retracts up, then font drawer slides out from the right
  const handleOpenFontDrawerFromFormat = useCallback(() => {
    setIsFormatMenuClosing(true);
    setTimeout(() => {
      setShowFormatMenu(false);
      setIsFormatMenuClosing(false);
      setIsFontDrawerClosing(false);
      setShowFontPickerDrawer(true);
    }, 150);
  }, []);

  // When closing font drawer:
  // Font drawer slides back in to the right, and format banner slides back down from the top
  const handleCloseFontDrawer = useCallback((reopenFormat: boolean = true) => {
    if (isFontDrawerClosing) return;
    setIsFontDrawerClosing(true);
    setTimeout(() => {
      setShowFontPickerDrawer(false);
      setIsFontDrawerClosing(false);
      if (reopenFormat) {
        setIsFormatMenuClosing(false);
        setShowFormatMenu(true);
      }
    }, 180);
  }, [isFontDrawerClosing]);

  const handleCloseFormatMenu = useCallback(() => {
    setIsFormatMenuClosing(true);
    setTimeout(() => {
      setShowFormatMenu(false);
      setIsFormatMenuClosing(false);
    }, 180);
  }, []);

  const handleToggleFormatMenu = useCallback(() => {
    if (showFontPickerDrawer) {
      handleCloseFontDrawer(false);
    } else if (showFormatMenu) {
      handleCloseFormatMenu();
    } else {
      setIsFormatMenuClosing(false);
      setShowFormatMenu(true);
    }
  }, [showFontPickerDrawer, showFormatMenu, handleCloseFontDrawer, handleCloseFormatMenu]);

  // Close drawers when Escape is pressed
  useEffect(() => {
    if (!showFormatMenu && !showFontPickerDrawer) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showFontPickerDrawer) {
          handleCloseFontDrawer(true);
        } else {
          handleCloseFormatMenu();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showFormatMenu, showFontPickerDrawer, handleCloseFormatMenu, handleCloseFontDrawer]);

  // Paginated Kindle Mode States
  const initialPage = useMemo(() => {
    if (typeof route.savedPage === 'number') return route.savedPage;
    if (
      navigationDirection === 'backward' &&
      typeof recordsRuntime.progress[recordId]?.scrollOffset === 'number'
    ) {
      return recordsRuntime.progress[recordId].scrollOffset;
    }
    return 0;
  }, [route.savedPage, navigationDirection, recordsRuntime.progress, recordId]);

  const [currentPage, setCurrentPage] = useState<number>(initialPage);

  const restoredPageRef = useRef<number | null>(initialPage);

  useEffect(() => {
    restoredPageRef.current =
      typeof route.savedPage === 'number'
        ? route.savedPage
        : navigationDirection === 'backward' &&
            typeof recordsRuntime.progress[recordId]?.scrollOffset === 'number'
          ? recordsRuntime.progress[recordId].scrollOffset
          : null;
  }, [recordId, route.savedPage, navigationDirection, recordsRuntime.progress]);

  const isBookFlipEnabled = settings.pageTurnEffect !== false && !settings.reduceMotion;
  const [pages, setPages] = useState<DocItem[][]>([]);
  const [showControls, setShowControls] = useState<boolean>(true);
  const [isFlipping, setIsFlipping] = useState<boolean>(false);
  const [flipDirection, setFlipDirection] = useState<'forward' | 'backward'>('forward');

  // Book Page Flip Transition on opening record, changing record, or switching mode
  useEffect(() => {
    if (isBookFlipEnabled) {
      setFlipDirection(navigationDirection || 'forward');
      setIsFlipping(true);
      const timer = setTimeout(() => {
        setIsFlipping(false);
      }, 440);
      return () => clearTimeout(timer);
    } else {
      setIsFlipping(false);
    }
  }, [recordId, navigationDirection, isBookFlipEnabled]);

  const [fontSizeOffset, setFontSizeOffset] = useState<number>(0); // -5 to +5
  const fontScale = useMemo(() => Number((1 + fontSizeOffset * 0.1).toFixed(2)), [fontSizeOffset]);
  const [contentBounds, setContentBounds] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });
  const [highlightedItemId, setHighlightedItemId] = useState<string | null>(null);
  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const contentAreaRef = useRef<HTMLDivElement | null>(null);
  const measurerRef = useRef<HTMLDivElement | null>(null);
  const wordMeasurerRef = useRef<HTMLParagraphElement | null>(null);
  const calloutMeasurerRef = useRef<HTMLDivElement | null>(null);
  const calloutTitleMeasurerRef = useRef<HTMLDivElement | null>(null);
  const calloutBodyMeasurerRef = useRef<HTMLParagraphElement | null>(null);
  const topNavBarRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  // Font size classes based on fontSizeOffset (-5 to +5)
  const getFontSizeClass = useCallback(() => {
    if (fontSizeOffset <= -4) return 'text-xs sm:text-sm leading-[1.55]';
    if (fontSizeOffset <= -2) return 'text-sm sm:text-base leading-[1.65]';
    if (fontSizeOffset === -1) return 'text-sm sm:text-base leading-[1.7]';
    if (fontSizeOffset === 1) return 'text-lg sm:text-xl leading-[1.85]';
    if (fontSizeOffset <= 3) return 'text-lg sm:text-xl leading-[1.9]';
    if (fontSizeOffset > 3) return 'text-xl sm:text-2xl leading-[1.95]';
    return 'text-base sm:text-lg leading-[1.8]';
  }, [fontSizeOffset]);

  // Callout title size class - always distinctly larger than callout body text
  const getCalloutTitleSizeClass = useCallback(() => {
    if (fontSizeOffset <= -3) return 'text-base sm:text-lg leading-[1.6] py-0.5';
    if (fontSizeOffset <= -1) return 'text-lg sm:text-xl leading-[1.65] py-0.5';
    if (fontSizeOffset === 1) return 'text-2xl sm:text-3xl leading-[1.7] py-0.5';
    if (fontSizeOffset >= 2) return 'text-2xl sm:text-3xl leading-[1.75] py-0.5';
    return 'text-xl sm:text-2xl leading-[1.7] py-0.5';
  }, [fontSizeOffset]);

  // Clear stale sectionRefs and itemRefs when switching records
  useEffect(() => {
    sectionRefs.current = {};
    itemRefs.current = {};
  }, [recordId]);

  const isRevisionUpdated = recordsRuntime.progress[recordId]?.isUpdated;
  const hasViewedCurrentRevision = recordsRuntime.progress[recordId]?.hasViewedCurrentRevision;

  // Mark revision viewed in persistent state when opened
  useEffect(() => {
    if (isRevisionUpdated && !hasViewedCurrentRevision) {
      markCurrentRevisionViewed(recordId);
    }
  }, [recordId, isRevisionUpdated, hasViewedCurrentRevision]);

  // Convert raw document into atomic items, splitting long paragraphs so they never overflow
  const rawItems = useMemo<DocItem[]>(() => {
    const items: DocItem[] = [];

    // 1. Frontispiece (Title, lead, tags)
    items.push({
      id: 'item-frontispiece',
      type: 'frontispiece',
      title: displayTitle,
      subtitle: displaySubtitle,
      lead: displayLead,
      typeLabel: record.typeLabel,
      hasEnTranslation,
      readerLang,
    });

    // 3. Search chip if arriving from deep link
    if (searchQuery) {
      items.push({ id: 'item-search', type: 'search', query: searchQuery });
    }

    // 4. Script backlinks
    if (backlinks.length > 0) {
      items.push({ id: 'item-backlinks', type: 'backlinks', links: backlinks });
    }

    // 6. Rich document sections
    richDoc.sections.forEach((section) => {
      // Section header (only when section has a non-empty title that doesn't duplicate the record title)
      const secTitle = (readerLang === 'en' && section.title_en && section.title_en.trim())
        ? section.title_en.trim()
        : (section.title || '').trim();
      const cleanSecTitle = secTitle;
      const isDuplicateOrPlaceholder =
        cleanSecTitle.toLowerCase() === (displayTitle || '').trim().toLowerCase() ||
        cleanSecTitle.toLowerCase() === 'điển tịch mới' ||
        cleanSecTitle.toLowerCase() === 'dien tich moi' ||
        /^chương\s+\d+$/i.test(cleanSecTitle);
      if (cleanSecTitle && !isDuplicateOrPlaceholder) {
        items.push({
          id: `sec-head-${section.id}`,
          type: 'section_heading',
          sectionId: section.id,
          title: secTitle,
        });
      }

      // Blocks inside section
      section.blocks.forEach((block, bIdx) => {
        const baseId = `blk-${section.id}-${bIdx}`;
        switch (block.kind) {
          case 'paragraph': {
            const rawParaText = (readerLang === 'en' && block.text_en && block.text_en.trim())
              ? block.text_en.trim()
              : (block.text || '');
            const subParagraphs = String(rawParaText)
              .split(/\n{2,}/)
              .map((p) => p.trim())
              .filter(Boolean);

            subParagraphs.forEach((subText, pIdx) => {
              const pBaseId = `${baseId}-p${pIdx}`;
              // Auto-detect 2-row pipe-separated stat table (e.g. "STR | DEX | CON...\n10 (+0) | 18 (+4)...")
              const nonEmptyLines = subText
                .split('\n')
                .map((l) => l.trim())
                .filter((l) => l && !/^[\s|:-]+$/.test(l));
              if (
                nonEmptyLines.length === 2 &&
                nonEmptyLines[0].includes('|') &&
                nonEmptyLines[1].includes('|')
              ) {
                const stripOuterPipes = (s: string) => s.replace(/^\||\|$/g, '').trim();
                const headers = stripOuterPipes(nonEmptyLines[0])
                  .split('|')
                  .map((h) => h.trim());
                const vals = stripOuterPipes(nonEmptyLines[1])
                  .split('|')
                  .map((v) => v.trim());
                if (headers.length >= 2 && headers.length === vals.length) {
                  items.push({
                    id: pBaseId,
                    type: 'stats',
                    items: headers.map((h, i) => ({ label: h, value: vals[i] })),
                    sectionId: section.id,
                  });
                  return;
                }
              }

              // Normalize single-newline breaks: merge standalone bold/italic lead-in lines (e.g. "**Death Burn.**\nKhi...") with the next line, and split remaining single newlines into logical sub-blocks
              const rawLines = subText
                .split('\n')
                .map((l) => l.trim())
                .filter(Boolean);
              const logicalParagraphs: string[] = [];
              for (let lIdx = 0; lIdx < rawLines.length; lIdx++) {
                const cur = rawLines[lIdx];
                const isStandaloneBoldHeader = /^\*{1,3}[^*\n]+\*{1,3}$/.test(cur);
                if (isStandaloneBoldHeader && lIdx + 1 < rawLines.length) {
                  logicalParagraphs.push(`${cur} ${rawLines[lIdx + 1]}`);
                  lIdx += 1;
                } else {
                  logicalParagraphs.push(cur);
                }
              }

              logicalParagraphs.forEach((paraText, lpIdx) => {
                const lpBaseId = `${pBaseId}-l${lpIdx}`;
                items.push({
                  id: lpBaseId,
                  type: 'paragraph',
                  text: paraText,
                  sectionId: section.id,
                });
              });
            });
            break;
          }
          case 'flavor': {
            const rawFlavorText = (readerLang === 'en' && block.text_en && block.text_en.trim())
              ? block.text_en.trim()
              : block.text;
            items.push({
              id: baseId,
              type: 'flavor',
              text: rawFlavorText,
              sectionId: section.id,
            });
            break;
          }
          case 'quote': {
            const rawQuoteText = (readerLang === 'en' && block.text_en && block.text_en.trim())
              ? block.text_en.trim()
              : block.text;
            const rawAttribution = (readerLang === 'en' && block.attribution_en && block.attribution_en.trim())
              ? block.attribution_en.trim()
              : ('attribution' in block ? block.attribution : undefined);
            items.push({
              id: baseId,
              type: 'quote',
              text: rawQuoteText,
              attribution: rawAttribution,
              sectionId: section.id,
            });
            break;
          }
          case 'infoCard': {
            const rawLabel = (readerLang === 'en' && block.label_en && block.label_en.trim())
              ? block.label_en.trim()
              : block.label;
            const rawValue = (readerLang === 'en' && block.value_en && block.value_en.trim())
              ? block.value_en.trim()
              : block.value;
            const rawNote = (readerLang === 'en' && block.note_en && block.note_en.trim())
              ? block.note_en.trim()
              : ('note' in block ? block.note : undefined);
            items.push({
              id: baseId,
              type: 'infoCard',
              label: rawLabel,
              value: rawValue,
              note: rawNote,
              sectionId: section.id,
            });
            break;
          }
          case 'callout': {
            const rawTitle = (readerLang === 'en' && block.title_en && block.title_en.trim())
              ? block.title_en.trim()
              : block.title;
            const rawBody = (readerLang === 'en' && block.body_en && block.body_en.trim())
              ? block.body_en.trim()
              : (block.body || (block as any).text || '');
            items.push({
              id: baseId,
              type: 'callout',
              title: rawTitle,
              body: rawBody,
              sectionId: section.id,
            });
            break;
          }
          case 'image': {
            const rawImgUrl = String(
              block.url || (block as any).src || (block as any).assetPath || ''
            ).trim();
            const imgUrl = getFrameUrl(rawImgUrl);
            if (imgUrl) {
              const defaultCap = String(block.text || block.caption || '').trim();
              const rawCap = (readerLang === 'en' && block.caption_en && block.caption_en.trim())
                ? block.caption_en.trim()
                : defaultCap;
              const isDupCap =
                !rawCap ||
                rawCap.toLowerCase() === (displayTitle || '').trim().toLowerCase() ||
                rawCap.toLowerCase() === 'điển tịch mới' ||
                rawCap.toLowerCase() === 'dien tich moi';
              items.push({
                id: baseId,
                type: 'image',
                url: imgUrl,
                caption: isDupCap ? undefined : rawCap,
                sectionId: section.id,
              });
            }
            break;
          }
          case 'stats': {
            const rawStatItems = Array.isArray((block as any).items)
              ? (block as any).items
              : (block as any).stats && typeof (block as any).stats === 'object'
              ? Object.entries((block as any).stats).map(([label, value]) => ({
                  label: String(label).trim(),
                  value: String(value ?? '').trim(),
                }))
              : [];
            if (rawStatItems.length > 0) {
              items.push({
                id: baseId,
                type: 'stats',
                items: rawStatItems,
                sectionId: section.id,
              });
            }
            break;
          }
          case 'table': {
            const useEn = readerLang === 'en';
            // Ô tiếng Anh để trống thì dùng ô tiếng Việt
            const pickEn = (vi: string[], en?: string[]) =>
              useEn && en ? vi.map((cell, i) => en[i]?.trim() || cell) : vi;
            const rawHeaders = Array.isArray(block.headers) ? pickEn(block.headers, block.headers_en) : [];
            const rawRows = Array.isArray(block.rows)
              ? block.rows.map((row, i) => pickEn(row, block.rows_en?.[i]))
              : [];
            items.push({
              id: baseId,
              type: 'table',
              title: (useEn && block.title_en?.trim()) || block.title,
              caption: (useEn && block.caption_en?.trim()) || block.caption,
              headers: rawHeaders,
              rows: rawRows,
              sectionId: section.id,
            });
            break;
          }
          case 'divider':
            items.push({ id: baseId, type: 'divider', sectionId: section.id });
            break;
          case 'relationships':
            items.push({
              id: baseId,
              type: 'relationships',
              items: block.items,
              sectionId: section.id,
            });
            break;
          case 'related':
            items.push({
              id: baseId,
              type: 'related',
              items: block.items,
              sectionId: section.id,
            });
            break;
        }
      });
    });

    return items;
  }, [
    displayTitle,
    displaySubtitle,
    displayLead,
    record.typeLabel,
    richDoc.sections,
    searchQuery,
    overlay,
    backlinks,
    readerLang,
    hasEnTranslation,
  ]);

  // Identify the very first opening paragraph of the record for the Illuminated Drop Cap
  const firstParagraphId = useMemo(() => {
    const firstPara = rawItems.find(
      (it) => it.type === 'paragraph' && it.text && it.text.trim().length >= 40
    );
    return firstPara?.id || '';
  }, [rawItems]);

  // Measure contentArea bounds using ResizeObserver
  useEffect(() => {
    if (!isPaginated) return;

    const measureArea = () => {
      if (!contentAreaRef.current) return;
      const rect = contentAreaRef.current.getBoundingClientRect();
      const w = Math.floor(rect.width);
      const h = Math.floor(rect.height);
      if (w > 0 && h > 0) {
        setContentBounds((prev) => {
          if (prev.width === w && prev.height === h) return prev;
          return { width: w, height: h };
        });
      }
    };

    measureArea();

    const ro = new ResizeObserver(measureArea);
    if (contentAreaRef.current) {
      ro.observe(contentAreaRef.current);
    }

    const t = setTimeout(measureArea, 200);

    return () => {
      ro.disconnect();
      clearTimeout(t);
    };
  }, [isPaginated]);

  // Dynamic Pagination Computation: groups items into pages based on measured DOM heights, splitting paragraphs by words when needed
  const computePagination = useCallback(() => {
    if (!isPaginated || !measurerRef.current || contentBounds.height <= 0 || contentBounds.width <= 0) return;

    const children = measurerRef.current.children;
    const itemHeights: number[] = [];

    for (let i = 0; i < children.length; i++) {
      const child = children[i] as HTMLElement;
      const style = window.getComputedStyle(child);
      const mb = parseFloat(style.marginBottom || '0') || 0;
      const mt = parseFloat(style.marginTop || '0') || 0;
      itemHeights.push(Math.ceil(child.offsetHeight + mb + mt));
    }

    // Available height for items inside page node (leaving space for bottom running footer and natural margins)
    const targetH = Math.max(180, contentBounds.height - 32);

    // Helper to measure a paragraph text's rendered height (including paragraph margin-bottom)
    const measureParagraphHeight = (text: string): number => {
      if (!wordMeasurerRef.current) return 32;
      const html = text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*]+)\*/g, '<em>$1</em>')
        .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, '$2 || $1');
      wordMeasurerRef.current.innerHTML = html;
      const h = Math.ceil(wordMeasurerRef.current.offsetHeight + 12);
      return h;
    };

    // Helper to measure a callout block's rendered height (including padding, title, and margins)
    const measureCalloutHeight = (
      title: string | undefined,
      body: string,
      isContinuation?: boolean
    ): number => {
      if (!calloutMeasurerRef.current || !calloutBodyMeasurerRef.current) return 40;

      if (calloutTitleMeasurerRef.current) {
        if (title) {
          calloutTitleMeasurerRef.current.style.display = 'block';
          calloutTitleMeasurerRef.current.textContent = isContinuation
            ? `${title} (${strings.t('tiếp', 'cont.')})`
            : title;
        } else if (isContinuation) {
          calloutTitleMeasurerRef.current.style.display = 'block';
          calloutTitleMeasurerRef.current.textContent = `⤹ ${strings.t('Khối ghi chú (tiếp theo)', 'Callout (continued)')}`;
        } else {
          calloutTitleMeasurerRef.current.style.display = 'none';
          calloutTitleMeasurerRef.current.textContent = '';
        }
      }

      const html = body
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*]+)\*/g, '<em>$1</em>')
        .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, '$2 || $1')
        .replace(/\n/g, '<br/>');

      calloutBodyMeasurerRef.current.innerHTML = html;
      const style = window.getComputedStyle(calloutMeasurerRef.current);
      const mt = parseFloat(style.marginTop || '0') || 14;
      const mb = parseFloat(style.marginBottom || '0') || 14;
      return Math.ceil(calloutMeasurerRef.current.offsetHeight + mt + mb);
    };

    const calculatedPages: DocItem[][] = [];
    let curPage: DocItem[] = [];
    let curHeight = 0;

    for (let i = 0; i < rawItems.length; i++) {
      const item = rawItems[i];
      const h = itemHeights[i] || 48;

      // Don't orphan a section heading near the bottom of a page
      if (item.type === 'section_heading') {
        if (curHeight > targetH * 0.7 && curPage.length > 0) {
          calculatedPages.push(curPage);
          curPage = [item];
          curHeight = h;
          continue;
        }
        if (curHeight + h <= targetH || curPage.length === 0) {
          curPage.push(item);
          curHeight += h;
        } else {
          calculatedPages.push(curPage);
          curPage = [item];
          curHeight = h;
        }
        continue;
      }

      // -------------------------------------------------------------
      // CALLOUT: Word-level pagination & splitting across pages
      // -------------------------------------------------------------
      if (item.type === 'callout') {
        // If the entire callout fits completely in the remaining space of current page:
        if (curHeight + h <= targetH) {
          curPage.push(item);
          curHeight += h;
          continue;
        }

        // If the entire callout fits on a fresh page (h <= targetH),
        // and there is only a little space left on current page (< 130px),
        // cleanly move the whole callout to a new page to avoid awkward breaks:
        if (curPage.length > 0 && h <= targetH && (targetH - curHeight) < 130) {
          calculatedPages.push(curPage);
          curPage = [item];
          curHeight = h;
          continue;
        }

        // Otherwise, split the callout body across pages:
        let remainingBody = (item.body || '').trim();
        if (!remainingBody) {
          if (curHeight + h <= targetH || curPage.length === 0) {
            curPage.push(item);
            curHeight += h;
          } else {
            calculatedPages.push(curPage);
            curPage = [item];
            curHeight = h;
          }
          continue;
        }

        let currentTitle: string | undefined = item.title;
        let isCont = false;
        let calloutSubIdx = 0;

        while (remainingBody.length > 0) {
          const measuredTotalH = measureCalloutHeight(currentTitle, remainingBody, isCont);

          if (curHeight + measuredTotalH <= targetH) {
            curPage.push({
              id: calloutSubIdx === 0 ? item.id : `${item.id}-c${calloutSubIdx++}`,
              type: 'callout',
              title: currentTitle,
              body: remainingBody,
              sectionId: item.sectionId,
              isContinuation: isCont,
            });
            curHeight += measuredTotalH;
            break;
          }

          let availableH = targetH - curHeight;

          // If available space on current page is too small (< 75px) for callout box + content,
          // wrap to fresh page:
          if (availableH < 75 && curPage.length > 0) {
            calculatedPages.push(curPage);
            curPage = [];
            curHeight = 0;
            availableH = targetH;
          }

          const words = tokenizeIntoWordTokens(remainingBody);

          if (words.length <= 1) {
            if (curHeight + measuredTotalH <= targetH || curPage.length === 0) {
              curPage.push({
                id: calloutSubIdx === 0 ? item.id : `${item.id}-c${calloutSubIdx++}`,
                type: 'callout',
                title: currentTitle,
                body: remainingBody,
                sectionId: item.sectionId,
                isContinuation: isCont,
              });
              curHeight += measuredTotalH;
            } else {
              calculatedPages.push(curPage);
              curPage = [
                {
                  id: calloutSubIdx === 0 ? item.id : `${item.id}-c${calloutSubIdx++}`,
                  type: 'callout',
                  title: currentTitle,
                  body: remainingBody,
                  sectionId: item.sectionId,
                  isContinuation: isCont,
                },
              ];
              curHeight = measuredTotalH;
            }
            break;
          }

          let low = 1;
          let high = words.length;
          let fitCount = 0;

          while (low <= high) {
            const mid = Math.floor((low + high) / 2);
            const candidateSlice = words.slice(0, mid).join(' ');
            const candidateH = measureCalloutHeight(currentTitle, candidateSlice, isCont);

            if (candidateH <= availableH) {
              fitCount = mid;
              low = mid + 1;
            } else {
              high = mid - 1;
            }
          }

          if (fitCount >= words.length) {
            curPage.push({
              id: calloutSubIdx === 0 ? item.id : `${item.id}-c${calloutSubIdx++}`,
              type: 'callout',
              title: currentTitle,
              body: remainingBody,
              sectionId: item.sectionId,
              isContinuation: isCont,
            });
            curHeight += measuredTotalH;
            break;
          }

          if (fitCount === 0) {
            if (curPage.length > 0) {
              calculatedPages.push(curPage);
              curPage = [];
              curHeight = 0;
              continue;
            } else {
              fitCount = 1;
            }
          }

          while (
            fitCount > 1 &&
            fitCount < words.length &&
            /^[.,!?:;…”"’')\]—–]+$/.test(words[fitCount])
          ) {
            fitCount--;
          }

          while (fitCount > 1 && /[(“"‘'\[{]+$/.test(words[fitCount - 1])) {
            fitCount--;
          }

          const slice1 = words.slice(0, fitCount).join(' ');
          const slice2 = words.slice(fitCount).join(' ');

          const { text1, text2 } = balanceMarkdownAcrossSplit(slice1, slice2);
          const chunkH = measureCalloutHeight(currentTitle, text1, isCont);

          curPage.push({
            id: `${item.id}-c${calloutSubIdx++}`,
            type: 'callout',
            title: currentTitle,
            body: text1,
            sectionId: item.sectionId,
            isContinuation: isCont,
          });
          curHeight += chunkH;

          calculatedPages.push(curPage);
          curPage = [];
          curHeight = 0;
          remainingBody = text2.trim();
          isCont = true;
          currentTitle = item.title;
        }
        continue;
      }

      // -------------------------------------------------------------
      // TABLE: Calculate table size to fit page without splitting across pages
      // -------------------------------------------------------------
      if (item.type === 'table') {
        const availableH = targetH - curHeight;
        // Keep table on current page if:
        // 1. Whole table fits within available space (h <= availableH)
        // 2. OR current page only has a section heading / little content (curHeight <= 80) and remaining space is ample (availableH >= 200)
        // Otherwise, start table on a fresh page so it has full height without awkward squishing.
        const canFitOnCurrentPage =
          curPage.length > 0 &&
          (h <= availableH || (curHeight <= 80 && availableH >= 200));

        if (canFitOnCurrentPage) {
          curPage.push(item);
          curHeight += Math.min(h, availableH);
        } else {
          if (curPage.length > 0) {
            calculatedPages.push(curPage);
            curPage = [];
            curHeight = 0;
          }
          curPage.push(item);
          curHeight = Math.min(h, targetH);
        }
        continue;
      }

      // If it's not a paragraph: place on current page if it fits, else new page
      if (item.type !== 'paragraph') {
        if (curHeight + h <= targetH || curPage.length === 0) {
          curPage.push(item);
          curHeight += h;
        } else {
          calculatedPages.push(curPage);
          curPage = [item];
          curHeight = h;
        }
        continue;
      }

      // -------------------------------------------------------------
      // PARAGRAPH: Word-level pagination (Chia linh hoạt theo từng từ)
      // -------------------------------------------------------------
      let remainingText = (item.text || '').trim();
      if (!remainingText) continue;

      let subPartIdx = 0;

      while (remainingText.length > 0) {
        const measuredTotalH = measureParagraphHeight(remainingText);

        // If the entire remaining paragraph fits in the available space of current page
        if (curHeight + measuredTotalH <= targetH) {
          curPage.push({
            id: subPartIdx === 0 ? item.id : `${item.id}-w${subPartIdx++}`,
            type: 'paragraph',
            text: remainingText,
            sectionId: item.sectionId,
          });
          curHeight += measuredTotalH;
          break; // Fully placed!
        }

        // Paragraph does not fit completely in remaining space.
        let availableH = targetH - curHeight;

        // If available space on current page is too small for even 1 line of text (~24px),
        // and current page already has content, wrap to a fresh page!
        if (availableH < 24 && curPage.length > 0) {
          calculatedPages.push(curPage);
          curPage = [];
          curHeight = 0;
          availableH = targetH;
        }

        // Tokenize remaining text into words, strictly keeping punctuation attached to the preceding word
        const words = tokenizeIntoWordTokens(remainingText);

        if (words.length <= 1) {
          // Only 1 word left
          if (curHeight + measuredTotalH <= targetH || curPage.length === 0) {
            curPage.push({
              id: subPartIdx === 0 ? item.id : `${item.id}-w${subPartIdx++}`,
              type: 'paragraph',
              text: remainingText,
              sectionId: item.sectionId,
            });
            curHeight += measuredTotalH;
          } else {
            calculatedPages.push(curPage);
            curPage = [
              {
                id: subPartIdx === 0 ? item.id : `${item.id}-w${subPartIdx++}`,
                type: 'paragraph',
                text: remainingText,
                sectionId: item.sectionId,
              },
            ];
            curHeight = measuredTotalH;
          }
          break;
        }

        // Binary search for the maximum number of words [1 .. words.length] that fit within availableH
        let low = 1;
        let high = words.length;
        let fitCount = 0;

        while (low <= high) {
          const mid = Math.floor((low + high) / 2);
          const candidateSlice = words.slice(0, mid).join(' ');
          const candidateH = measureParagraphHeight(candidateSlice);

          if (candidateH <= availableH) {
            fitCount = mid;
            low = mid + 1; // Try to fit more words to fully fill the page
          } else {
            high = mid - 1; // Exceeded available height, try fewer words
          }
        }

        // If fitCount equals all words, whole paragraph fits:
        if (fitCount >= words.length) {
          curPage.push({
            id: subPartIdx === 0 ? item.id : `${item.id}-w${subPartIdx++}`,
            type: 'paragraph',
            text: remainingText,
            sectionId: item.sectionId,
          });
          curHeight += measuredTotalH;
          break;
        }

        // If fitCount is 0 (even 1 word didn't fit in remaining space)
        if (fitCount === 0) {
          if (curPage.length > 0) {
            // Push current page and start on a fresh page with full targetH
            calculatedPages.push(curPage);
            curPage = [];
            curHeight = 0;
            continue; // Re-evaluate on fresh page
          } else {
            // Fresh page, take at least 1 word
            fitCount = 1;
          }
        }

        // Ensure punctuation safety: never cut immediately before a lone punctuation token
        while (
          fitCount > 1 &&
          fitCount < words.length &&
          /^[.,!?:;…”"’')\]—–]+$/.test(words[fitCount])
        ) {
          fitCount--;
        }

        // Ensure opening quote/bracket safety: never leave opening delimiter at the end of page
        while (fitCount > 1 && /[(“"‘'\[{]+$/.test(words[fitCount - 1])) {
          fitCount--;
        }

        const slice1 = words.slice(0, fitCount).join(' ');
        const slice2 = words.slice(fitCount).join(' ');

        // Balance Markdown tags across the split point (auto-closing & re-opening **, *, ***)
        const { text1, text2 } = balanceMarkdownAcrossSplit(slice1, slice2);
        const chunkH = measureParagraphHeight(text1);

        curPage.push({
          id: `${item.id}-w${subPartIdx++}`,
          type: 'paragraph',
          text: text1,
          sectionId: item.sectionId,
        });
        curHeight += chunkH;

        // Current page is now filled up to capacity, push it and start next page for remaining text
        calculatedPages.push(curPage);
        curPage = [];
        curHeight = 0;

        remainingText = text2.trim();
      }
    }

    if (curPage.length > 0) {
      calculatedPages.push(curPage);
    }

    const finalPages = calculatedPages.length > 0 ? calculatedPages : [rawItems];
    setPages((prevPages) => {
      if (prevPages.length === finalPages.length) {
        const isIdentical = prevPages.every((page, pIdx) => {
          const targetP = finalPages[pIdx];
          if (page.length !== targetP.length) return false;
          return page.every((it, itIdx) => {
            const tIt = targetP[itIdx];
            if (it.id !== tIt.id || it.type !== tIt.type) return false;
            if (it.type === 'paragraph' && tIt.type === 'paragraph') {
              return it.text === tIt.text;
            }
            if (it.type === 'frontispiece' && tIt.type === 'frontispiece') {
              return (
                it.title === tIt.title &&
                it.subtitle === tIt.subtitle &&
                it.lead === tIt.lead &&
                it.readerLang === tIt.readerLang &&
                it.hasEnTranslation === tIt.hasEnTranslation
              );
            }
            if (it.type === 'section_heading' && tIt.type === 'section_heading') {
              return it.title === tIt.title;
            }
            if (it.type === 'callout' && tIt.type === 'callout') {
              return it.title === tIt.title && it.body === tIt.body;
            }
            if (it.type === 'infoCard' && tIt.type === 'infoCard') {
              return it.label === tIt.label && it.value === tIt.value;
            }
            return true;
          });
        });
        if (isIdentical) return prevPages;
      }
      return finalPages;
    });

    if (restoredPageRef.current !== null && restoredPageRef.current >= 0) {
      const pageToRestore = restoredPageRef.current;
      restoredPageRef.current = null;
      setCurrentPage(Math.min(pageToRestore, Math.max(0, finalPages.length - 1)));
    } else {
      setCurrentPage((prev) => Math.min(prev, Math.max(0, finalPages.length - 1)));
    }
  }, [isPaginated, contentBounds.height, contentBounds.width, rawItems, getFontSizeClass, fontScale, fontSizeOffset]);

  // Trigger pagination re-calculation on bound changes, font changes, or fonts loaded
  useEffect(() => {
    if (!isPaginated) return;

    computePagination();

    if (document.fonts?.ready) {
      document.fonts.ready.then(computePagination);
    }

    const timer = setTimeout(computePagination, 250);
    return () => clearTimeout(timer);
  }, [
    isPaginated,
    computePagination,
    fontSizeOffset,
    settings.readerTitleFont,
    settings.readerDropcapFont,
    settings.readerBodyFont,
    contentBounds.width,
    contentBounds.height,
  ]);

  const totalPages = Math.max(1, pages.length);

  // Update active section and reading progress when page changes in Kindle mode
  useEffect(() => {
    if (!isPaginated || pages.length === 0) return;

    let secId = '';

    // Find the latest section ID present on this page or preceding pages
    for (let p = currentPage; p >= 0 && !secId; p--) {
      const pageList = pages[p] || [];
      for (let i = pageList.length - 1; i >= 0; i--) {
        const it = pageList[i];
        if ('sectionId' in it && it.sectionId) {
          secId = it.sectionId;
          break;
        }
      }
    }

    if (!secId && richDoc.sections[0]) {
      secId = richDoc.sections[0].id;
    }

    let calculatedTitle = record.title;
    if (secId) {
      setActiveSectionId((prev) => (prev !== secId ? secId : prev));
      const secObj = richDoc.sections.find((s) => s.id === secId);
      if (secObj) {
        calculatedTitle = strings.recordSectionTitle(secObj.title);
        setActiveSectionTitle((prev) => (prev !== calculatedTitle ? calculatedTitle : prev));
      }
    }

    const progressRatio = totalPages > 1 ? (currentPage + 1) / totalPages : 1;
    setScrollProgress((prev) => (Math.abs(prev - progressRatio) > 0.001 ? progressRatio : prev));

    if (secId) {
      updateReadingProgress(record.id, secId, calculatedTitle, currentPage);
    }
  }, [
    currentPage,
    pages,
    isPaginated,
    totalPages,
    record.id,
    record.title,
    richDoc.sections,
    strings,
    updateReadingProgress,
  ]);

  // Helper to scroll to a section or specific item inside the continuous scroll container
  const scrollToSectionInContainer = useCallback((secId: string, itemId?: string | null) => {
    const targetEl = (itemId && itemRefs.current[itemId]) || sectionRefs.current[secId];
    const container = scrollContainerRef.current;
    if (targetEl && container) {
      const containerRect = container.getBoundingClientRect();
      const targetRect = targetEl.getBoundingClientRect();
      const nextTop = container.scrollTop + (targetRect.top - containerRect.top) - 24;
      container.scrollTo({ top: Math.max(0, nextTop), behavior: 'smooth' });
    } else if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  // Helper to find the single best matching atomic DocItem for search highlight (avoiding multiple overlapping frames)
  const findBestMatchingItemId = useCallback(
    (itemsList: DocItem[], targetSecId?: string, queryStr?: string): string | null => {
      const cleanMarkup = (raw: string) =>
        (raw || '')
          .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
          .replace(/\[\[([^\]]+)\]\]/g, '$1')
          .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
          .replace(/\*+/g, '')
          .replace(/\s+/g, ' ')
          .trim()
          .toLowerCase();

      const extractItemText = (it: DocItem): string => {
        switch (it.type) {
          case 'paragraph':
          case 'flavor':
            return cleanMarkup(it.text);
          case 'quote':
            return cleanMarkup(`${it.text} ${it.attribution || ''}`);
          case 'infoCard':
            return cleanMarkup(`${it.label} ${it.value} ${it.note || ''}`);
          case 'callout':
            return cleanMarkup(`${it.title || ''} ${it.body}`);
          case 'stats':
            return cleanMarkup(it.items.map((s) => `${s.label} ${s.value}`).join(' '));
          case 'table':
            return cleanMarkup(
              `${it.title || ''} ${it.caption || ''} ${it.headers.join(' ')} ${it.rows
                .map((r) =>
                  r
                    .map((c) => (typeof c === 'object' && c !== null ? c.text : String(c ?? '')))
                    .join(' ')
                )
                .join(' ')}`
            );
          case 'relationships':
            return cleanMarkup(
              it.items.map((r) => `${r.name} ${r.relation} ${r.detail || ''}`).join(' ')
            );
          case 'related':
            return cleanMarkup(it.items.map((r) => `${r.title} ${r.subtitle}`).join(' '));
          case 'overlay':
            return cleanMarkup(it.summary);
          case 'frontispiece':
            return cleanMarkup(`${it.title} ${it.subtitle} ${it.lead}`);
          case 'section_heading':
            return cleanMarkup(`${it.title} ${strings.recordSectionTitle(it.title)}`);
          default:
            return '';
        }
      };

      const q = (queryStr || '').trim().toLowerCase();
      if (q) {
        const keywords = q.split(/\s+/).filter(Boolean);
        let bestId: string | null = null;
        let bestScore = 0;

        for (const it of itemsList) {
          if (
            it.type === 'hero' ||
            it.type === 'search' ||
            it.type === 'divider' ||
            it.type === 'backlinks'
          ) {
            continue;
          }
          const txt = extractItemText(it);
          if (!txt) continue;

          let score = 0;
          if (txt.includes(q)) {
            score = 200;
          } else if (keywords.length > 1 && keywords.every((k) => txt.includes(k))) {
            score = 120;
          } else {
            const matchedCount = keywords.filter((k) => txt.includes(k)).length;
            if (matchedCount > 0) {
              score = matchedCount * 30;
            }
          }

          if (score > 0) {
            // Strongly prefer content blocks over section headings / frontispiece
            if (it.type !== 'section_heading' && it.type !== 'frontispiece') {
              score += 500;
            }
            // Prefer items inside the target section if specified
            if (targetSecId && 'sectionId' in it && it.sectionId === targetSecId) {
              score += 1000;
            }
            if (score > bestScore) {
              bestScore = score;
              bestId = it.id;
            }
          }
        }

        if (bestId) return bestId;
      }

      if (targetSecId) {
        const firstContentInSec = itemsList.find(
          (it) =>
            'sectionId' in it &&
            it.sectionId === targetSecId &&
            it.type !== 'section_heading' &&
            it.type !== 'divider'
        );
        if (firstContentInSec) return firstContentInSec.id;

        const firstInSec = itemsList.find(
          (it) => 'sectionId' in it && it.sectionId === targetSecId
        );
        if (firstInSec) return firstInSec.id;
      }

      return null;
    },
    [strings]
  );

  // Resolve target section anchor from initialAnchor or searchQuery
  const resolvedAnchor = useMemo(() => {
    // Quay lại trang đang đọc: về đúng chỗ vừa rời đi, không nhảy lại mục lúc mới mở
    if (initialAnchor) return route.scrollPosition === undefined ? initialAnchor : undefined;
    if (!searchQuery || !searchQuery.trim()) return undefined;
    const q = searchQuery.trim().toLowerCase();
    const keywords = q.split(/\s+/).filter(Boolean);

    for (const sec of richDoc.sections) {
      if (sec.deleted) continue;
      const titleLower = (sec.title || '').toLowerCase();
      const textLower = extractTextFromSection(sec).toLowerCase();
      if (titleLower.includes(q) || textLower.includes(q)) {
        return sec.id;
      }
    }
    for (const sec of richDoc.sections) {
      if (sec.deleted) continue;
      const textLower = extractTextFromSection(sec).toLowerCase();
      if (keywords.some((k) => textLower.includes(k))) {
        return sec.id;
      }
    }
    return undefined;
  }, [initialAnchor, route.scrollPosition, searchQuery, richDoc.sections]);

  // One-time continuous scroll restoration on record load (mount or recordId change)
  const lastRestoredRecordIdRef = useRef<string>('');

  useEffect(() => {
    if (isPaginated || resolvedAnchor) return;
    if (lastRestoredRecordIdRef.current === recordId) return;
    lastRestoredRecordIdRef.current = recordId;

    const isNavigatingBack = navigationDirection === 'backward';
    const savedPos = route.scrollPosition;
    const progressOffset = recordsRuntime.progress[recordId]?.scrollOffset;

    let targetScroll = 0;
    if (typeof savedPos === 'number' && savedPos > 0) {
      targetScroll = savedPos;
    } else if (isNavigatingBack && typeof progressOffset === 'number' && progressOffset > 0) {
      targetScroll = progressOffset;
    }

    if (targetScroll > 0) {
      const container = scrollContainerRef.current;
      if (container) {
        container.scrollTop = targetScroll;
      }
      const timer = setTimeout(() => {
        if (
          scrollContainerRef.current &&
          scrollContainerRef.current.scrollTop === 0 &&
          targetScroll > 0
        ) {
          scrollContainerRef.current.scrollTop = targetScroll;
        }
      }, 100);
      setShowScrollTopBtn(targetScroll > 160);
      return () => clearTimeout(timer);
    } else {
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'auto' });
      setShowScrollTopBtn(false);
    }
  }, [recordId, isPaginated, resolvedAnchor, route.scrollPosition, navigationDirection]);

  // Jump to resolved anchor / matched search block if specified
  useEffect(() => {
    if (!resolvedAnchor && (!searchQuery || !searchQuery.trim())) return;

    if (isPaginated && pages.length > 0) {
      const flatPageItems = pages.flat();
      const matchedItemId = findBestMatchingItemId(flatPageItems, resolvedAnchor, searchQuery);
      let targetPage = -1;
      if (matchedItemId) {
        targetPage = pages.findIndex((p) => p.some((it) => it.id === matchedItemId));
      }
      if (targetPage < 0 && resolvedAnchor) {
        targetPage = pages.findIndex((p) =>
          p.some((it) => 'sectionId' in it && it.sectionId === resolvedAnchor)
        );
      }
      if (targetPage >= 0) {
        setCurrentPage(targetPage);
        setHighlightedItemId(matchedItemId);
        const t = setTimeout(() => setHighlightedItemId(null), 3500);
        return () => clearTimeout(t);
      }
    } else if (!isPaginated) {
      const matchedItemId = findBestMatchingItemId(rawItems, resolvedAnchor, searchQuery);
      setHighlightedItemId(matchedItemId);
      const timer = setTimeout(() => setHighlightedItemId(null), 3500);

      const tryScroll = () => {
        scrollToSectionInContainer(resolvedAnchor || '', matchedItemId);
      };

      const t1 = setTimeout(tryScroll, 120);
      const t2 = setTimeout(tryScroll, 380);
      const t3 = setTimeout(tryScroll, 750);

      return () => {
        clearTimeout(timer);
        clearTimeout(t1);
        clearTimeout(t2);
        clearTimeout(t3);
      };
    }
  }, [
    resolvedAnchor,
    searchQuery,
    isPaginated,
    pages,
    rawItems,
    findBestMatchingItemId,
    scrollToSectionInContainer,
  ]);

  // Continuous mode scroll handler (works uniformly across Mobile, Tablet, and Desktop)
  const handleContinuousScroll = useCallback(() => {
    if (isPaginated) return;

    const container = scrollContainerRef.current;
    const scrollTop = container
      ? container.scrollTop
      : window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
    const docHeight = container
      ? container.scrollHeight - container.clientHeight
      : document.documentElement.scrollHeight - window.innerHeight;
    const progress = docHeight > 0 ? Math.min(1, Math.max(0, scrollTop / docHeight)) : 0;
    setScrollProgress((prev) => (Math.abs(prev - progress) > 0.005 ? progress : prev));

    const shouldShow = scrollTop > 160;
    setShowScrollTopBtn((prev) => (prev !== shouldShow ? shouldShow : prev));

    const containerTop = container ? container.getBoundingClientRect().top : 0;
    let currentSecId = '';
    let currentSecTitle = '';
    for (const section of richDoc.sections) {
      const el = sectionRefs.current[section.id];
      if (el) {
        const rect = el.getBoundingClientRect();
        if (rect.top - containerTop <= 160) {
          currentSecId = section.id;
          currentSecTitle = strings.recordSectionTitle(section.title);
        }
      }
    }

    if (currentSecId && currentSecId !== activeSectionId) {
      setActiveSectionId(currentSecId);
      setActiveSectionTitle(currentSecTitle);
      updateReadingProgress(record.id, currentSecId, currentSecTitle, scrollTop);
    }
  }, [isPaginated, record.id, richDoc.sections, strings, activeSectionId, updateReadingProgress]);

  // Tap on continuous reading text/container to toggle toolbar visibility (similar to paginated mode)
  const handleContinuousTap = useCallback(() => {
    const selection = window.getSelection();
    if (selection && selection.toString().trim().length > 0) return;
    setShowControls((prev) => !prev);
  }, []);

  useEffect(() => {
    if (isPaginated) {
      setShowScrollTopBtn(false);
      return;
    }

    handleContinuousScroll();
    // A single capture-phase listener on window receives scroll events from both the window
    // and the reader container (scroll events do not bubble, but they do pass through capture).
    window.addEventListener('scroll', handleContinuousScroll, { passive: true, capture: true });
    return () => {
      window.removeEventListener('scroll', handleContinuousScroll, { capture: true });
    };
  }, [isPaginated, handleContinuousScroll]);

  // Turn page forward or backward - Synchronized with global pageTurnEffect setting
  const turnPage = useCallback(
    (dir: number) => {
      setCurrentPage((prev) => {
        const next = prev + dir;
        if (next < 0 || next >= totalPages) return prev;

        if (isBookFlipEnabled) {
          setFlipDirection(dir > 0 ? 'forward' : 'backward');
          setIsFlipping(true);
          setTimeout(() => setIsFlipping(false), 420);
        } else {
          setIsFlipping(false);
        }

        return next;
      });
    },
    [totalPages, isBookFlipEnabled]
  );

  // Jump to specific page with animation synchronized with global setting
  const jumpToPage = useCallback(
    (targetPage: number) => {
      if (targetPage < 0 || targetPage >= totalPages || targetPage === currentPage) return;
      if (isBookFlipEnabled) {
        setFlipDirection(targetPage > currentPage ? 'forward' : 'backward');
        setIsFlipping(true);
        setTimeout(() => setIsFlipping(false), 420);
      } else {
        setIsFlipping(false);
      }
      setCurrentPage(targetPage);
    },
    [currentPage, totalPages, isBookFlipEnabled]
  );

  // Keyboard navigation for Kindle mode
  useEffect(() => {
    if (!isPaginated) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        turnPage(1);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        turnPage(-1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        jumpToPage(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        jumpToPage(totalPages - 1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPaginated, totalPages, turnPage, jumpToPage]);

  // Touch Swipe for mobile Kindle mode
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    // If touch began inside a scrollable element (table, card list, etc.), don't hijack swipe
    if ((e.target as HTMLElement)?.closest?.('[data-scrollable="true"]')) {
      touchStartX.current = null;
      touchStartY.current = null;
      return;
    }
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    if ((e.target as HTMLElement)?.closest?.('[data-scrollable="true"]')) {
      touchStartX.current = null;
      touchStartY.current = null;
      return;
    }
    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
    const deltaY = e.changedTouches[0].clientY - touchStartY.current;

    // Detect horizontal swipe
    if (Math.abs(deltaX) > 40 && Math.abs(deltaX) > Math.abs(deltaY)) {
      if (deltaX < 0) {
        turnPage(1);
      } else {
        turnPage(-1);
      }
    }
    touchStartX.current = null;
    touchStartY.current = null;
  };

  // Jump to specific section from index modal
  const jumpToSection = (secId: string) => {
    setShowSectionIndexModal(false);
    if (isPaginated && pages.length > 0) {
      const targetPage = pages.findIndex((p) =>
        p.some((it) => 'sectionId' in it && it.sectionId === secId)
      );
      if (targetPage >= 0) {
        jumpToPage(targetPage);
      }
    } else {
      scrollToSectionInContainer(secId);
    }
  };

  // Check if current position or section is bookmarked
  const currentBookmark = recordsRuntime.positionBookmarks.find((b) => {
    if (b.recordId !== record.id) return false;
    if (isPaginated) {
      const secTitle = activeSectionTitle || richDoc.sections[0]?.title || 'Prologue';
      return b.sectionLabel === `${secTitle} (Trang ${currentPage + 1}/${totalPages})`;
    }
    return b.sectionId === (activeSectionId || richDoc.sections[0]?.id);
  });

  const handleBookmarkCurrentPosition = () => {
    if (currentBookmark) {
      removePositionBookmark(currentBookmark.id);
      showToast(strings.t('Đã gỡ dấu trang vị trí', 'Position bookmark removed'));
    } else {
      const secId = activeSectionId || richDoc.sections[0]?.id || 'prologue';
      const secTitle = activeSectionTitle || richDoc.sections[0]?.title || 'Prologue';
      const bookmarkLabel = isPaginated
        ? `${secTitle} (Trang ${currentPage + 1}/${totalPages})`
        : secTitle;
      addPositionBookmark(record.id, record.title, secId, bookmarkLabel);
      showToast(strings.positionBookmarkAdded || strings.t('Đã đánh dấu trang vị trí', 'Position bookmark added'));
    }
  };

  // Dấu sách trang trí đang dùng: bình thường chỉ ló đuôi, thả dài xuống khi vị trí này đã được lưu
  const wornBookmark = allAchievements.find((a) => a.id === identity.digitalIdentity?.bookmarkId);
  const bookmarkSrc = getFrameUrl(wornBookmark?.bookmarkUrl);
  const [failedBookmarkSrc, setFailedBookmarkSrc] = useState('');
  const hasRibbon = Boolean(bookmarkSrc) && bookmarkSrc !== failedBookmarkSrc;
  // Không chiếm chỗ của chữ: màn hẹp thì nhỏ và mờ trong lề sẵn có, màn rộng thì nằm ngoài cột chữ
  const ribbon = hasRibbon && (
    <div className="absolute top-0 inset-x-0 mx-auto max-w-2xl h-0 z-30 pointer-events-none">
      <div className="absolute top-0 right-0 md:-right-11 h-[68px] md:h-32 w-11 overflow-hidden">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleBookmarkCurrentPosition();
          }}
          aria-pressed={Boolean(currentBookmark)}
          aria-label={strings.bookmarkPosition}
          title={wornBookmark?.title}
          className={`w-full h-full cursor-pointer pointer-events-auto transition-[transform,opacity] duration-300 ease-out md:opacity-100 ${
            currentBookmark ? 'opacity-90' : 'opacity-60 -translate-y-8 md:-translate-y-[72px]'
          }`}
        >
          <img
            src={bookmarkSrc}
            alt=""
            draggable={false}
            onError={() => setFailedBookmarkSrc(bookmarkSrc)}
            className="w-full h-full object-contain object-right-bottom md:object-bottom select-none"
          />
        </button>
      </div>
    </div>
  );

  // Helper to render interactive inline character/record links + Markdown bold (**text**) and italic (*text*) inside any text block
  // Supports explicit [[record_id|Tên hiển thị]] / [[record_id]] syntax, automatic recognition of known characters/records, and **bold** / *italic* / ***bold italic***
  const renderLinkedText = useCallback(
    (rawText: string): React.ReactNode => {
      if (!rawText) return null;

      const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const autoPattern =
        linkableTerms.length > 0
          ? new RegExp(
              `(?<![\\p{L}\\p{N}_])(${linkableTerms.map((t) => escapeRegExp(t.term)).join('|')})(?![\\p{L}\\p{N}_])`,
              'giu'
            )
          : null;

      let keyCounter = 0;

      const renderLinkToken = (targetId: string, label: string) => {
        const meta = resolveRecordTargetMeta(targetId, worldOverlayRecords);
        const cleanLabel = label.replace(/^\*{1,3}|\*{1,3}$/g, '');
        return (
          <button
            key={`lnk-${keyCounter++}`}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (meta.exists) {
                navigate('records', 'records/reader', { recordId: targetId });
              } else {
                showToast(
                  strings.t(
                    `Điển tịch "${cleanLabel}" chưa được khai mở.`,
                    `Record "${cleanLabel}" is not yet unlocked.`
                  )
                );
              }
            }}
            title={strings.t(
              `Chạm để xem Điển tịch: ${meta.title} (${meta.subtitle})`,
              `Tap to open Record: ${meta.title} (${meta.subtitle})`
            )}
            className="inline font-medium text-[var(--color-astral)] hover:opacity-80 transition-opacity cursor-pointer"
          >
            {cleanLabel}
          </button>
        );
      };

      const renderSegmentWithLinks = (textSegment: string): React.ReactNode[] => {
        if (!textSegment) return [];

        const explicitPattern =
          /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]|\[([^\]]+)\]\((record_[a-zA-Z0-9_]+)\)/g;
        const explicitSegments: Array<
          | { kind: 'plain'; text: string }
          | { kind: 'link'; recordId: string; label: string }
        > = [];

        let lastIdx = 0;
        let match: RegExpExecArray | null;
        while ((match = explicitPattern.exec(textSegment)) !== null) {
          if (match.index > lastIdx) {
            explicitSegments.push({
              kind: 'plain',
              text: textSegment.slice(lastIdx, match.index),
            });
          }
          if (match[1]) {
            const targetId = match[1].trim();
            const meta = resolveRecordTargetMeta(targetId, worldOverlayRecords);
            const label = (match[2] || meta.title || targetId).trim();
            explicitSegments.push({ kind: 'link', recordId: targetId, label });
          } else if (match[3] && match[4]) {
            explicitSegments.push({
              kind: 'link',
              recordId: match[4].trim(),
              label: match[3].trim(),
            });
          }
          lastIdx = explicitPattern.lastIndex;
        }
        if (lastIdx < textSegment.length) {
          explicitSegments.push({ kind: 'plain', text: textSegment.slice(lastIdx) });
        }

        const nodes: React.ReactNode[] = [];
        for (const seg of explicitSegments) {
          if (seg.kind === 'link') {
            nodes.push(renderLinkToken(seg.recordId, seg.label));
            continue;
          }
          if (!autoPattern) {
            nodes.push(seg.text);
            continue;
          }
          const parts = seg.text.split(autoPattern);
          for (const part of parts) {
            if (!part) continue;
            const found = linkableTerms.find(
              (t) => t.term.toLowerCase() === part.toLowerCase()
            );
            if (found) {
              nodes.push(renderLinkToken(found.recordId, part));
            } else {
              nodes.push(part);
            }
          }
        }
        return nodes;
      };

      const mdPattern = /(\*\*\*[\s\S]+?\*\*\*|\*\*[\s\S]+?\*\*|\*[^*\n]+?\*)/g;
      const tokens = rawText.split(mdPattern);
      const finalNodes: React.ReactNode[] = [];

      for (const tok of tokens) {
        if (!tok) continue;
        if (tok.startsWith('***') && tok.endsWith('***') && tok.length > 6) {
          finalNodes.push(
            <strong key={`b-i-${keyCounter++}`} className="font-bold italic text-[var(--color-ink)]">
              {renderSegmentWithLinks(tok.slice(3, -3))}
            </strong>
          );
        } else if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
          finalNodes.push(
            <strong key={`b-${keyCounter++}`} className="font-bold text-[var(--color-ink)]">
              {renderSegmentWithLinks(tok.slice(2, -2))}
            </strong>
          );
        } else if (tok.startsWith('*') && tok.endsWith('*') && tok.length > 2) {
          finalNodes.push(
            <em key={`i-${keyCounter++}`} className="italic">
              {renderSegmentWithLinks(tok.slice(1, -1))}
            </em>
          );
        } else {
          finalNodes.push(...renderSegmentWithLinks(tok));
        }
      }

      return finalNodes;
    },
    [worldOverlayRecords, linkableTerms, navigate, showToast, strings]
  );

  // -------------------------------------------------------------
  // ATOMIC ITEM RENDERER
  // -------------------------------------------------------------
  const renderItem = (item: DocItem) => {
    switch (item.type) {
      case 'hero':
        if (!item.media?.assetPath || !item.media.assetPath.trim()) return null;
        return (
          <div
            onClick={(e) => {
              e.stopPropagation();
              openMediaViewer([item.media], 0);
            }}
            className="mb-4 w-full rounded-xl overflow-hidden group cursor-zoom-in"
            title="Nhấn để xem ảnh phóng to"
          >
            <div className="w-full h-44 sm:h-52 md:h-56 max-h-[26vh] sm:max-h-[30vh] overflow-hidden">
              <img
                src={item.media.assetPath.trim()}
                alt={item.media.caption}
                className="w-full h-full object-cover object-center group-hover:scale-103 transition-transform duration-500 cursor-zoom-in"
                onLoad={computePagination}
              />
            </div>
          </div>
        );

      case 'frontispiece':
        return (
          <div className="mb-4 relative p-4 sm:p-5 rounded-2xl grimoire-double-frame bg-[var(--color-paper-raised)]/65">
            <GrimoireCornerFiligree position="tl" />
            <GrimoireCornerFiligree position="tr" />
            <GrimoireCornerFiligree position="bl" />
            <GrimoireCornerFiligree position="br" />

            <div className="flex flex-wrap items-center gap-1.5 mb-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--color-astral)] flex items-center gap-1">
                <span>✦</span>
                <span>{strings.recordCategoryLabel(item.typeLabel)}</span>
              </span>
            </div>

            <h1 className="font-grimoire-title text-2xl sm:text-4xl font-bold text-[var(--color-ink)] mb-1.5 leading-[1.7] py-1">
              {item.title}
            </h1>
            {isCreatorAdmin && (
              <div className="text-[11px] font-mono text-[var(--color-astral)]/85 mb-1.5 select-all">
                ID: {record.id}
              </div>
            )}
            {item.subtitle && (
              <p className="text-xs sm:text-sm text-[var(--color-ink-secondary)] font-medium mb-2.5 tracking-wide">
                {item.subtitle}
              </p>
            )}
            {item.lead && (
              <div className="mt-2.5 pt-2.5 border-t border-[var(--color-border)]/80">
                <p className="font-serif text-base sm:text-lg italic text-[var(--color-ink-secondary)] leading-relaxed">
                  {renderLinkedText(item.lead)}
                </p>
              </div>
            )}
          </div>
        );

      case 'search':
        return (
          <div className="mb-3 inline-flex items-center space-x-2 px-3 py-1.5 rounded-lg border border-[var(--color-astral)]/40 bg-[var(--color-astral)]/10 text-xs font-semibold text-[var(--color-astral)]">
            <Search className="w-3.5 h-3.5" />
            <span>
              {strings.searchMatch} · “{item.query}”
            </span>
          </div>
        );

      case 'overlay':
        return (
          <div className="my-3.5 border-l-3 sm:border-l-4 border-[var(--color-star)] pl-4 py-2 bg-[var(--color-star)]/5 rounded-r-xl pr-3.5 shadow-2xs">
            <div className="text-sm sm:text-base font-bold text-[var(--color-star)] mb-1">
              {strings.worldRevisionLabel(item.revision)}
            </div>
            <p className={`font-reading text-[var(--color-ink)] leading-relaxed ${getFontSizeClass()}`}>
              {renderLinkedText(item.summary)}
            </p>
          </div>
        );

      case 'backlinks':
        return (
          <div className="my-3 border-l-2 sm:border-l-3 border-[var(--color-astral)]/50 pl-3.5 py-1">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-ink-muted)] mb-2">
              {strings.linkedFromYourScripts}
            </div>
            <div className="space-y-1.5">
              {item.links.map((b, idx) => (
                <div
                  key={idx}
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate('scripts', 'scripts/editor');
                  }}
                  className="flex items-center justify-between p-2 rounded-lg bg-[var(--color-paper-sunken)]/60 hover:bg-[var(--color-paper-sunken)] transition-colors cursor-pointer"
                >
                  <div className="truncate mr-2">
                    <div className="text-xs font-semibold text-[var(--color-ink)] truncate">
                      {b.scriptTitle}
                    </div>
                    <div className="text-[11px] text-[var(--color-ink-muted)] truncate">
                      {strings.linkedAs(b.surfaceText)}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[var(--color-ink-muted)] shrink-0" />
                </div>
              ))}
            </div>
          </div>
        );

      case 'section_heading':
        return (
          <div className="mt-3 mb-3.5 pt-1">
            <h2 className="font-grimoire-title text-xl sm:text-2xl font-bold text-[var(--color-ink)] pb-2 pt-0.5 leading-[1.72]">
              <span>{strings.recordSectionTitle(item.title)}</span>
            </h2>
            {isCreatorAdmin && (
              <div className="text-[11px] font-mono text-[var(--color-astral)]/85 pb-1.5 select-all">
                ID: {item.sectionId}
              </div>
            )}
            <AstralDivider compact verticalPadding="py-0" />
          </div>
        );

      case 'paragraph': {
        const isOpeningDropCap =
          item.id === firstParagraphId &&
          !item.isContinuation &&
          !/^[“"‘'—\-•*]/.test((item.text || '').trim());
        return (
          <p
            className={`font-reading text-[var(--color-ink)] mb-3 ${
              isOpeningDropCap ? 'grimoire-dropcap clearfix' : ''
            } ${getFontSizeClass()}`}
          >
            {renderLinkedText(item.text)}
          </p>
        );
      }

      case 'flavor':
        return (
          <div className="my-3.5 py-2.5 px-4 sm:px-6 text-center relative border-y border-[var(--color-border)]/75 bg-[var(--color-paper-sunken)]/25 rounded-lg">
            <span
              className="block text-[10px] tracking-[0.25em] text-[var(--color-astral)] opacity-75 mb-1 select-none"
              aria-hidden="true"
            >
              ─── ✦ ───
            </span>
            <p className="font-serif italic text-base sm:text-lg text-[var(--color-ink-secondary)] leading-relaxed">
              “{renderLinkedText(item.text)}”
            </p>
          </div>
        );

      case 'quote':
        return (
          <blockquote className="my-3.5 relative pl-6 pr-4 py-2.5 rounded-xl border border-[var(--color-border)]/80 bg-[var(--color-paper-raised)]/55 shadow-2xs overflow-hidden">
            <span
              className="font-serif text-4xl sm:text-5xl leading-none text-[var(--color-astral)]/25 absolute top-1 left-2 select-none pointer-events-none"
              aria-hidden="true"
            >
              “
            </span>
            <p className="font-serif italic text-base sm:text-lg text-[var(--color-ink)] leading-relaxed relative z-10">
              “{renderLinkedText(item.text)}”
            </p>
            {item.attribution && (
              <cite className="block text-xs uppercase tracking-[0.12em] not-italic text-[var(--color-astral)] mt-1.5 font-sans font-semibold text-right relative z-10">
                — {renderLinkedText(item.attribution)}
              </cite>
            )}
          </blockquote>
        );

      case 'infoCard':
        return (
          <div className="my-3.5 p-3.5 sm:p-4 rounded-xl grimoire-infocard">
            <GrimoireCornerFiligree position="tl" />
            <GrimoireCornerFiligree position="tr" />
            <GrimoireCornerFiligree position="bl" />
            <GrimoireCornerFiligree position="br" />
            <div className="font-grimoire-title text-base sm:text-lg font-bold text-[var(--color-astral)] mb-1.5 leading-[1.7] py-0.5 flex items-baseline gap-1.5 border-b border-[var(--color-border)]/70 pb-1.5">
              <span className="text-xs select-none shrink-0">✦</span>
              <span>{strings.richBlockLabel(item.label)}</span>
            </div>
            <div className={`font-reading font-medium text-[var(--color-ink)] leading-relaxed whitespace-pre-line pt-0.5 ${getFontSizeClass()}`}>
              {renderLinkedText(item.value)}
            </div>
            {item.note && (
              <div className="text-xs sm:text-sm text-[var(--color-ink-muted)] mt-1.5 italic font-serif">
                {renderLinkedText(item.note)}
              </div>
            )}
          </div>
        );

      case 'callout':
        return (
          <div className="my-3.5 grimoire-callout px-4 py-2.5 rounded-none shadow-2xs">
            {item.title ? (
              <div className={`font-grimoire-title font-bold text-[var(--color-astral)] mb-1.5 flex items-center justify-between gap-2 ${getCalloutTitleSizeClass()}`}>
                <span className="flex items-center gap-1.5">
                  <span className="text-xs select-none">❖</span>
                  <span>{renderLinkedText(item.title) || strings.richBlockLabel(item.title)}</span>
                </span>
                {item.isContinuation && (
                  <span className="text-xs font-sans font-normal italic opacity-75">
                    ({strings.t('tiếp', 'cont.')})
                  </span>
                )}
              </div>
            ) : item.isContinuation ? (
              <div className="text-[11px] font-semibold text-[var(--color-astral)] mb-1 italic opacity-85 flex items-center gap-1">
                <span>⤹</span>
                <span>{strings.t('Khối ghi chú (tiếp theo)', 'Callout (continued)')}</span>
              </div>
            ) : null}
            <p className={`font-reading text-[var(--color-ink)] whitespace-pre-line leading-relaxed ${getFontSizeClass()}`}>
              {renderLinkedText(item.body)}
            </p>
          </div>
        );

      case 'image':
        if (!item.url || !item.url.trim()) return null;
        return (
          <figure className="my-4 flex flex-col items-center">
            <div
              onClick={(e) => {
                e.stopPropagation();
                const imgNode = e.currentTarget.querySelector('img');
                const resolvedAssetPath =
                  (imgNode && (imgNode.currentSrc || imgNode.src)) || item.url.trim();
                openMediaViewer(
                  [
                    {
                      id: item.id,
                      assetPath: resolvedAssetPath,
                      caption: item.caption || record.title,
                      provenance: record.title,
                      kind: 'inline',
                      ownership: 'world',
                      recordId: record.id,
                      creator: 'Lingervox Codex',
                    },
                  ],
                  0
                );
              }}
              className="max-w-sm w-full flex items-center justify-center group cursor-zoom-in"
              title={strings.t('Nhấn để phóng to hình ảnh', 'Click to zoom image')}
            >
              <img
                src={item.url.trim()}
                alt={item.caption || record.title}
                onLoad={computePagination}
                onError={(e) => handleCodexImageError(e.currentTarget)}
                className="max-h-64 w-auto object-contain group-hover:scale-102 transition-transform duration-300 alpha-image-shadow"
              />
            </div>
            {item.caption && (
              <figcaption className="mt-2 text-xs italic font-serif text-[var(--color-ink-muted)] text-center">
                {renderLinkedText(item.caption)}
              </figcaption>
            )}
          </figure>
        );

      case 'stats':
        return (
          <div className="my-4 w-full overflow-x-auto">
            <div className="min-w-[300px] py-1.5 text-center">
              <div
                className="grid gap-2"
                style={{
                  gridTemplateColumns: `repeat(${Math.max(1, item.items.length)}, minmax(0, 1fr))`,
                }}
              >
                {item.items.map((st, sIdx) => (
                  <div
                    key={`st-lbl-${sIdx}`}
                    className="px-1 text-[11px] sm:text-xs font-grimoire-title font-bold uppercase tracking-[0.14em] text-[var(--color-astral)]"
                  >
                    {st.label}
                  </div>
                ))}
              </div>
              <div
                className="h-px w-full my-1.5"
                style={{
                  background:
                    'linear-gradient(to right, transparent, var(--color-border-strong) 18%, var(--color-border-strong) 82%, transparent)',
                }}
              />
              <div
                className="grid gap-2"
                style={{
                  gridTemplateColumns: `repeat(${Math.max(1, item.items.length)}, minmax(0, 1fr))`,
                }}
              >
                {item.items.map((st, sIdx) => (
                  <div
                    key={`st-val-${sIdx}`}
                    className="px-1 text-xs sm:text-sm font-mono font-bold text-[var(--color-ink)]"
                  >
                    {st.value}
                  </div>
                ))}
              </div>
            </div>
          </div>
        );

      case 'table': {
        const availableHeight =
          isPaginated && contentBounds.height > 0
            ? Math.max(180, contentBounds.height - 56)
            : undefined;
        return (
          <CodexTableView
            item={item}
            renderLinkedText={renderLinkedText}
            isPaginated={isPaginated}
            maxHeight={availableHeight}
            readerLang={readerLang}
          />
        );
      }

      case 'divider':
        return <AstralDivider compact className="my-2" />;

      case 'relationships':
        return (
          <div className="my-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--color-astral)] flex items-center gap-1.5">
                <Network className="w-3.5 h-3.5" />
                <span>
                  {strings.t('Liên kết', 'Links')}
                </span>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  navigate('records', 'records/relationships', { recordId: record.id });
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--color-astral)]/40 bg-[var(--color-astral)]/10 hover:bg-[var(--color-astral)] text-[var(--color-astral)] hover:text-white text-[11px] font-semibold transition-colors cursor-pointer"
              >
                <Network className="w-3 h-3" />
                <span>{strings.t('Tinh đồ', 'Constellation')}</span>
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-2">
              {item.items.map((rel, rIdx) => {
                const meta = resolveRecordTargetMeta(rel.targetId, worldOverlayRecords);
                return (
                  <div
                    key={`${rel.targetId}-${rIdx}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (meta.exists) {
                        navigate('records', 'records/reader', { recordId: rel.targetId });
                      } else {
                        showToast(
                          strings.t(
                            `Điển tịch "${rel.name || meta.title}" chưa được khai mở.`,
                            `Record "${rel.name || meta.title}" is not yet unlocked.`
                          )
                        );
                      }
                    }}
                    className="group p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper-card)] hover:border-[var(--color-astral)] transition-all cursor-pointer flex items-start justify-between gap-2 shadow-2xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-reading text-sm sm:text-base font-bold text-[var(--color-astral)] group-hover:opacity-80 transition-opacity">
                          {rel.name || meta.title}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-[var(--color-astral)]/12 text-[var(--color-astral)]">
                          {rel.relation}
                        </span>
                      </div>
                      {isCreatorAdmin && (
                        <div className="text-[11px] font-mono text-[var(--color-astral)]/85 mt-0.5 truncate select-all">
                          ID: {rel.targetId || meta.id}
                        </div>
                      )}
                      {rel.detail && (
                        <div className="text-[11px] text-[var(--color-ink-secondary)] font-reading mt-1 line-clamp-2 leading-relaxed">
                          {rel.detail}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );

      case 'related':
        return (
          <div className="my-3">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--color-ink-muted)] mb-2">
              {strings.recordSectionTitle('Related Records')}
            </div>
            <div className="grid sm:grid-cols-2 gap-2">
              {item.items.map((rel) => (
                <div
                  key={rel.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate('records', 'records/reader', { recordId: rel.id });
                  }}
                  className="group p-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper-card)] hover:border-[var(--color-astral)] transition-colors cursor-pointer flex items-center justify-between"
                >
                  <div className="truncate mr-2">
                    <div className="font-reading text-sm font-semibold text-[var(--color-ink)] truncate">
                      {rel.title}
                    </div>
                    {isCreatorAdmin && (
                      <div className="text-[11px] font-mono text-[var(--color-astral)]/85 truncate select-all">
                        ID: {rel.id}
                      </div>
                    )}
                    <div className="text-[11px] text-[var(--color-ink-muted)] truncate mt-0.5">
                      {strings.recordCategoryLabel(rel.subtitle)}
                    </div>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-[var(--color-ink-muted)] group-hover:text-[var(--color-ink)] transition-colors shrink-0" />
                </div>
              ))}
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  // Section Index Modal
  const renderSectionIndexModal = () => (
    <div
      onClick={() => setShowSectionIndexModal(false)}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md max-h-[85vh] bg-[var(--color-paper-raised)] rounded-2xl border border-[var(--color-border)] shadow-2xl overflow-hidden flex flex-col"
      >
        <div className="px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <ListOrdered className="w-4 h-4 text-[var(--color-astral)]" />
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-ink-muted)]">
              {strings.sectionIndex}
            </span>
          </div>
          <button
            onClick={() => setShowSectionIndexModal(false)}
            className="p-1 rounded-lg text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <AstralDivider verticalPadding="py-0" className="px-5" />
        <div className="overflow-y-auto p-3 space-y-1">
          {titledSections.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--color-ink-muted)] italic">
              {strings.t('Không có mục nào có tiêu đề.', 'No titled sections available.')}
            </div>
          ) : (
            titledSections.map((s) => {
              const isCurrent = s.id === activeSectionId;
              const secPageIndex =
                isPaginated && pages.length > 0
                  ? pages.findIndex((p) =>
                      p.some((it) => 'sectionId' in it && it.sectionId === s.id)
                    )
                  : -1;

              return (
                <button
                  key={s.id}
                  onClick={() => {
                    jumpToSection(s.id);
                    setShowSectionIndexModal(false);
                  }}
                  className={`w-full text-left px-3.5 py-2.5 rounded-lg text-sm transition-colors cursor-pointer flex items-center justify-between ${
                    isCurrent
                      ? 'grimoire-toggle-active border'
                      : 'text-[var(--color-ink)] hover:bg-[var(--color-paper-sunken)]'
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <span className="font-reading text-base truncate block">
                      {strings.recordSectionTitle(s.title || '')}
                    </span>
                    {isCreatorAdmin && (
                      <span
                        className={`text-[11px] font-mono block truncate ${
                          isCurrent ? 'opacity-80' : 'text-[var(--color-astral)]/85'
                        }`}
                      >
                        ID: {s.id}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center space-x-2 shrink-0">
                    {secPageIndex >= 0 && (
                      <span
                        className={`text-xs ${
                          isCurrent ? 'opacity-80' : 'text-[var(--color-ink-muted)]'
                        }`}
                      >
                        Trang {secPageIndex + 1}
                      </span>
                    )}
                    {isCurrent && <ChevronRight className="w-4 h-4 text-inherit" />}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );

  // Font Picker Modal for Title, Drop-Cap, and Body Content
  const currentTitleFont = settings.readerTitleFont || 'EB Garamond';
  const currentDropcapFont = settings.readerDropcapFont || 'kus-SingleGhost';
  const currentBodyFont = settings.readerBodyFont || 'EB Garamond';

  const isModernPresetActive =
    currentTitleFont === 'Nunito' &&
    currentDropcapFont === 'Nunito' &&
    currentBodyFont === 'Nunito';

  const isDefaultCodexPresetActive =
    currentTitleFont === 'EB Garamond' &&
    currentDropcapFont === 'kus-SingleGhost' &&
    currentBodyFont === 'EB Garamond';

  const selectedFontForTab =
    activeFontCategory === 'all'
      ? currentTitleFont === currentBodyFont && currentBodyFont === currentDropcapFont
        ? currentBodyFont
        : ''
      : activeFontCategory === 'title'
        ? currentTitleFont
        : activeFontCategory === 'dropcap'
          ? currentDropcapFont
          : currentBodyFont;

  const handleSelectFontForTab = (fontId: string) => {
    if (activeFontCategory === 'all') {
      updateSettings({
        readerTitleFont: fontId,
        readerDropcapFont: fontId,
        readerBodyFont: fontId,
        readerFontPresetVersion: 3,
      });
    } else if (activeFontCategory === 'title') {
      updateSettings({ readerTitleFont: fontId, readerFontPresetVersion: 3 });
    } else if (activeFontCategory === 'dropcap') {
      updateSettings({ readerDropcapFont: fontId, readerFontPresetVersion: 3 });
    } else {
      updateSettings({ readerBodyFont: fontId, readerFontPresetVersion: 3 });
    }
  };

  const handleApplyModernPreset = () => {
    updateSettings({
      readerTitleFont: 'Nunito',
      readerDropcapFont: 'Nunito',
      readerBodyFont: 'Nunito',
      readerFontPresetVersion: 3,
    });
    showToast(
      strings.t(
        'Đã áp dụng bộ phông Hiện đại (Nunito) — Không đấm vào mắt ký giả',
        'Applied Modern font set (Nunito) — Không đấm vào mắt ký giả'
      )
    );
  };

  const handleResetDefaultFonts = () => {
    updateSettings({
      readerTitleFont: 'EB Garamond',
      readerDropcapFont: 'kus-SingleGhost',
      readerBodyFont: 'EB Garamond',
      readerFontPresetVersion: 3,
    });
    showToast(
      strings.t('Đã áp dụng bộ phông Mặc định — Đẹp và đọc được', 'Applied Default font set — Beautiful and readable')
    );
  };

  const renderFontPickerDrawer = () => {
    if (!showFontPickerDrawer) return null;

    const effectiveTop = headerBottom > 0 ? headerBottom : 48;

    return (
      <>
        {/* Backdrop on reading area underneath the top header */}
        <div
          onClick={() => handleCloseFontDrawer(true)}
          className={`fixed left-0 right-0 bottom-0 z-40 bg-black/45 backdrop-blur-[1px] transition-opacity duration-200 cursor-pointer ${
            isFontDrawerClosing ? 'opacity-0' : 'opacity-100'
          }`}
          style={{ top: `${effectiveTop}px` }}
          aria-hidden="true"
        />

        {/* Right slide-over panel: runs from top header to bottom of screen */}
        <div
          onClick={(e) => e.stopPropagation()}
          className={`fixed right-0 bottom-0 z-45 w-full sm:w-[390px] md:w-[420px] bg-[var(--color-paper-raised)] border-l border-t sm:border-t-0 border-[var(--color-border-strong)] shadow-2xl flex flex-col font-reading overflow-hidden ${
            isFontDrawerClosing ? 'animate-reader-slide-out-right' : 'animate-reader-slide-in-right'
          }`}
          style={{
            top: `${effectiveTop}px`,
            height: `calc(100dvh - ${effectiveTop}px)`,
          }}
        >
          {/* Subtle antique parchment line highlight at top */}
          <div className="h-0.5 w-full bg-gradient-to-r from-transparent via-[var(--color-astral)]/40 to-transparent shrink-0" />

          {/* Header with Back button returning to Format banner */}
          <div className="px-3 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between border-b border-[var(--color-border)]/60 shrink-0 bg-[var(--color-paper-raised)]">
            <button
              type="button"
              onClick={() => handleCloseFontDrawer(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-sunken)] transition-colors cursor-pointer"
              title={strings.t('Quay lại định dạng', 'Back to format')}
            >
              <ArrowLeft className="w-4 h-4 text-[var(--color-astral)]" />
              <span>{strings.t('Định dạng', 'Format')}</span>
            </button>

            <div className="flex items-center gap-1.5">
              <Type className="w-3.5 h-3.5 text-[var(--color-astral)]" />
              <span className="text-xs sm:text-sm font-bold tracking-wide text-[var(--color-ink)]">
                {strings.t('Phông Chữ', 'Fonts')}
              </span>
            </div>

            <button
              type="button"
              onClick={() => handleCloseFontDrawer(true)}
              aria-label={strings.t('Đóng và quay lại định dạng', 'Close and return to format')}
              className="p-1 rounded-md text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-sunken)] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Etar's Recommended Font Sets */}
          <div className="px-4 py-3 sm:px-5 sm:py-3 bg-[var(--color-paper-sunken)]/35 border-b border-[var(--color-border)]/60 shrink-0 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-ink-muted)]">
              {strings.t('Đề xuất bởi Etar', 'Recommended by Etar')}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleApplyModernPreset}
                className={`text-left px-3 py-2 rounded-xl border transition-all cursor-pointer flex flex-col justify-center gap-0.5 ${
                  isModernPresetActive
                    ? 'bg-[var(--color-astral)]/12 border-[var(--color-astral)] text-[var(--color-ink)]'
                    : 'bg-[var(--color-paper-card)] border-[var(--color-border)] hover:border-[var(--color-astral)]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">
                    {strings.t('Hiện đại', 'Modern')}
                  </span>
                  {isModernPresetActive && (
                    <span className="text-xs font-bold text-[var(--color-astral)]">✓</span>
                  )}
                </div>
                <span className="text-[11px] text-[var(--color-ink-muted)] leading-tight truncate">
                  Không đấm vào mắt ký giả
                </span>
              </button>

              <button
                type="button"
                onClick={handleResetDefaultFonts}
                className={`text-left px-3 py-2 rounded-xl border transition-all cursor-pointer flex flex-col justify-center gap-0.5 ${
                  isDefaultCodexPresetActive
                    ? 'bg-[var(--color-astral)]/12 border-[var(--color-astral)] text-[var(--color-ink)]'
                    : 'bg-[var(--color-paper-card)] border-[var(--color-border)] hover:border-[var(--color-astral)]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">
                    {strings.t('Mặc định', 'Default')}
                  </span>
                  {isDefaultCodexPresetActive && (
                    <span className="text-xs font-bold text-[var(--color-astral)]">✓</span>
                  )}
                </div>
                <span className="text-[11px] text-[var(--color-ink-muted)] leading-tight truncate">
                  {strings.t('Đẹp và đọc được', 'Beautiful and readable')}
                </span>
              </button>
            </div>
          </div>

          {/* Category Selector Tabs: Tất cả | Tiêu đề | Chữ đầu | Nội dung */}
          <div className="px-4 pt-3 pb-2 sm:px-5 shrink-0">
            <div className="grid grid-cols-4 p-1 rounded-xl bg-[var(--color-paper-sunken)] border border-[var(--color-border)]/60">
              <button
                type="button"
                onClick={() => setActiveFontCategory('all')}
                className={`py-1.5 px-1 rounded-lg text-xs transition-all cursor-pointer text-center ${
                  activeFontCategory === 'all'
                    ? 'grimoire-toggle-active'
                    : 'text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] font-medium'
                }`}
              >
                {strings.t('Tất cả', 'All')}
              </button>

              <button
                type="button"
                onClick={() => setActiveFontCategory('title')}
                className={`py-1.5 px-1 rounded-lg text-xs transition-all cursor-pointer text-center ${
                  activeFontCategory === 'title'
                    ? 'grimoire-toggle-active'
                    : 'text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] font-medium'
                }`}
              >
                {strings.t('Tiêu đề', 'Titles')}
              </button>

              <button
                type="button"
                onClick={() => setActiveFontCategory('dropcap')}
                className={`py-1.5 px-1 rounded-lg text-xs transition-all cursor-pointer text-center ${
                  activeFontCategory === 'dropcap'
                    ? 'grimoire-toggle-active'
                    : 'text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] font-medium'
                }`}
              >
                {strings.t('Chữ đầu', 'Drop-Cap')}
              </button>

              <button
                type="button"
                onClick={() => setActiveFontCategory('body')}
                className={`py-1.5 px-1 rounded-lg text-xs transition-all cursor-pointer text-center ${
                  activeFontCategory === 'body'
                    ? 'grimoire-toggle-active'
                    : 'text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] font-medium'
                }`}
              >
                {strings.t('Nội dung', 'Body')}
              </button>
            </div>
          </div>

          {/* Clean & Spacious Font List */}
          <div className="overflow-y-auto px-4 py-2 sm:px-5 space-y-1.5 flex-1 codex-scroll">
            {CODEX_FONT_OPTIONS.map((font) => {
              const isSelected = selectedFontForTab === font.id;
              return (
                <button
                  key={font.id}
                  type="button"
                  onClick={() => handleSelectFontForTab(font.id)}
                  className={`w-full text-left px-3.5 py-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'bg-[var(--color-astral)]/12 border-[var(--color-astral)] text-[var(--color-ink)] shadow-2xs'
                      : 'bg-[var(--color-paper)]/50 border-[var(--color-border)]/60 text-[var(--color-ink)] hover:border-[var(--color-astral)]/50 hover:bg-[var(--color-paper-sunken)]/40'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <span
                      style={{ fontFamily: `'${font.id}', 'Be Vietnam Pro', serif` }}
                      className="text-base text-[var(--color-ink)] truncate leading-normal block py-0.5"
                    >
                      {font.label}
                    </span>
                    <span className="text-[11px] text-[var(--color-ink-muted)] block truncate">
                      {strings.isVietnamese ? font.styleTagVi : font.styleTagEn}
                    </span>
                  </div>

                  <span
                    className={`shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-xs transition-colors ${
                      isSelected
                        ? 'bg-[var(--color-astral)] text-white font-bold'
                        : 'border border-[var(--color-border-strong)]/60 text-transparent'
                    }`}
                  >
                    ✓
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </>
    );
  };

  const renderFormatButton = () => (
    <button
      type="button"
      onClick={handleToggleFormatMenu}
      title={strings.t('Định dạng & Trải nghiệm đọc', 'Reading & Format Settings')}
      aria-label={strings.t('Định dạng & Trải nghiệm đọc', 'Reading & Format Settings')}
      aria-expanded={showFormatMenu}
      className={`h-7 px-2.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 text-xs font-semibold border ${
        showFormatMenu
          ? 'grimoire-toggle-active'
          : 'border-transparent text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-raised)]'
      }`}
    >
      <SlidersHorizontal className="w-3.5 h-3.5 shrink-0 text-[var(--color-astral)]" />
      <span className="hidden sm:inline font-reading">{strings.t('Định dạng', 'Format')}</span>
    </button>
  );

  const renderFormatDrawer = () => {
    if (!showFormatMenu) return null;

    return (
      <>
        {/* Dimmed backdrop covering reading area underneath the header */}
        <div
          onClick={handleCloseFormatMenu}
          className={`fixed inset-0 z-30 bg-black/60 backdrop-blur-[2px] transition-opacity duration-200 cursor-pointer ${
            isFormatMenuClosing ? 'opacity-0' : 'opacity-100'
          }`}
          aria-hidden="true"
        />

        {/* Slide-down Drawer Panel right under the top header, full screen width */}
        <div
          onClick={(e) => e.stopPropagation()}
          className={`absolute top-full left-0 right-0 w-full z-40 bg-[var(--color-paper-raised)] border-b border-[var(--color-border-strong)] shadow-2xl overflow-hidden font-reading text-xs ${
            isFormatMenuClosing ? 'animate-reader-drawer-up' : 'animate-reader-drawer-down'
          }`}
        >
          {/* Subtle antique parchment line highlight at top */}
          <div className="h-0.5 w-full bg-gradient-to-r from-transparent via-[var(--color-astral)]/40 to-transparent" />

          <div className="max-w-3xl mx-auto px-4 py-3 sm:py-4">
            {/* Header row inside drawer */}
            <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-[var(--color-border)]/60">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[var(--color-astral)]" />
                <span className="font-semibold text-xs sm:text-sm text-[var(--color-ink)]">
                  {strings.t('Định dạng đọc', 'Reading Format')}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCloseFormatMenu}
                aria-label={strings.t('Đóng menu định dạng', 'Close format drawer')}
                className="p-1 rounded-md text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-sunken)] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 4 Format Controls Grid: Keep clean 2x2 layout on tablet and larger screens */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              {/* 1. Ngôn ngữ văn bản */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[var(--color-ink-secondary)] uppercase tracking-wider">
                    {strings.t('Ngôn ngữ văn bản', 'Text Language')}
                  </span>
                  <span className="text-[11px] text-[var(--color-astral)] font-mono font-medium">
                    {readerLang === 'vi' ? 'Tiếng Việt' : 'English'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--color-paper-sunken)] border border-[var(--color-border)]">
                  <button
                    type="button"
                    onClick={() => handleSelectLanguage('vi')}
                    className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer text-center border ${
                      readerLang === 'vi'
                        ? 'grimoire-toggle-active'
                        : 'border-transparent text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)]'
                    }`}
                  >
                    Tiếng Việt
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectLanguage('en')}
                    className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer text-center border ${
                      readerLang === 'en'
                        ? 'grimoire-toggle-active'
                        : 'border-transparent text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)]'
                    }`}
                  >
                    English
                  </button>
                </div>
              </div>

              {/* 2. Chế độ đọc: Cuộn liên tục vs Chia trang */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[var(--color-ink-secondary)] uppercase tracking-wider">
                    {strings.t('Chế độ đọc', 'Reading Mode')}
                  </span>
                  <span className="text-[11px] text-[var(--color-ink-muted)]">
                    {isPaginated
                      ? strings.t('Chia trang', 'Paginated')
                      : strings.t('Cuộn liên tục', 'Continuous')}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--color-paper-sunken)] border border-[var(--color-border)]">
                  <button
                    type="button"
                    onClick={() => handleSelectReaderMode('continuous')}
                    className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 border ${
                      !isPaginated
                        ? 'grimoire-toggle-active'
                        : 'border-transparent text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)]'
                    }`}
                  >
                    <Scroll className="w-3.5 h-3.5 shrink-0" />
                    <span>{strings.t('Cuộn liên tục', 'Continuous')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectReaderMode('paginated')}
                    className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 border ${
                      isPaginated
                        ? 'grimoire-toggle-active'
                        : 'border-transparent text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)]'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5 shrink-0" />
                    <span>{strings.t('Chia trang', 'Paginated')}</span>
                  </button>
                </div>
              </div>

              {/* 3. Cỡ chữ */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[var(--color-ink-secondary)] uppercase tracking-wider">
                    {strings.t('Cỡ chữ', 'Font Size')}
                  </span>
                  <span className="text-[11px] text-[var(--color-astral)] font-mono font-medium">
                    {fontSizeOffset === 0
                      ? strings.t('Mặc định', 'Default')
                      : fontSizeOffset > 0
                      ? `+${fontSizeOffset}`
                      : `${fontSizeOffset}`}
                  </span>
                </div>
                <div className="flex items-center justify-between p-1 rounded-xl bg-[var(--color-paper-sunken)] border border-[var(--color-border)]">
                  <button
                    type="button"
                    disabled={fontSizeOffset <= -5}
                    onClick={() => setFontSizeOffset((prev) => Math.max(-5, prev - 1))}
                    className="px-3 py-1.5 rounded-lg font-bold text-xs text-[var(--color-ink)] hover:bg-[var(--color-paper-raised)] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                  >
                    A-
                  </button>
                  <button
                    type="button"
                    onClick={() => setFontSizeOffset(0)}
                    className={`px-3 py-1 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer border ${
                      fontSizeOffset === 0
                        ? 'border-transparent text-[var(--color-ink-muted)]'
                        : 'grimoire-toggle-active'
                    }`}
                  >
                    {strings.t('Đặt lại', 'Reset')}
                  </button>
                  <button
                    type="button"
                    disabled={fontSizeOffset >= 5}
                    onClick={() => setFontSizeOffset((prev) => Math.min(5, prev + 1))}
                    className="px-3 py-1.5 rounded-lg font-bold text-xs text-[var(--color-ink)] hover:bg-[var(--color-paper-raised)] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                  >
                    A+
                  </button>
                </div>
              </div>

              {/* 4. Font chữ - Toggles the right slide-over font drawer */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[var(--color-ink-secondary)] uppercase tracking-wider">
                    Font chữ
                  </span>
                  <span className="text-[11px] text-[var(--color-astral)] font-mono font-medium truncate max-w-[140px]">
                    {currentTitleFont === currentBodyFont
                      ? currentBodyFont
                      : `${currentTitleFont} · ${currentBodyFont}`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleOpenFontDrawerFromFormat}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-[var(--color-paper-sunken)] border border-[var(--color-border)] hover:border-[var(--color-hover-border)] hover:bg-[var(--color-hover-tint)] transition-all cursor-pointer group"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="p-1 rounded-md bg-[var(--color-astral)]/15 text-[var(--color-astral)] shrink-0">
                      <Type className="w-3.5 h-3.5" />
                    </div>
                    <span className="font-semibold text-xs text-[var(--color-ink)] truncate">
                      {currentTitleFont === currentBodyFont
                        ? currentBodyFont
                        : `${currentTitleFont} · ${currentBodyFont}`}
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[var(--color-ink-muted)] group-hover:text-[var(--color-ink)] transition-colors" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </>
    );
  };

  // =========================================================================
  // MODE 1: PAGINATED KINDLE E-READER (Screen-fitted pages, NO cut off text)
  // =========================================================================
  if (isPaginated) {
    const currentPageItems = pages[currentPage] || rawItems.slice(0, 3);

    return (
      <div
        data-reader-page={currentPage}
        data-active-section-id={activeSectionId}
        className="fixed inset-0 z-50 bg-[var(--color-paper)] flex flex-col overflow-hidden select-none pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]"
      >
        {/* Authentic vintage parchment texture & ambient grimoire lighting covering entire screen */}
        <div className="vintage-parchment-texture" aria-hidden="true" />
        <div className="grimoire-ambient-lighting" aria-hidden="true" />

        {/* Top Reader Bar (Fades when in distraction-free reading mode) */}
        <header
          ref={topNavBarRef}
          className={`relative shrink-0 z-40 bg-[var(--color-paper)]/95 backdrop-blur-md border-b border-[var(--color-border)] px-4 py-2.5 transition-all duration-300 ${
            showControls
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 -translate-y-full pointer-events-none'
          }`}
        >
          <div className="max-w-4xl mx-auto flex items-center justify-between">
            {/* Left: Back & Title */}
            <div className="flex items-center space-x-2 truncate mr-2">
              <button
                onClick={goBack}
                aria-label={strings.records}
                title="Quay lại"
                className="p-1.5 rounded-lg text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-raised)] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="truncate">
                <span className="font-reading text-base sm:text-lg font-semibold text-[var(--color-ink)] truncate block">
                  {displayTitle}
                </span>
                {(() => {
                  const candidate =
                    activeSectionTitle ||
                    strings.recordSectionTitle(richDoc.sections[0]?.title || '');
                  const clean = (candidate || '').trim();
                  const showSub =
                    clean &&
                    clean.toLowerCase() !== (displayTitle || '').trim().toLowerCase() &&
                    clean.toLowerCase() !== 'điển tịch mới' &&
                    !/^chương\s+\d+$/i.test(clean);
                  return showSub ? (
                    <span className="text-[11px] text-[var(--color-astral)] truncate block">
                      {clean}
                    </span>
                  ) : displaySubtitle ? (
                    <span className="text-[11px] text-[var(--color-astral)] truncate block">
                      {displaySubtitle}
                    </span>
                  ) : null;
                })()}
              </div>
            </div>

            {/* Right: Mode Toggle & Utilities */}
            <div className="flex items-center space-x-1 shrink-0">
              {renderFormatButton()}

              {recordRelationships.length > 0 && (
                <button
                  onClick={() =>
                    navigate('records', 'records/relationships', { recordId: record.id })
                  }
                  title={strings.t('Tinh đồ', 'Constellation')}
                  className="h-7 min-w-7 px-1.5 rounded-lg text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-raised)] transition-colors cursor-pointer flex items-center justify-center"
                >
                  <Network className="w-3.5 h-3.5 shrink-0 text-[var(--color-astral)]" />
                </button>
              )}

              <button
                onClick={() => setShowSectionIndexModal(true)}
                title={strings.sectionIndexTooltip}
                className="h-7 min-w-7 px-1.5 rounded-lg text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-raised)] transition-colors cursor-pointer flex items-center justify-center"
              >
                <ListOrdered className="w-3.5 h-3.5 shrink-0" />
              </button>

              <button
                onClick={handleBookmarkCurrentPosition}
                title={
                  currentBookmark
                    ? strings.t('Đã đánh dấu - Nhấn để gỡ', 'Bookmarked - Click to remove')
                    : strings.bookmarkPosition
                }
                className={`h-7 min-w-7 px-1.5 rounded-lg transition-colors cursor-pointer flex items-center justify-center ${
                  currentBookmark
                    ? 'text-[var(--color-astral)] bg-[var(--color-astral)]/15 hover:bg-[var(--color-astral)]/25'
                    : 'text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-raised)]'
                }`}
              >
                {currentBookmark ? (
                  <BookmarkCheck className="w-3.5 h-3.5 shrink-0 text-[var(--color-astral)]" />
                ) : (
                  <BookmarkPlus className="w-3.5 h-3.5 shrink-0" />
                )}
              </button>
            </div>
          </div>

          {/* Full-width format slide-down drawer & backdrop */}
          {renderFormatDrawer()}
        </header>

        {/* Central Kindle Reading Area - Strictly Screen-Fitted, ZERO vertical scroll, NO cut-off */}
        <div className="flex-1 w-full relative overflow-hidden flex items-center justify-center px-2 sm:px-4 md:px-6 lg:px-8 gap-2 sm:gap-3 md:gap-6">
          {ribbon}
          {/* Desktop/Tablet Left Navigation: Positioned safely in the outer left gutter */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              turnPage(-1);
            }}
            disabled={currentPage <= 0}
            title="Trang trước"
            aria-label="Trang trước"
            className={`hidden sm:flex shrink-0 p-2.5 md:p-3 rounded-full bg-[var(--color-paper-raised)] border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:border-[var(--color-astral)] shadow-sm transition-all cursor-pointer z-30 ${
              currentPage <= 0
                ? 'opacity-20 pointer-events-none'
                : 'hover:scale-105 active:scale-95'
            }`}
          >
            <ChevronLeft className="w-5 h-5 text-inherit" />
          </button>

          {/* Book Page Container - Pure reading column, 100% unobstructed text */}
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="flex-1 max-w-2xl h-full px-4 sm:px-6 md:px-8 py-3 sm:py-5 relative overflow-hidden flex flex-col book-page-container min-w-0"
          >
            {/* Book curl sheen during page flip */}
            {isFlipping && (
              <div
                className={
                  flipDirection === 'backward'
                    ? 'book-curl-sheen-backward'
                    : 'book-curl-sheen-forward'
                }
                aria-hidden="true"
              />
            )}

            {/* Content Area bounded strictly within the screen - click background to toggle toolbars */}
            <div
              ref={contentAreaRef}
              onClick={() => setShowControls((v) => !v)}
              title="Chạm để ẩn/hiện thanh công cụ"
              style={{ ['--reader-scale' as any]: fontScale }}
              className="flex-1 w-full overflow-hidden relative z-20 flex flex-col justify-between cursor-default"
            >
              <div
                key={`page-node-${recordId}-${currentPage}`}
                style={{ ['--reader-scale' as any]: fontScale }}
                className={`w-full flex-1 overflow-hidden flex flex-col justify-start codex-reader-prose ${
                  isFlipping
                    ? flipDirection === 'backward'
                      ? 'animate-book-flip-backward'
                      : 'animate-book-flip-forward'
                    : ''
                }`}
              >
                {currentPageItems.map((item) => (
                  <div
                    key={item.id}
                    className={`w-full transition-all duration-700 ${
                      item.id === highlightedItemId
                        ? 'bg-[var(--color-astral)]/10 ring-2 ring-[var(--color-astral)]/40 rounded-xl p-2 -m-2'
                        : ''
                    }`}
                  >
                    {renderItem(item)}
                  </div>
                ))}
              </div>

              {/* Subtle Running Book Footer */}
              <div className="shrink-0 pt-1 pb-0.5">
                <AstralDivider verticalPadding="pb-1.5" />
                <div className="flex items-center justify-between text-[11px] text-[var(--color-ink-muted)] font-mono">
                  <span className="truncate max-w-[65%] font-sans">
                    {activeSectionTitle || record.title}
                  </span>
                  <span className="shrink-0 font-medium">
                    {currentPage + 1} / {totalPages}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Desktop/Tablet Right Navigation: Positioned safely in the outer right gutter */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              turnPage(1);
            }}
            disabled={currentPage >= totalPages - 1}
            title="Trang sau"
            aria-label="Trang sau"
            className={`hidden sm:flex shrink-0 p-2.5 md:p-3 rounded-full bg-[var(--color-paper-raised)] border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:border-[var(--color-astral)] shadow-sm transition-all cursor-pointer z-30 ${
              currentPage >= totalPages - 1
                ? 'opacity-20 pointer-events-none'
                : 'hover:scale-105 active:scale-95'
            }`}
          >
            <ChevronRight className="w-5 h-5 text-inherit" />
          </button>
        </div>

        {/* Bottom Kindle Footer Bar */}
        <footer
          className={`shrink-0 z-40 bg-[var(--color-paper)]/95 backdrop-blur-md border-t border-[var(--color-border)] px-4 py-2 transition-all duration-300 ${
            showControls
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 translate-y-full pointer-events-none'
          }`}
        >
          <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
            {/* Previous Page Button */}
            <button
              onClick={() => turnPage(-1)}
              disabled={currentPage <= 0}
              className={`flex items-center space-x-1 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                currentPage <= 0
                  ? 'opacity-40 border-transparent text-[var(--color-ink-muted)] cursor-not-allowed'
                  : 'bg-[var(--color-paper-card)] border-[var(--color-border)] text-[var(--color-ink)] hover:border-[var(--color-astral)]'
              }`}
            >
              <ChevronLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Trang trước</span>
            </button>

            {/* Scrubber & Page Counter */}
            <div className="flex-1 flex items-center justify-center space-x-3 max-w-md">
              <input
                type="range"
                min={0}
                max={Math.max(0, totalPages - 1)}
                value={currentPage}
                onChange={(e) => jumpToPage(Number(e.target.value))}
                className="w-full h-1.5 bg-[var(--color-paper-sunken)] rounded-lg appearance-none cursor-pointer accent-[var(--color-astral)]"
                aria-label="Chuyển trang nhanh"
              />
              <span className="text-xs font-mono font-medium text-[var(--color-ink)] whitespace-nowrap">
                {currentPage + 1} / {totalPages}
                <span className="text-[11px] text-[var(--color-ink-muted)] ml-1">
                  ({Math.round(((currentPage + 1) / totalPages) * 100)}%)
                </span>
              </span>
            </div>

            {/* Next Page Button */}
            <button
              onClick={() => turnPage(1)}
              disabled={currentPage >= totalPages - 1}
              className={`flex items-center space-x-1 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                currentPage >= totalPages - 1
                  ? 'opacity-40 border-transparent text-[var(--color-ink-muted)] cursor-not-allowed'
                  : 'bg-[var(--color-paper-card)] border-[var(--color-border)] text-[var(--color-ink)] hover:border-[var(--color-astral)]'
              }`}
            >
              <span className="hidden sm:inline">Trang sau</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </footer>

        {/* Dedicated Paragraph Word Measurer for sub-paragraph word pagination */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none codex-reader-prose"
          style={{
            position: 'absolute',
            top: -99999,
            left: 0,
            width: contentBounds.width > 0 ? `${contentBounds.width}px` : '100%',
            visibility: 'hidden',
            zIndex: -999,
            ['--reader-scale' as any]: fontScale,
          }}
        >
          <p
            ref={wordMeasurerRef}
            className={`font-reading text-[var(--color-ink)] mb-3 ${getFontSizeClass()}`}
            style={{ width: '100%', margin: 0, padding: 0 }}
          />
        </div>

        {/* Dedicated Callout Measurer for word-level pagination of callout blocks */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none codex-reader-prose"
          style={{
            position: 'absolute',
            top: -99999,
            left: 0,
            width: contentBounds.width > 0 ? `${contentBounds.width}px` : '100%',
            visibility: 'hidden',
            zIndex: -999,
            ['--reader-scale' as any]: fontScale,
          }}
        >
          <div
            ref={calloutMeasurerRef}
            className="my-3.5 grimoire-callout px-4 py-2.5 rounded-none shadow-2xs"
            style={{ width: '100%' }}
          >
            <div
              ref={calloutTitleMeasurerRef}
              className={`font-grimoire-title font-bold text-[var(--color-astral)] mb-1.5 ${getCalloutTitleSizeClass()}`}
            />
            <p
              ref={calloutBodyMeasurerRef}
              className={`font-reading text-[var(--color-ink)] whitespace-pre-line leading-relaxed ${getFontSizeClass()}`}
              style={{ width: '100%', margin: 0, padding: 0 }}
            />
          </div>
        </div>

        {/* Off-screen Measurer Container for dynamic page partitioning */}
        <div
          ref={measurerRef}
          aria-hidden="true"
          className="pointer-events-none select-none codex-reader-prose"
          style={{
            position: 'absolute',
            top: -99999,
            left: 0,
            width: contentBounds.width > 0 ? `${contentBounds.width}px` : '100%',
            visibility: 'hidden',
            zIndex: -999,
            ['--reader-scale' as any]: fontScale,
          }}
        >
          {rawItems.map((item) => (
            <div key={item.id} className="w-full mb-3">
              {renderItem(item)}
            </div>
          ))}
        </div>

        {/* Modal for Section Index & Right-sliding Font Drawer */}
        {showSectionIndexModal && createPortal(renderSectionIndexModal(), document.body)}
        {showFontPickerDrawer && createPortal(renderFontPickerDrawer(), document.body)}
      </div>
    );
  }

  // =========================================================================
  // MODE 2: CONTINUOUS SCROLLING VIEW (Unified full-viewport shell across Mobile, Tablet, Desktop)
  // =========================================================================
  return (
    <div className="fixed inset-0 z-50 bg-[var(--color-paper)] flex flex-col overflow-hidden pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]">
      {/* Authentic vintage parchment texture & ambient grimoire lighting covering entire screen */}
      <div className="vintage-parchment-texture" aria-hidden="true" />
      <div className="grimoire-ambient-lighting" aria-hidden="true" />

      {/* Top reader header (pinned at top, tap on reading body to toggle hide/show) */}
      <header
        ref={topNavBarRef}
        onClick={(e) => e.stopPropagation()}
        className={`relative shrink-0 z-40 bg-[var(--color-paper)]/95 backdrop-blur-md border-b border-[var(--color-border)] px-4 py-2.5 transition-all duration-300 ${
          showControls
            ? 'opacity-100 translate-y-0'
            : 'opacity-0 -translate-y-full py-0 border-b-0 overflow-hidden pointer-events-none'
        }`}
      >
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-2 truncate mr-2">
            <button
              onClick={goBack}
              aria-label={strings.records}
              title="Quay lại"
              className="p-1.5 rounded-lg text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-raised)] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="truncate">
              <span className="font-reading text-base sm:text-lg font-semibold text-[var(--color-ink)] truncate block">
                {displayTitle}
              </span>
              {(() => {
                const candidate =
                  activeSectionTitle ||
                  strings.recordSectionTitle(richDoc.sections[0]?.title || '');
                const clean = (candidate || '').trim();
                const showSub =
                  clean &&
                  clean.toLowerCase() !== (displayTitle || '').trim().toLowerCase() &&
                  clean.toLowerCase() !== 'điển tịch mới' &&
                  !/^chương\s+\d+$/i.test(clean);
                return showSub ? (
                  <span className="text-[11px] text-[var(--color-astral)] truncate block">
                    {clean}
                  </span>
                ) : displaySubtitle ? (
                  <span className="text-[11px] text-[var(--color-astral)] truncate block">
                    {displaySubtitle}
                  </span>
                ) : null;
              })()}
            </div>
          </div>

          <div className="flex items-center space-x-1 shrink-0">
            {renderFormatButton()}

            {recordRelationships.length > 0 && (
              <button
                onClick={() =>
                  navigate('records', 'records/relationships', { recordId: record.id })
                }
                title={strings.t('Tinh đồ', 'Constellation')}
                className="h-7 min-w-7 px-1.5 rounded-lg text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-raised)] transition-colors cursor-pointer flex items-center justify-center"
              >
                <Network className="w-3.5 h-3.5 shrink-0 text-[var(--color-astral)]" />
              </button>
            )}
            <button
              onClick={() => setShowSectionIndexModal(true)}
              title={strings.sectionIndexTooltip}
              className="h-7 min-w-7 px-1.5 rounded-lg text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-raised)] transition-colors cursor-pointer flex items-center justify-center"
            >
              <ListOrdered className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              onClick={handleBookmarkCurrentPosition}
              title={
                currentBookmark
                  ? strings.t('Đã đánh dấu - Nhấn để gỡ', 'Bookmarked - Click to remove')
                  : strings.bookmarkPosition
              }
              className={`h-7 min-w-7 px-1.5 rounded-lg transition-colors cursor-pointer flex items-center justify-center ${
                currentBookmark
                  ? 'text-[var(--color-astral)] bg-[var(--color-astral)]/15 hover:bg-[var(--color-astral)]/25'
                  : 'text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-raised)]'
              }`}
            >
              {currentBookmark ? (
                <BookmarkCheck className="w-3.5 h-3.5 shrink-0 text-[var(--color-astral)]" />
              ) : (
                <BookmarkPlus className="w-3.5 h-3.5 shrink-0" />
              )}
            </button>
          </div>
        </div>

        {/* Full-width format slide-down drawer & backdrop */}
        {renderFormatDrawer()}
      </header>

      {/* Progress line fixed at the top of the reader viewport */}
      <div className="shrink-0 h-[2.5px] w-full bg-[var(--color-paper-sunken)] z-40">
        <div
          className="h-full bg-[var(--color-astral)] transition-all duration-150"
          style={{ width: `${scrollProgress * 100}%` }}
        />
      </div>

      <div className="relative w-full h-0 z-30">{ribbon}</div>

      {/* Unified Scrollable Container for Continuous Mode */}
      <div
        ref={scrollContainerRef}
        data-scrollable="reader"
        data-reader-page={currentPage}
        data-active-section-id={activeSectionId}
        onClick={handleContinuousTap}
        className={`flex-1 w-full overflow-y-auto overflow-x-hidden relative z-20 cursor-default ${
          isFlipping ? 'book-page-container' : ''
        }`}
      >
        {/* Book curl sheen during page flip */}
        {isFlipping && (
          <div
            className={
              flipDirection === 'backward'
                ? 'book-curl-sheen-backward'
                : 'book-curl-sheen-forward'
            }
            aria-hidden="true"
          />
        )}

        {/* Reader Content Body for Continuous Mode */}
        <div
          key={`continuous-${recordId}`}
          style={{ ['--reader-scale' as any]: fontScale }}
          className={`max-w-2xl mx-auto px-5 pt-8 pb-32 space-y-4 codex-reader-prose ${
            isFlipping
              ? flipDirection === 'backward'
                ? 'animate-book-flip-backward'
                : 'animate-book-flip-forward'
              : ''
          }`}
        >
          {rawItems.map((item) => (
            <div
              key={item.id}
              ref={(el) => {
                itemRefs.current[item.id] = el;
                if ('sectionId' in item && item.sectionId) {
                  if (!sectionRefs.current[item.sectionId] || item.type === 'section_heading') {
                    sectionRefs.current[item.sectionId] = el;
                  }
                }
              }}
              className={`w-full transition-all duration-700 ${
                item.id === highlightedItemId
                  ? 'bg-[var(--color-astral)]/10 ring-2 ring-[var(--color-astral)]/40 rounded-xl p-2.5 -m-2.5 shadow-xs'
                  : ''
              }`}
            >
              {renderItem(item)}
            </div>
          ))}
        </div>
      </div>

      {/* Translucent Back-to-Top Floating Button in Bottom-Right Corner */}
      <button
        type="button"
        onClick={() => {
          scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        aria-label={strings.t('Trở về đầu trang', 'Back to top')}
        title={strings.t('Trở về đầu trang', 'Back to top')}
        className={`absolute bottom-[calc(1.25rem+env(safe-area-inset-bottom,0px))] right-5 sm:bottom-[calc(1.75rem+env(safe-area-inset-bottom,0px))] sm:right-7 z-40 p-3 rounded-full border border-[var(--color-astral)]/40 bg-[var(--color-paper-card)] backdrop-blur-[2px] text-[var(--color-astral)] shadow-md transition-all duration-300 cursor-pointer flex items-center justify-center ${
          showScrollTopBtn
            ? 'opacity-55 hover:opacity-100 hover:bg-[var(--color-paper-raised)]/95 active:scale-95 translate-y-0 pointer-events-auto'
            : 'opacity-0 translate-y-3 pointer-events-none'
        }`}
      >
        <ArrowUp className="w-5 h-5" />
      </button>

      {/* Section Index Modal & Right-sliding Font Drawer */}
      {showSectionIndexModal && createPortal(renderSectionIndexModal(), document.body)}
      {showFontPickerDrawer && createPortal(renderFontPickerDrawer(), document.body)}
    </div>
  );
};
