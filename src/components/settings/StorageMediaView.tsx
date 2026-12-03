import React, { useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { AstralDivider } from '../layout/AstralDivider';
import { InfoRow } from '../common/PageKit';
import { ArrowLeft } from 'lucide-react';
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
        labelVi: 'Bản thảo đang viết',
        labelEn: 'Active Script Draft',
      },
      {
        key: STORAGE_KEYS.SCRIPTS_VERSIONS,
        labelVi: 'Lịch sử bản thảo',
        labelEn: 'Script Version History',
      },
      {
        key: STORAGE_KEYS.LIVES_COLLECTION,
        labelVi: 'Nhân vật',
        labelEn: 'Lives Collection',
      },
      {
        key: STORAGE_KEYS.BOOKSHELF_STATE,
        labelVi: 'Tàng thư & dấu trang',
        labelEn: 'Bookshelf & Bookmarks',
      },
      {
        key: STORAGE_KEYS.RECORDS_RUNTIME,
        labelVi: 'Tiến độ đọc',
        labelEn: 'Reading Progress & Discovery',
      },
      {
        key: STORAGE_KEYS.IDENTITY_STATE,
        labelVi: 'Danh tính & thành tựu',
        labelEn: 'Bearer Identity & Achievements',
      },
      {
        key: STORAGE_KEYS.RECOVERY_SNAPSHOT,
        labelVi: 'Điểm hoàn tác',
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

  const sectionLabel =
    'text-xs uppercase tracking-[0.2em] text-[var(--color-ink-muted)] font-semibold mb-3';

  const rows: { key: string; label: string; bytes: number; tone: 'app' | 'user' }[] = [
    {
      key: 'bundle',
      label: strings.t('Điển tịch & hình ảnh', 'Codex & images'),
      bytes: stats.codexBundledBytes + stats.assetsBundledBytes,
      tone: 'app',
    },
    {
      key: 'system',
      label: strings.t('Cài đặt & cập nhật thế giới', 'Settings & world updates'),
      bytes: stats.appLocalStorageBytes,
      tone: 'app',
    },
    ...stats.userBreakdown.map((item) => ({
      key: item.key,
      label: strings.t(item.labelVi, item.labelEn),
      bytes: item.bytes,
      tone: 'user' as const,
    })),
  ];

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 animate-fade-in">
      <button
        onClick={goBack}
        className="inline-flex items-center gap-2 text-xs text-[var(--color-ink-secondary)] hover:text-[var(--color-astral)] transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{strings.t('Cài đặt', 'Settings')}</span>
      </button>
      <h1 className="mt-4 text-2xl sm:text-3xl font-reading font-semibold text-[var(--color-ink)]">
        {strings.t('Bộ Nhớ', 'Storage')}
      </h1>
      <AstralDivider verticalPadding="pt-2" />

      {/* Tổng quan */}
      <section className="mt-8">
        <div className={sectionLabel}>{strings.t('Tổng quan', 'Overview')}</div>
        <div className="border-y border-[var(--color-border)] py-4 space-y-4">
          <div className="flex items-baseline justify-between gap-3 flex-wrap">
            <div className="font-mono text-2xl font-bold text-[var(--color-ink)]">
              {formatStorageSize(stats.totalUsedBytes)}
              <span className="text-xs font-normal text-[var(--color-ink-muted)]">
                {' '}/ {formatStorageSize(TOTAL_LOCAL_CAPACITY_BYTES)}
              </span>
            </div>
            <div className="text-xs text-[var(--color-ink-secondary)]">
              {strings.t('Còn trống', 'Free')}{' '}
              <span className="font-mono text-[var(--color-ink)]">{formatStorageSize(stats.remainingBytes)}</span>
            </div>
          </div>

          <div className="w-full bg-[var(--color-paper-sunken)] h-2.5 rounded-full overflow-hidden flex border border-[var(--color-border)]">
            <div style={{ width: `${stats.appPercent}%` }} className="bg-[var(--color-astral)] h-full transition-all duration-500" />
            <div style={{ width: `${stats.userPercent}%` }} className="bg-[var(--color-star)] h-full transition-all duration-500" />
          </div>

          <div className="flex items-center gap-5 flex-wrap text-xs text-[var(--color-ink-secondary)]">
            <span className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--color-astral)]" />
              {strings.t('Ứng dụng', 'App')}{' '}
              <span className="font-mono text-[var(--color-ink)]">{formatStorageSize(stats.appTotalBytes)}</span>
            </span>
            <span className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--color-star)]" />
              {strings.t('Của bạn', 'Yours')}{' '}
              <span className="font-mono text-[var(--color-ink)]">{formatStorageSize(stats.userBytes)}</span>
            </span>
          </div>
        </div>
      </section>

      {/* Chi tiết */}
      <section className="mt-8">
        <div className={sectionLabel}>{strings.t('Chi tiết', 'Details')}</div>
        <div className="space-y-2.5">
          {rows.map((row) => (
            <InfoRow
              key={row.key}
              dot={
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    row.tone === 'app' ? 'bg-[var(--color-astral)]' : 'bg-[var(--color-star)]'
                  }`}
                />
              }
              label={row.label}
              value={<span className="font-mono font-normal text-[var(--color-ink-secondary)]">{formatStorageSize(row.bytes)}</span>}
            />
          ))}
        </div>
      </section>
    </div>
  );
};
