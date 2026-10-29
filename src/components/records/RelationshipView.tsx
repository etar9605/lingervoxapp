import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  resolveRelationshipsForRecord,
  resolveRecordTargetMeta,
} from '../../utils/relationshipResolver';
import { CODEX_RECORDS } from '../../data/codex';
import {
  ArrowLeft,
  Network,
  List,
  Sparkles,
} from 'lucide-react';

interface RelationshipViewProps {
  recordId?: string;
}

export const RelationshipView: React.FC<RelationshipViewProps> = ({ recordId: propRecordId }) => {
  const { strings, route, navigate, goBack, worldOverlayRecords, showToast } = useApp();

  const initialRecordId =
    propRecordId || route.params?.recordId || Object.keys(CODEX_RECORDS)[0] || 'record_ayinviel';
  const [centerRecordId, setCenterRecordId] = useState<string>(initialRecordId);
  const [graphMode, setGraphMode] = useState(true);

  // Sync if route param changes
  React.useEffect(() => {
    const routeId = propRecordId || route.params?.recordId;
    if (routeId && routeId !== centerRecordId) {
      setCenterRecordId(routeId);
    }
  }, [propRecordId, route.params?.recordId]);

  const centerMeta = useMemo(
    () => resolveRecordTargetMeta(centerRecordId, worldOverlayRecords),
    [centerRecordId, worldOverlayRecords]
  );

  const relationships = useMemo(
    () => resolveRelationshipsForRecord(centerRecordId, worldOverlayRecords),
    [centerRecordId, worldOverlayRecords]
  );

  const handleTapCharacter = (targetId: string, name: string) => {
    const meta = resolveRecordTargetMeta(targetId, worldOverlayRecords);
    if (meta.exists) {
      navigate('records', 'records/reader', { recordId: targetId });
    } else {
      showToast(
        strings.t(
          `Điển tịch của "${name}" (${targetId}) chưa được khai mở trong phiên bản hiện tại.`,
          `Record for "${name}" (${targetId}) is not yet unlocked in the current version.`
        )
      );
    }
  };

  // Compute radial constellation coordinates (x%, y%) for N nodes around (50%, 50%)
  const positionedNodes = useMemo(() => {
    const count = relationships.length;
    if (count === 0) return [];

    return relationships.map((rel, idx) => {
      let x = 50;
      let y = 18;

      if (count === 1) {
        x = 50;
        y = 18;
      } else if (count === 2) {
        x = idx === 0 ? 50 : 50;
        y = idx === 0 ? 16 : 84;
      } else if (count === 3) {
        const coords = [
          { x: 50, y: 15 },
          { x: 22, y: 80 },
          { x: 78, y: 80 },
        ];
        x = coords[idx].x;
        y = coords[idx].y;
      } else if (count === 4) {
        const coords = [
          { x: 50, y: 14 },
          { x: 80, y: 50 },
          { x: 50, y: 86 },
          { x: 20, y: 50 },
        ];
        x = coords[idx].x;
        y = coords[idx].y;
      } else {
        // General radial layout starting from top (-90 deg)
        const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / count;
        const radiusX = 34;
        const radiusY = 35;
        x = Math.round(50 + radiusX * Math.cos(angle));
        y = Math.round(50 + radiusY * Math.sin(angle));
      }

      const meta = resolveRecordTargetMeta(rel.targetId, worldOverlayRecords);
      return {
        ...rel,
        x,
        y,
        exists: meta.exists,
        resolvedTitle: rel.name || meta.title,
        resolvedSubtitle: rel.subtitle || meta.subtitle,
      };
    });
  }, [relationships, worldOverlayRecords]);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-5 pt-4 pb-28 animate-fade-in">
      {/* Top Header */}
      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
        <div className="flex items-center space-x-2.5 min-w-0">
          <button
            onClick={goBack}
            aria-label={strings.records}
            className="p-2 rounded-lg text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-raised)] transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="font-reading text-xl sm:text-2xl font-semibold text-[var(--color-ink)] truncate flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[var(--color-astral)] shrink-0" />
              <span>{strings.t('Tinh đồ', 'Constellation')} · {centerMeta.title}</span>
            </h1>
          </div>
        </div>
      </div>

      {/* Segmented Mode Selector */}
      <div className="w-full mb-5">
        <div className="flex p-1 rounded-xl bg-[var(--color-paper-sunken)] border border-[var(--color-border)] w-full">
          <button
            type="button"
            onClick={() => setGraphMode(true)}
            className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center space-x-1.5 cursor-pointer ${
              graphMode
                ? 'bg-[var(--color-paper-raised)] text-[var(--color-ink)] shadow-xs'
                : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            <Network className="w-4 h-4 text-[var(--color-astral)]" />
            <span>{strings.graph}</span>
          </button>
          <button
            type="button"
            onClick={() => setGraphMode(false)}
            className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center space-x-1.5 cursor-pointer ${
              !graphMode
                ? 'bg-[var(--color-paper-raised)] text-[var(--color-ink)] shadow-xs'
                : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            <List className="w-4 h-4 text-[var(--color-astral)]" />
            <span>{strings.list}</span>
          </button>
        </div>
      </div>

      {positionedNodes.length === 0 ? (
        <div className="p-10 rounded-2xl border border-[var(--color-border)] bg-[var(--color-paper-raised)] text-center space-y-2">
          <Network className="w-8 h-8 text-[var(--color-ink-muted)] mx-auto opacity-60" />
          <div className="font-reading text-base font-semibold text-[var(--color-ink)]">
            {strings.t(
              'Chưa có mối quan hệ nào được ghi nhận cho Điển tịch này.',
              'No relationships recorded for this entry yet.'
            )}
          </div>
        </div>
      ) : graphMode ? (
        <div className="space-y-4">
          {/* Interactive Constellation Canvas */}
          <div className="relative w-full h-[480px] sm:h-[540px] rounded-2xl border border-[var(--color-border)] bg-[var(--color-paper-raised)] overflow-hidden flex items-center justify-center shadow-inner">
            {/* Subtle orbital rings & lines */}
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <circle
                cx="50%"
                cy="50%"
                r="34%"
                fill="none"
                stroke="var(--color-border)"
                strokeWidth="1"
                strokeDasharray="3 6"
                opacity="0.6"
              />
              <circle
                cx="50%"
                cy="50%"
                r="16%"
                fill="none"
                stroke="var(--color-border)"
                strokeWidth="1"
                opacity="0.35"
              />
              {positionedNodes.map((node, i) => (
                <g key={`line-${node.targetId}-${i}`}>
                  <line
                    x1="50%"
                    y1="50%"
                    x2={`${node.x}%`}
                    y2={`${node.y}%`}
                    stroke="var(--color-astral)"
                    strokeWidth="1.75"
                    strokeDasharray="5 4"
                    opacity="0.65"
                  />
                  <circle
                    cx={`${(50 + node.x) / 2}%`}
                    cy={`${(50 + node.y) / 2}%`}
                    r="3"
                    fill="var(--color-astral)"
                    opacity="0.7"
                  />
                </g>
              ))}
            </svg>

            {/* Center Node */}
            <div
              onClick={() => handleTapCharacter(centerRecordId, centerMeta.title)}
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 sm:w-28 sm:h-28 rounded-full border-2 border-[var(--color-astral)] bg-[var(--color-paper)] shadow-lg flex flex-col items-center justify-center p-2 text-center z-20 cursor-pointer hover:scale-105 transition-all group"
            >
              <div className="font-reading text-base sm:text-lg font-bold text-[var(--color-ink)] group-hover:text-[var(--color-astral)] transition-colors line-clamp-2 px-1">
                {centerMeta.title}
              </div>
            </div>

            {/* Satellite Nodes */}
            {positionedNodes.map((node, idx) => (
              <div
                key={`${node.targetId}-${idx}`}
                style={{
                  left: `${node.x}%`,
                  top: `${node.y}%`,
                }}
                onClick={() => handleTapCharacter(node.targetId, node.resolvedTitle)}
                className="absolute -translate-x-1/2 -translate-y-1/2 z-10 w-24 h-24 sm:w-32 sm:h-32 rounded-full border border-[var(--color-border-strong)] hover:border-[var(--color-astral)] bg-[var(--color-paper)]/95 backdrop-blur-xs flex flex-col items-center justify-center p-2 text-center shadow-sm hover:shadow-md transition-all cursor-pointer group hover:scale-105"
              >
                <div className="font-reading text-xs sm:text-sm font-bold text-[var(--color-astral)] group-hover:opacity-80 transition-opacity line-clamp-2 px-1 leading-snug">
                  {node.resolvedTitle}
                </div>

                <div className="text-[10px] sm:text-[11px] font-medium text-[var(--color-ink-secondary)] mt-1 px-1.5 py-0.5 rounded-full bg-[var(--color-astral)]/10 text-[var(--color-astral)] max-w-[90%] truncate">
                  {node.relation}
                </div>
              </div>
            ))}
          </div>

          {/* Quick Cards below Graph */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {positionedNodes.map((rel, idx) => (
              <div
                key={`legend-${rel.targetId}-${idx}`}
                onClick={() => handleTapCharacter(rel.targetId, rel.resolvedTitle)}
                className="p-3.5 rounded-2xl border border-[var(--color-border)] hover:border-[var(--color-astral)] bg-[var(--color-paper-raised)] transition-all cursor-pointer flex items-center justify-between gap-3 group"
              >
                <div className="min-w-0 flex-1 flex items-center justify-between gap-2">
                  <span className="font-reading text-base font-bold text-[var(--color-astral)] group-hover:opacity-80 transition-opacity truncate">
                    {rel.resolvedTitle}
                  </span>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[var(--color-astral)]/12 text-[var(--color-astral)] shrink-0">
                    {rel.relation}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {positionedNodes.map((rel, idx) => (
            <div
              key={`list-${rel.targetId}-${idx}`}
              onClick={() => handleTapCharacter(rel.targetId, rel.resolvedTitle)}
              className="p-4 rounded-2xl border border-[var(--color-border)] hover:border-[var(--color-astral)] bg-[var(--color-paper-raised)] transition-all cursor-pointer flex items-center justify-between gap-4 group shadow-2xs"
            >
              <div className="min-w-0 flex-1 flex items-center justify-between gap-3 flex-wrap">
                <span className="font-reading text-lg font-bold text-[var(--color-astral)] group-hover:opacity-80 transition-opacity">
                  {rel.resolvedTitle}
                </span>
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[var(--color-astral)]/15 text-[var(--color-astral)]">
                  {rel.relation}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
