import React from 'react';
import { useApp } from '../../context/AppContext';
import { CodexFrame } from '../layout/CodexFrame';
import { AstralDivider } from '../layout/AstralDivider';
import {
  Globe,
  Download,
  Database,
  HardDrive,
  Info,
  ChevronRight,
  BookOpen,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { AppAppearance } from '../../types';

export const SettingsIndexView: React.FC = () => {
  const {
    settings,
    updateSettings,
    navigate,
    strings,
    isCreatorAdmin,
    worldUpdates,
    isCheckingOnlineUpdate,
    checkForOnlineWorldUpdate,
  } = useApp();

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 animate-fade-in space-y-8">
      {/* Group 1: Appearance & Reader Preferences */}
      <div className="space-y-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-ink-muted)] px-1">
          {strings.t('Giao Diện & Trải Nghiệm Đọc', 'Appearance & Reader Experience')}
        </h2>

        <CodexFrame className="p-5 sm:p-6 bg-[var(--color-paper-raised)] flex flex-col gap-3.5">
          {/* Theme mode - No icons inside buttons, no English in parentheses */}
        <div className="space-y-2">
          <label className="text-xs text-[var(--color-ink-secondary)] block font-medium">
            {strings.t('Chế độ màu sắc', 'Color Theme')}
          </label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'system', label: strings.t('Hệ thống', 'System') },
              { id: 'light', label: strings.t('Mực Sáng', 'Light') },
              { id: 'dark', label: strings.t('Mực Tối', 'Dark') },
            ].map(({ id, label }) => (
              <button
                key={id}
                onClick={() => updateSettings({ appearance: id as AppAppearance })}
                className={`flex items-center justify-center p-2.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                  settings.appearance === id
                    ? 'grimoire-toggle-active'
                    : 'bg-[var(--color-paper-sunken)] border-[var(--color-border)] text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)]'
                }`}
              >
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        <AstralDivider verticalPadding="py-0" />

        {/* Reader Mode - No icons inside buttons, no English in parentheses */}
        <div className="space-y-2">
          <label className="text-xs text-[var(--color-ink-secondary)] block font-medium">
            {strings.t('Chế độ đọc điển tịch', 'Reader Mode')}
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => updateSettings({ readerMode: 'continuous' })}
              className={`flex items-center justify-center p-2.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                settings.readerMode === 'continuous'
                  ? 'grimoire-toggle-active'
                  : 'bg-[var(--color-paper-sunken)] border-[var(--color-border)] text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)]'
              }`}
            >
              <span>{strings.t('Cuộn liên tục', 'Continuous scroll')}</span>
            </button>
            <button
              onClick={() => updateSettings({ readerMode: 'paginated' })}
              className={`flex items-center justify-center p-2.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                settings.readerMode === 'paginated'
                  ? 'grimoire-toggle-active'
                  : 'bg-[var(--color-paper-sunken)] border-[var(--color-border)] text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)]'
              }`}
            >
              <span>{strings.t('Chia trang', 'Paginated')}</span>
            </button>
          </div>
        </div>

        <AstralDivider verticalPadding="py-0" />

        {/* Language switch */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[var(--color-astral)]" />
            <div>
              <span className="text-xs font-semibold text-[var(--color-ink)] block">
                {strings.t('Ngôn ngữ giao diện', 'UI Language')}
              </span>
              <span className="text-[11px] text-[var(--color-ink-muted)]">
                {settings.languageCode === 'vi' ? 'Tiếng Việt' : 'English'}
              </span>
            </div>
          </div>
          <button
            onClick={() =>
              updateSettings({ languageCode: settings.languageCode === 'vi' ? 'en' : 'vi' })
            }
            className="px-3.5 py-1.5 rounded-lg bg-[var(--color-paper-sunken)] border border-[var(--color-border)] text-xs font-semibold text-[var(--color-ink)] hover:border-[var(--color-hover-border)] hover:bg-[var(--color-hover-tint)] transition-all cursor-pointer"
          >
            {settings.languageCode === 'vi' ? 'Switch to English' : 'Chuyển sang Tiếng Việt'}
          </button>
        </div>

        <AstralDivider verticalPadding="py-0" />

        {/* Page turn animation toggle */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[var(--color-astral)]" />
            <div>
              <span className="text-xs font-semibold text-[var(--color-ink)] block">
                {strings.t('Hiệu ứng lật trang', 'Page turn effect')}
              </span>
            </div>
          </div>
          <button
            onClick={() =>
              updateSettings({
                pageTurnEffect: settings.pageTurnEffect === false ? true : false,
              })
            }
            className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
              settings.pageTurnEffect !== false
                ? 'grimoire-toggle-active'
                : 'bg-[var(--color-paper-sunken)] border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            {settings.pageTurnEffect !== false
              ? strings.t('Bật', 'On')
              : strings.t('Tắt', 'Off')}
          </button>
        </div>

        {/* Mobile Navigation Style Toggle - Only visible on mobile devices */}
        <div className="md:hidden flex flex-col gap-3.5">
          <AstralDivider verticalPadding="py-0" />

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[var(--color-astral)]" />
              <div>
                <span className="text-xs font-semibold text-[var(--color-ink)] block">
                  {strings.t('Kiểu điều hướng trên di động', 'Mobile Navigation Style')}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => updateSettings({ mobileNavStyle: 'bottom_bar' })}
                className={`flex items-center justify-center p-2.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                  settings.mobileNavStyle !== 'menu_button'
                    ? 'grimoire-toggle-active'
                    : 'bg-[var(--color-paper-sunken)] border-[var(--color-border)] text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)]'
                }`}
              >
                <span>{strings.t('Thanh ngang ở dưới', 'Bottom Navigation')}</span>
              </button>
              <button
                type="button"
                onClick={() => updateSettings({ mobileNavStyle: 'menu_button' })}
                className={`flex items-center justify-center p-2.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                  settings.mobileNavStyle === 'menu_button'
                    ? 'grimoire-toggle-active'
                    : 'bg-[var(--color-paper-sunken)] border-[var(--color-border)] text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)]'
                }`}
              >
                <span>{strings.t('Dấu 3 chấm ở trên', '3-Dots Menu')}</span>
              </button>
            </div>
          </div>
        </div>
      </CodexFrame>
    </div>

      {/* Group 2: Advanced Subsections */}
      <div className="space-y-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-ink-muted)] px-1">
          {strings.t('Quản Lý Kho Dữ Liệu & Bản Cập Nhật', 'Data Management & Updates')}
        </h2>

        <CodexFrame className="bg-[var(--color-paper-raised)] overflow-hidden shadow-xs">
          {/* Online World Lore Sync Status (For all users to check and receive updates) */}
          <div className="w-full p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2 rounded-lg bg-[var(--color-astral)]/15 text-[var(--color-astral)] shrink-0">
                <RefreshCw
                  className={`w-5 h-5 ${isCheckingOnlineUpdate ? 'animate-spin' : ''}`}
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-semibold text-[var(--color-ink)] font-reading">
                    {strings.t('Phiên Bản Điển Tịch', 'World Codex Version')}
                  </h3>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-[var(--color-astral)]/15 text-[var(--color-astral)]">
                    v{worldUpdates.worldVersion}
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                checkForOnlineWorldUpdate({ silent: false, forceShowDismissed: true })
              }
              disabled={isCheckingOnlineUpdate}
              className="px-3 py-1.5 rounded-lg bg-[var(--color-paper-sunken)] border border-[var(--color-border)] hover:border-[var(--color-hover-border)] hover:bg-[var(--color-hover-tint)] text-xs font-semibold text-[var(--color-ink)] shrink-0 transition-all cursor-pointer disabled:opacity-50"
            >
              {isCheckingOnlineUpdate
                ? strings.t('Đang kiểm tra...', 'Checking...')
                : strings.t('Kiểm tra ngay', 'Check now')}
            </button>
          </div>

          {/* World Updates & Cloud Codex Sync — ONLY visible to verified Genesis God */}
          {isCreatorAdmin && (
            <>
              <AstralDivider verticalPadding="py-0" className="px-4" />
              <button
                onClick={() => navigate('home', 'settings/world-updates')}
                className="w-full p-4 flex items-center justify-between hover:bg-[var(--color-hover-tint)] transition-all text-left cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-[var(--color-astral)]/15 text-[var(--color-astral)] shrink-0">
                    <Download className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-semibold text-[var(--color-ink)] font-reading">
                        {strings.t('Cập Nhật Điển Tịch & Sao Lưu', 'Codex Cloud Sync & Backup')}
                      </h3>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono bg-[var(--color-astral)]/15 text-[var(--color-astral)] border border-[var(--color-astral)]/30 font-semibold">
                        <ShieldCheck className="w-3 h-3" />
                        <span>{strings.t('Sáng Thế Thần', 'Genesis Admin')}</span>
                      </span>
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--color-ink-muted)] shrink-0" />
              </button>
            </>
          )}

          <AstralDivider verticalPadding="py-0" className="px-4" />

          {/* Backup & Restore */}
          <button
            onClick={() => navigate('home', 'settings/backup')}
            className="w-full p-4 flex items-center justify-between hover:bg-[var(--color-hover-tint)] transition-all text-left cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-[var(--color-astral)]/15 text-[var(--color-astral)] shrink-0">
                <Database className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[var(--color-ink)] font-reading">
                  {strings.t('Sao Lưu & Khôi Phục', 'Backup & Restore')}
                </h3>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[var(--color-ink-muted)] shrink-0" />
          </button>

          <AstralDivider verticalPadding="py-0" className="px-4" />

          {/* Storage & User Media */}
          <button
            onClick={() => navigate('home', 'settings/storage-media')}
            className="w-full p-4 flex items-center justify-between hover:bg-[var(--color-hover-tint)] transition-all text-left cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-[var(--color-astral)]/15 text-[var(--color-astral)] shrink-0">
                <HardDrive className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[var(--color-ink)] font-reading">
                  {strings.t('Bộ Nhớ', 'Storage')}
                </h3>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[var(--color-ink-muted)] shrink-0" />
          </button>

          <AstralDivider verticalPadding="py-0" className="px-4" />

          {/* About Screen */}
          <button
            onClick={() => navigate('home', 'settings/about')}
            className="w-full p-4 flex items-center justify-between hover:bg-[var(--color-hover-tint)] transition-all text-left cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-[var(--color-astral)]/15 text-[var(--color-astral)] shrink-0">
                <Info className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[var(--color-ink)] font-reading">
                  {strings.t('Về Bản Thảo Du Ngữ', 'About Lingervox')}
                </h3>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[var(--color-ink-muted)] shrink-0" />
          </button>
        </CodexFrame>
      </div>
    </div>
  );
};
