import React, { useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { CodexFrame } from '../layout/CodexFrame';
import {
  ArrowLeft,
  Cpu,
  UserCheck,
  Database,
  CheckCircle2,
} from 'lucide-react';
import { STORAGE_KEYS } from '../../services/storage';
import { CODEX_RECORDS } from '../../data/codex';
import { FRAME_BASE64_MAP, STATIC_ASSET_TOTAL_BYTES } from '../../data/frames';
import { CODEX_IMAGE_BASE64_MAP } from '../../data/codex-images';

function getByteSize(str: string): number {
  if (!str) return 0;
  try {
    return new Blob([str]).size;
  } catch {
    return str.length * 2;
  }
}

function formatStorageSize(bytes: number): string {
  if (bytes <= 0) return '0 KB';
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb < 10 ? kb.toFixed(2) : kb.toFixed(1)} KB`;
  }
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

// Hạn mức bộ nhớ cục bộ tiêu chuẩn (10 MB bao gồm gói dữ liệu ứng dụng ngoại tuyến + vùng lưu trữ LocalStorage 5 MB)
const TOTAL_LOCAL_CAPACITY_BYTES = 10 * 1024 * 1024;

export const StorageMediaView: React.FC = () => {
  const { goBack, strings } = useApp();

  const stats = useMemo(() => {
    // 1. Dung lượng gốc của ứng dụng (Điển tịch đóng gói + Khung & Minh họa .webp + ảnh động trong bộ nhớ)
    const codexBundledBytes = getByteSize(JSON.stringify(CODEX_RECORDS));
    const uniqueDynamicAssets = new Set<string>(
      [...Object.values(FRAME_BASE64_MAP), ...Object.values(CODEX_IMAGE_BASE64_MAP)].filter((v) =>
        v.startsWith('data:image/')
      )
    );
    let assetsBundledBytes = STATIC_ASSET_TOTAL_BYTES;
    uniqueDynamicAssets.forEach((val) => {
      assetsBundledBytes += getByteSize(val);
    });

    // 2. Phân loại các khóa trong LocalStorage thành: Hệ thống/App vs Dữ liệu người dùng
    const userKeyMap: { key: string; labelVi: string; labelEn: string }[] = [
      {
        key: STORAGE_KEYS.SCRIPTS_DRAFT,
        labelVi: 'Bản thảo đang viết (Draft)',
        labelEn: 'Active Script Draft',
      },
      {
        key: STORAGE_KEYS.SCRIPTS_VERSIONS,
        labelVi: 'Lịch sử phiên bản Bản thảo',
        labelEn: 'Script Version History',
      },
      {
        key: STORAGE_KEYS.LIVES_COLLECTION,
        labelVi: 'Hồ sơ Nhân vật (Sinh mệnh)',
        labelEn: 'Lives Collection',
      },
      {
        key: STORAGE_KEYS.BOOKSHELF_STATE,
        labelVi: 'Tủ sách, Bộ sưu tập & Dấu trang',
        labelEn: 'Bookshelf & Bookmarks',
      },
      {
        key: STORAGE_KEYS.RECORDS_RUNTIME,
        labelVi: 'Tiến độ đọc & Khám phá Điển tịch',
        labelEn: 'Reading Progress & Discovery',
      },
      {
        key: STORAGE_KEYS.IDENTITY_STATE,
        labelVi: 'Danh tính Ký giả & Thành tựu',
        labelEn: 'Bearer Identity & Achievements',
      },
      {
        key: STORAGE_KEYS.RECOVERY_SNAPSHOT,
        labelVi: 'Bản chụp khôi phục dự phòng',
        labelEn: 'Recovery Snapshot',
      },
    ];

    const userKeySet = new Set(userKeyMap.map((u) => u.key));

    let userBytes = 0;
    const userBreakdown = userKeyMap.map((item) => {
      const raw =
        typeof localStorage !== 'undefined' ? localStorage.getItem(item.key) || '' : '';
      const bytes = raw ? getByteSize(item.key) + getByteSize(raw) : 0;
      userBytes += bytes;
      return {
        ...item,
        bytes,
      };
    });

    let appLocalStorageBytes = 0;
    if (typeof localStorage !== 'undefined') {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || userKeySet.has(k)) continue;
        const v = localStorage.getItem(k) || '';
        appLocalStorageBytes += getByteSize(k) + getByteSize(v);
      }
    }

    const appTotalBytes = codexBundledBytes + assetsBundledBytes + appLocalStorageBytes;
    const totalUsedBytes = appTotalBytes + userBytes;
    const remainingBytes = Math.max(0, TOTAL_LOCAL_CAPACITY_BYTES - totalUsedBytes);

    const appPercent = Math.min(
      100,
      Math.max(1, (appTotalBytes / TOTAL_LOCAL_CAPACITY_BYTES) * 100)
    );
    const userPercent = Math.min(
      100 - appPercent,
      userBytes > 0 ? Math.max(0.5, (userBytes / TOTAL_LOCAL_CAPACITY_BYTES) * 100) : 0
    );

    return {
      appTotalBytes,
      codexBundledBytes,
      assetsBundledBytes,
      appLocalStorageBytes,
      userBytes,
      remainingBytes,
      totalUsedBytes,
      appPercent,
      userPercent,
      userBreakdown,
    };
  }, []);

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 animate-fade-in space-y-6">
      {/* Back button */}
      <button
        onClick={goBack}
        className="inline-flex items-center gap-2 text-xs text-[var(--color-ink-secondary)] hover:text-[var(--color-astral)] transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{strings.t('Quay lại Cài đặt', 'Back to Settings')}</span>
      </button>

      {/* 3 Main Storage Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Card 1: App Size on Device */}
        <CodexFrame className="p-5 bg-[var(--color-paper-raised)] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase text-[var(--color-ink-secondary)] font-semibold">
              {strings.t('Dung lượng App trên máy', 'App Size on Device')}
            </span>
            <div className="p-1.5 rounded-lg bg-[var(--color-astral)]/15 text-[var(--color-astral)]">
              <Cpu className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-mono font-bold text-[var(--color-ink)]">
            {formatStorageSize(stats.appTotalBytes)}
          </div>
          <p className="text-[11px] text-[var(--color-ink-muted)] font-reading leading-relaxed">
            {strings.t(
              'Bao gồm Điển tịch gốc, tài nguyên hệ thống và bản cập nhật thế giới.',
              'Includes core Codex records, system assets, and world updates.'
            )}
          </p>
        </CodexFrame>

        {/* Card 2: User Data Usage */}
        <CodexFrame className="p-5 bg-[var(--color-paper-raised)] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase text-[var(--color-ink-secondary)] font-semibold">
              {strings.t('Dữ liệu người dùng', 'User Data Usage')}
            </span>
            <div className="p-1.5 rounded-lg bg-[var(--color-astral)]/15 text-[var(--color-astral)]">
              <UserCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-mono font-bold text-[var(--color-ink)]">
            {formatStorageSize(stats.userBytes)}
          </div>
          <p className="text-[11px] text-[var(--color-ink-muted)] font-reading leading-relaxed">
            {strings.t(
              'Bản thảo, nhân vật Sinh mệnh, Tủ sách, dấu trang và hồ sơ Ký giả.',
              'Scripts, Lives profiles, Bookshelf, bookmarks, and Bearer profile.'
            )}
          </p>
        </CodexFrame>

        {/* Card 3: Remaining Capacity */}
        <CodexFrame className="p-5 bg-[var(--color-paper-raised)] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase text-[var(--color-ink-secondary)] font-semibold">
              {strings.t('Dung lượng còn lại', 'Remaining Capacity')}
            </span>
            <div className="p-1.5 rounded-lg bg-[var(--color-astral)]/15 text-[var(--color-astral)]">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-mono font-bold text-[var(--color-ink)]">
            {formatStorageSize(stats.remainingBytes)}
          </div>
          <p className="text-[11px] text-[var(--color-ink-muted)] font-reading leading-relaxed">
            {strings.t(
              'Không gian bộ nhớ cục bộ khả dụng để lưu thêm dữ liệu mới.',
              'Available local storage capacity for new personal data.'
            )}
          </p>
        </CodexFrame>
      </div>

      {/* Visual Progress Bar & Summary */}
      <CodexFrame className="p-6 bg-[var(--color-paper-raised)] space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 text-xs font-mono uppercase text-[var(--color-ink-secondary)] font-semibold">
            <Database className="w-4 h-4 text-[var(--color-astral)]" />
            <span>
              {strings.t('Phân Bổ Bộ Nhớ Cục Bộ', 'Local Storage Allocation')}
            </span>
          </div>
          <span className="text-xs font-mono text-[var(--color-ink-muted)]">
            {strings.t('Đã dùng', 'Used')}{' '}
            <strong className="text-[var(--color-ink)]">
              {formatStorageSize(stats.totalUsedBytes)}
            </strong>{' '}
            / {formatStorageSize(TOTAL_LOCAL_CAPACITY_BYTES)}
          </span>
        </div>

        {/* Stacked Bar */}
        <div className="w-full bg-[var(--color-paper-sunken)] h-3 rounded-full overflow-hidden flex border border-[var(--color-border)]">
          <div
            style={{ width: `${stats.appPercent}%` }}
            className="bg-[var(--color-astral)] h-full transition-all duration-500"
            title={`${strings.t('Dung lượng App trên máy', 'App on device')}: ${formatStorageSize(stats.appTotalBytes)}`}
          />
          <div
            style={{ width: `${stats.userPercent}%` }}
            className="bg-[var(--color-star)] h-full transition-all duration-500"
            title={`${strings.t('Dữ liệu người dùng', 'User data')}: ${formatStorageSize(stats.userBytes)}`}
          />
        </div>

        {/* Legend */}
        <div className="flex items-center gap-6 flex-wrap text-xs font-reading">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--color-astral)] inline-block" />
            <span className="text-[var(--color-ink-secondary)]">
              {strings.t('Ứng dụng trên máy:', 'App on device:')}{' '}
              <strong className="font-mono text-[var(--color-ink)]">
                {formatStorageSize(stats.appTotalBytes)}
              </strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--color-star)] inline-block" />
            <span className="text-[var(--color-ink-secondary)]">
              {strings.t('Dữ liệu người dùng:', 'User data:')}{' '}
              <strong className="font-mono text-[var(--color-ink)]">
                {formatStorageSize(stats.userBytes)}
              </strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--color-paper-sunken)] border border-[var(--color-border)] inline-block" />
            <span className="text-[var(--color-ink-secondary)]">
              {strings.t('Còn trống:', 'Free:')}{' '}
              <strong className="font-mono text-[var(--color-ink)]">
                {formatStorageSize(stats.remainingBytes)}
              </strong>
            </span>
          </div>
        </div>
      </CodexFrame>

      {/* Detailed Breakdown */}
      <CodexFrame className="p-6 bg-[var(--color-paper-raised)] space-y-4">
        <h3 className="text-xs font-mono uppercase text-[var(--color-ink-muted)] font-semibold">
          {strings.t('Chi Tiết Dung Lượng Từng Mục', 'Detailed Storage Breakdown')}
        </h3>

        <div className="divide-y divide-[var(--color-border)] text-xs">
          {/* System items */}
          <div className="py-2.5 flex items-center justify-between gap-4">
            <div>
              <span className="font-semibold text-[var(--color-ink)] font-reading block">
                {strings.t('Điển tịch & Tài nguyên hình ảnh của App', 'Bundled Codex & App Assets')}
              </span>
              <span className="text-[11px] text-[var(--color-ink-muted)] font-reading">
                {strings.t(
                  'Dữ liệu văn bản Điển tịch, khung viền và minh họa tích hợp sẵn trên máy',
                  'Built-in Codex texts, frames, and illustrations stored on device'
                )}
              </span>
            </div>
            <span className="font-mono font-semibold text-[var(--color-astral)] shrink-0">
              {formatStorageSize(stats.codexBundledBytes + stats.assetsBundledBytes)}
            </span>
          </div>

          <div className="py-2.5 flex items-center justify-between gap-4">
            <div>
              <span className="font-semibold text-[var(--color-ink)] font-reading block">
                {strings.t('Cấu hình hệ thống & Bản cập nhật thế giới', 'System Config & World Updates')}
              </span>
              <span className="text-[11px] text-[var(--color-ink-muted)] font-reading">
                {strings.t(
                  'Cài đặt giao diện và dữ liệu Điển tịch mở rộng lưu trong bộ nhớ cục bộ',
                  'Appearance settings and expanded World Codex overlays in local storage'
                )}
              </span>
            </div>
            <span className="font-mono font-semibold text-[var(--color-astral)] shrink-0">
              {formatStorageSize(stats.appLocalStorageBytes)}
            </span>
          </div>

          {/* User items */}
          {stats.userBreakdown.map((item) => (
            <div key={item.key} className="py-2.5 flex items-center justify-between gap-4">
              <div>
                <span className="font-semibold text-[var(--color-ink)] font-reading block">
                  {strings.t(item.labelVi, item.labelEn)}
                </span>
                <span className="text-[10px] font-mono text-[var(--color-ink-muted)]">
                  {item.key}
                </span>
              </div>
              <span className="font-mono font-semibold text-[var(--color-ink)] shrink-0">
                {formatStorageSize(item.bytes)}
              </span>
            </div>
          ))}
        </div>
      </CodexFrame>
    </div>
  );
};
