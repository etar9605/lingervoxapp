import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../../context/AppContext';
import { getFrameUrl } from '../../data/frames';
import { AstralDivider } from './AstralDivider';
import {
  Compass,
  BookOpen,
  Feather,
  BookMarked,
  Search,
  Settings,
  ShieldCheck,
  Moon,
  Sun,
  PanelLeftClose,
  PanelLeftOpen,
  MoreVertical,
  User,
} from 'lucide-react';

interface LingervoxShellProps {
  children: React.ReactNode;
}

export const LingervoxShell: React.FC<LingervoxShellProps> = ({ children }) => {
  const {
    route,
    navigationDirection,
    navigate,
    identity,
    settings,
    updateSettings,
    strings,
  } = useApp();

  const currentTab = route.tab;
  const isReaderMode = route.subpage === 'records/reader';
  const isBottomBarMode = settings.mobileNavStyle !== 'menu_button';
  const isBookFlipEnabled = settings.pageTurnEffect !== false && !settings.reduceMotion;
  const appLogo = getFrameUrl('logoapp');

  // Collapsible Left Sidebar State (Tablet & Desktop)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('lingervox_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [sidebarFlipMode, setSidebarFlipMode] = useState<'expand' | 'collapse' | null>(null);

  // Mobile vertical navigation menu state (opened via top-right 3-dots button)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [isMobileMenuClosing, setIsMobileMenuClosing] = useState<boolean>(false);

  const openMobileMenu = () => {
    setIsMobileMenuClosing(false);
    setIsMobileMenuOpen(true);
  };

  const closeMobileMenu = () => {
    if (!isMobileMenuOpen || isMobileMenuClosing) return;
    setIsMobileMenuClosing(true);
    setTimeout(() => {
      setIsMobileMenuOpen(false);
      setIsMobileMenuClosing(false);
    }, 150);
  };

  const toggleMobileMenu = () => {
    if (isMobileMenuOpen && !isMobileMenuClosing) {
      closeMobileMenu();
    } else if (!isMobileMenuOpen) {
      openMobileMenu();
    }
  };

  // Measure fixed sidebar width so main content is offset accurately
  const sidebarRef = useRef<HTMLElement>(null);
  const [sidebarWidth, setSidebarWidth] = useState<number>(isSidebarCollapsed ? 64 : 256);
  const sidebarFlipTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const el = sidebarRef.current;
    if (!el) return;
    const updateWidth = () => {
      if (sidebarFlipMode === 'collapse') {
        setSidebarWidth(64);
        return;
      }
      if (el.offsetWidth > 0) {
        setSidebarWidth(el.offsetWidth);
      }
    };
    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    window.addEventListener('resize', updateWidth);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateWidth);
    };
  }, [isSidebarCollapsed, sidebarFlipMode, strings.isVietnamese]);

  const toggleSidebar = () => {
    if (sidebarFlipTimerRef.current) {
      window.clearTimeout(sidebarFlipTimerRef.current);
      sidebarFlipTimerRef.current = null;
    }

    const nextCollapsed = !isSidebarCollapsed;
    try {
      localStorage.setItem('lingervox_sidebar_collapsed', String(nextCollapsed));
    } catch {
      // ignore storage errors
    }

    if (isBookFlipEnabled) {
      if (nextCollapsed) {
        // Keep the full sheet rendered while folding inward, then switch to collapsed strip
        setSidebarFlipMode('collapse');
        setSidebarWidth(64);
        sidebarFlipTimerRef.current = window.setTimeout(() => {
          setIsSidebarCollapsed(true);
          setSidebarFlipMode(null);
          sidebarFlipTimerRef.current = null;
        }, 330);
      } else {
        // Switch immediately to expanded sheet and play unfold animation
        setIsSidebarCollapsed(false);
        setSidebarFlipMode('expand');
        sidebarFlipTimerRef.current = window.setTimeout(() => {
          setSidebarFlipMode(null);
          sidebarFlipTimerRef.current = null;
        }, 380);
      }
    } else {
      setSidebarFlipMode(null);
      setIsSidebarCollapsed(nextCollapsed);
    }
  };

  // Close mobile menu automatically when route changes
  const routeKey = `${route.tab}:${route.subpage || ''}:${JSON.stringify(route.params || {})}`;
  useEffect(() => {
    setIsMobileMenuOpen(false);
    setIsMobileMenuClosing(false);
  }, [routeKey]);

  // Book Page Flip Transition
  const [isPageFlipping, setIsPageFlipping] = useState(false);
  const [pageFlipDirection, setPageFlipDirection] = useState<'forward' | 'backward'>('forward');
  const prevRouteKeyRef = useRef<string>('');

  useEffect(() => {
    const previousKey = prevRouteKeyRef.current;
    prevRouteKeyRef.current = routeKey;
    if (previousKey && previousKey !== routeKey) {
      if (isBookFlipEnabled) {
        setPageFlipDirection(navigationDirection || 'forward');
        setIsPageFlipping(true);
        const timer = setTimeout(() => {
          setIsPageFlipping(false);
        }, 440);
        return () => clearTimeout(timer);
      } else {
        setIsPageFlipping(false);
      }
    }
  }, [routeKey, navigationDirection, isBookFlipEnabled]);

  // Restore window scroll ONCE when navigating backward to a previous standard page
  const lastRestoredShellKeyRef = useRef<string>('');
  useEffect(() => {
    if (navigationDirection === 'backward' && !isReaderMode) {
      if (lastRestoredShellKeyRef.current === routeKey) return;
      lastRestoredShellKeyRef.current = routeKey;

      const savedScroll = route.scrollPosition ?? 0;
      if (savedScroll > 0) {
        window.scrollTo({ top: savedScroll, behavior: 'auto' });
        const timer = setTimeout(() => {
          if (window.scrollY === 0 && savedScroll > 0) {
            window.scrollTo({ top: savedScroll, behavior: 'auto' });
          }
        }, 80);
        return () => clearTimeout(timer);
      }
    }
  }, [routeKey, navigationDirection, isReaderMode, route.scrollPosition]);

  const toggleTheme = () => {
    const next = settings.appearance === 'dark' ? 'light' : 'dark';
    updateSettings({ appearance: next });
  };

  const [isOpeningReveal, setIsOpeningReveal] = useState(false);

  useEffect(() => {
    const handleBookOpenStart = () => {
      setIsOpeningReveal(true);
      const t = setTimeout(() => {
        setIsOpeningReveal(false);
      }, 1720);
      return () => clearTimeout(t);
    };
    window.addEventListener('lingervox:book-opening-start', handleBookOpenStart);
    return () => {
      window.removeEventListener('lingervox:book-opening-start', handleBookOpenStart);
    };
  }, []);

  const handleLogoClick = () => {
    if (currentTab === 'home' && !route.subpage) {
      window.dispatchEvent(new CustomEvent('lingervox:replay-opening-ritual'));
    } else {
      navigate('home');
    }
  };

  return (
    <div
      className={`flex flex-col md:flex-row bg-[var(--color-paper)] text-[var(--color-ink)] selection:bg-[var(--color-astral)]/20 selection:text-[var(--color-ink)] transition-colors duration-200 relative ${
        isReaderMode ? 'h-screen overflow-hidden' : 'min-h-screen overflow-x-hidden'
      }`}
    >
      {/* Vintage aged moldy parchment texture & ambient grimoire lighting overlay */}
      <div className="vintage-parchment-texture" aria-hidden="true" />
      <div className="grimoire-ambient-lighting" aria-hidden="true" />

      {/* Spacer matching the fixed left sidebar width on Tablet & Desktop */}
      {!isReaderMode && (
        <div
          style={{ width: `${sidebarWidth}px` }}
          className={`hidden md:block shrink-0 ${isBookFlipEnabled ? 'transition-all duration-300' : ''}`}
          aria-hidden="true"
        />
      )}

      {/* Tablet & Desktop Fixed Left Navigation Bar — Stretches full viewport height from top-0 to bottom-0 */}
      <aside
        ref={sidebarRef}
        className={
          isReaderMode
            ? 'hidden'
            : `hidden md:flex fixed top-0 bottom-0 left-0 z-40 overflow-y-auto overflow-x-hidden bg-[var(--color-paper)]/95 backdrop-blur-md border-r border-[var(--color-border)] flex-col justify-between select-none ${
                isBookFlipEnabled ? 'transition-all duration-300' : ''
              } ${
                isBookFlipEnabled && sidebarFlipMode === 'expand'
                  ? 'animate-sidebar-book-expand'
                  : isBookFlipEnabled && sidebarFlipMode === 'collapse'
                    ? 'animate-sidebar-book-collapse'
                    : ''
              } ${
                isSidebarCollapsed
                  ? 'w-16 px-2.5 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] items-center'
                  : 'w-max min-w-[15rem] px-4 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]'
              }`
        }
      >
        <div className={isSidebarCollapsed ? 'flex flex-col items-center w-full' : 'w-full'}>
          {/* Logo & Codex Title */}
          {isSidebarCollapsed ? (
            <div className="flex flex-col items-center mb-6">
              <div
                onClick={handleLogoClick}
                title={strings.t('BẢN THẢO DU NGỮ — Ma Đạo Thư', 'LINGERVOX — Grimoire')}
                className="w-10 h-10 flex items-center justify-center transition-all shrink-0 cursor-pointer group"
              >
                {appLogo && appLogo.trim() ? (
                  <img
                    src={appLogo.trim()}
                    alt="Lingervox Logo"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain group-hover:scale-110 transition-transform"
                  />
                ) : null}
              </div>
            </div>
          ) : (
            <div
              onClick={handleLogoClick}
              className="flex items-center gap-3 cursor-pointer group mb-6 px-1"
            >
              <div className="w-11 h-11 flex items-center justify-center shrink-0">
                {appLogo && appLogo.trim() ? (
                  <img
                    src={appLogo.trim()}
                    alt="Lingervox Logo"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                  />
                ) : null}
              </div>
              <div className="whitespace-nowrap">
                <span className="font-reading font-bold text-base tracking-wider text-[var(--color-ink)] block leading-tight group-hover:text-[var(--color-astral)] transition-colors">
                  {strings.t('BẢN THẢO DU NGỮ', 'LINGERVOX')}
                </span>
                <span className="text-xs sm:text-sm italic font-reading tracking-wide text-[var(--color-astral)] block leading-tight mt-0.5">
                  {strings.t('Ma Đạo Thư', 'Grimoire')}
                </span>
              </div>
            </div>
          )}

          {/* Navigation Items */}
          <nav className={`flex flex-col gap-1.5 ${isSidebarCollapsed ? 'items-center w-full' : 'w-full'}`}>
            <button
              onClick={() => navigate('home')}
              title={strings.home || 'Trang đầu'}
              className={`flex items-center ${
                isSidebarCollapsed ? 'justify-center w-10 h-10 p-0' : 'gap-3 px-3.5 py-2.5 w-full'
              } rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap border ${
                currentTab === 'home' && !route.subpage
                  ? 'grimoire-toggle-active'
                  : 'border-transparent text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)]'
              }`}
            >
              <Compass className="w-4 h-4 shrink-0" />
              {!isSidebarCollapsed && <span>{strings.home || 'Trang đầu'}</span>}
            </button>

            <button
              onClick={() => navigate('records')}
              title={strings.records || 'Điển tịch'}
              className={`flex items-center ${
                isSidebarCollapsed ? 'justify-center w-10 h-10 p-0' : 'gap-3 px-3.5 py-2.5 w-full'
              } rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap border ${
                currentTab === 'records'
                  ? 'grimoire-toggle-active'
                  : 'border-transparent text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)]'
              }`}
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              {!isSidebarCollapsed && <span>{strings.records || 'Điển tịch'}</span>}
            </button>

            <button
              onClick={() => navigate('scripts')}
              title={strings.scripts || 'Bản thảo'}
              className={`flex items-center ${
                isSidebarCollapsed ? 'justify-center w-10 h-10 p-0' : 'gap-3 px-3.5 py-2.5 w-full'
              } rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap border ${
                currentTab === 'scripts'
                  ? 'grimoire-toggle-active'
                  : 'border-transparent text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)]'
              }`}
            >
              <Feather className="w-4 h-4 shrink-0" />
              {!isSidebarCollapsed && <span>{strings.scripts || 'Bản thảo'}</span>}
            </button>

            <button
              onClick={() => navigate('bookshelf')}
              title={strings.shelf || 'Tàng thư'}
              className={`flex items-center ${
                isSidebarCollapsed ? 'justify-center w-10 h-10 p-0' : 'gap-3 px-3.5 py-2.5 w-full'
              } rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap border ${
                currentTab === 'bookshelf'
                  ? 'grimoire-toggle-active'
                  : 'border-transparent text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)]'
              }`}
            >
              <BookMarked className="w-4 h-4 shrink-0" />
              {!isSidebarCollapsed && <span>{strings.shelf || 'Tàng thư'}</span>}
            </button>
          </nav>
        </div>

        {/* Sidebar Utilities at Bottom */}
        <div
          className={`mt-auto pt-4 flex flex-col gap-1.5 shrink-0 ${
            isSidebarCollapsed ? 'items-center w-full' : 'w-full'
          }`}
        >
          <AstralDivider verticalPadding="pb-2" />
          <button
            onClick={() => navigate('home', 'search')}
            className={`flex items-center ${
              isSidebarCollapsed ? 'justify-center w-10 h-10 p-0' : 'gap-3 px-3.5 py-2 w-full'
            } rounded-xl text-xs text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)] transition-all cursor-pointer whitespace-nowrap`}
            title={strings.search || 'Tìm kiếm'}
          >
            <Search className="w-4 h-4 shrink-0" />
            {!isSidebarCollapsed && <span>{strings.search || 'Tìm kiếm'}</span>}
          </button>

          <button
            onClick={() => navigate('home', 'identity')}
            className={`flex items-center ${
              isSidebarCollapsed ? 'justify-center w-10 h-10 p-0' : 'gap-3 px-3.5 py-2 w-full'
            } rounded-xl text-xs transition-all cursor-pointer whitespace-nowrap ${
              currentTab === 'home' && route.subpage === 'identity'
                ? 'text-[var(--color-astral)] bg-[var(--color-hover-tint)] font-semibold'
                : 'text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)]'
            }`}
            title={strings.t('Định danh tác giả', 'Author Identity')}
          >
            {identity.creatorCredential ? (
              <ShieldCheck className="w-4 h-4 text-amber-500 shrink-0" />
            ) : identity.digitalIdentity ? (
              <ShieldCheck className="w-4 h-4 text-[var(--color-astral)] shrink-0" />
            ) : (
              <User className="w-4 h-4 shrink-0" />
            )}
            {!isSidebarCollapsed && (
              <span className="truncate">
                {identity.digitalIdentity?.bearer
                  ? identity.digitalIdentity.bearer === 'Bearer' && strings.isVietnamese
                    ? 'Ký giả'
                    : identity.digitalIdentity.bearer
                  : strings.identity || 'Định danh'}
              </span>
            )}
          </button>

          <div
            className={
              isSidebarCollapsed
                ? 'flex flex-col items-center gap-1 pt-1'
                : 'flex items-center justify-between pt-1 px-1'
            }
          >
            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)] border border-transparent transition-all cursor-pointer"
              title="Chuyển chế độ sáng / tối"
            >
              {settings.appearance === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
            <button
              onClick={() => navigate('home', 'settings')}
              className="p-2 rounded-lg text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)] border border-transparent transition-all cursor-pointer"
              title="Cài đặt"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>

          {/* Collapse / Expand Button at the very bottom */}
          <div className={`pt-1 ${isSidebarCollapsed ? 'flex justify-center w-full' : 'w-full'}`}>
            <button
              type="button"
              onClick={toggleSidebar}
              title={
                isSidebarCollapsed
                  ? strings.t('Mở rộng thanh điều hướng', 'Expand sidebar')
                  : strings.t('Thu gọn thanh điều hướng', 'Collapse sidebar')
              }
              className={`flex items-center ${
                isSidebarCollapsed
                  ? 'justify-center w-10 h-10 p-0'
                  : 'gap-3 px-3.5 py-2 w-full'
              } rounded-xl text-xs text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)] transition-all cursor-pointer whitespace-nowrap`}
            >
              {isSidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4 shrink-0" />
              ) : (
                <>
                  <PanelLeftClose className="w-4 h-4 shrink-0" />
                  <span>{strings.t('Thu gọn', 'Collapse')}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header — Fixed at top of viewport so it never drifts on scroll */}
      <header
        className={
          isReaderMode
            ? 'hidden'
            : 'md:hidden fixed top-0 left-0 right-0 z-50 bg-[var(--color-paper)]/95 backdrop-blur-md border-b border-[var(--color-border)] px-4 py-2.5 transition-colors'
        }
      >
        <div className="flex items-center justify-between">
          {/* Logo & Codex Title */}
          <div
            onClick={handleLogoClick}
            className="flex items-center gap-2.5 cursor-pointer group"
          >
            <div className="w-9 h-9 flex items-center justify-center shrink-0">
              {appLogo && appLogo.trim() ? (
                <img
                  src={appLogo.trim()}
                  alt="Lingervox Logo"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                />
              ) : null}
            </div>
            <div>
              <span className="font-reading font-bold text-sm tracking-wider text-[var(--color-ink)] block leading-tight">
                {strings.t('BẢN THẢO DU NGỮ', 'LINGERVOX')}
              </span>
              <span className="text-xs italic font-reading tracking-wide text-[var(--color-astral)] block leading-tight mt-0.5">
                {strings.t('Ma Đạo Thư', 'Grimoire')}
              </span>
            </div>
          </div>

          {/* Mobile Top Header Actions */}
          <div className="flex items-center gap-1">
            {isBottomBarMode ? (
              <>
                <button
                  type="button"
                  onClick={() => navigate('home', 'search')}
                  aria-label={strings.search || 'Tìm kiếm'}
                  className={`w-9 h-9 flex items-center justify-center rounded-xl transition-all cursor-pointer ${
                    currentTab === 'home' && route.subpage === 'search'
                      ? 'text-[var(--color-astral)] bg-[var(--color-hover-tint)]'
                      : 'text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)]'
                  }`}
                >
                  <Search className="w-5 h-5 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('home', 'identity')}
                  aria-label={strings.identity || 'Định danh'}
                  className={`w-9 h-9 flex items-center justify-center rounded-xl transition-all cursor-pointer ${
                    currentTab === 'home' && route.subpage === 'identity'
                      ? 'text-[var(--color-astral)] bg-[var(--color-hover-tint)]'
                      : 'text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)]'
                  }`}
                >
                  {identity.creatorCredential ? (
                    <ShieldCheck className="w-5 h-5 text-amber-500 shrink-0" />
                  ) : identity.digitalIdentity ? (
                    <ShieldCheck className="w-5 h-5 text-[var(--color-astral)] shrink-0" />
                  ) : (
                    <User className="w-5 h-5 shrink-0" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('home', 'settings')}
                  aria-label={strings.settings || 'Cài đặt'}
                  className={`w-9 h-9 flex items-center justify-center rounded-xl transition-all cursor-pointer ${
                    currentTab === 'home' && route.subpage === 'settings'
                      ? 'text-[var(--color-astral)] bg-[var(--color-hover-tint)]'
                      : 'text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)]'
                  }`}
                >
                  <Settings className="w-5 h-5 shrink-0" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={toggleMobileMenu}
                aria-label={strings.t('Mở menu điều hướng', 'Toggle navigation menu')}
                className="p-2 rounded-xl text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)] transition-all cursor-pointer"
              >
                <MoreVertical className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Vertical Navigation Popup Modal — Rendered via Portal so it stays fixed on screen and closes when clicking anywhere outside */}
      {!isReaderMode &&
        isMobileMenuOpen &&
        createPortal(
          <div
            onClick={closeMobileMenu}
            className={`md:hidden fixed inset-0 z-[9990] bg-black/35 backdrop-blur-[2px] transition-opacity duration-150 ${
              isMobileMenuClosing ? 'opacity-0' : 'opacity-100'
            }`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`fixed right-3 top-14 z-[9995] w-64 max-h-[calc(100dvh-4.5rem)] overflow-y-auto overflow-x-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-paper-raised)]/98 backdrop-blur-md shadow-2xl p-3 flex flex-col gap-1.5 origin-top-right ${
                isMobileMenuClosing
                  ? 'animate-menu-dropdown-close'
                  : 'animate-menu-dropdown-open'
              }`}
            >
              <nav className="flex flex-col gap-1">
                <button
                  onClick={() => {
                    navigate('home');
                    setIsMobileMenuOpen(false);
                  }}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                    currentTab === 'home' && !route.subpage
                      ? 'grimoire-toggle-active'
                      : 'border-transparent text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)]'
                  }`}
                >
                  <Compass className="w-4 h-4 shrink-0" />
                  <span>{strings.home || 'Trang đầu'}</span>
                </button>

                <button
                  onClick={() => {
                    navigate('records');
                    setIsMobileMenuOpen(false);
                  }}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                    currentTab === 'records'
                      ? 'grimoire-toggle-active'
                      : 'border-transparent text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)]'
                  }`}
                >
                  <BookOpen className="w-4 h-4 shrink-0" />
                  <span>{strings.records || 'Điển tịch'}</span>
                </button>

                <button
                  onClick={() => {
                    navigate('scripts');
                    setIsMobileMenuOpen(false);
                  }}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                    currentTab === 'scripts'
                      ? 'grimoire-toggle-active'
                      : 'border-transparent text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)]'
                  }`}
                >
                  <Feather className="w-4 h-4 shrink-0" />
                  <span>{strings.scripts || 'Bản thảo'}</span>
                </button>

                <button
                  onClick={() => {
                    navigate('bookshelf');
                    setIsMobileMenuOpen(false);
                  }}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                    currentTab === 'bookshelf'
                      ? 'grimoire-toggle-active'
                      : 'border-transparent text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)]'
                  }`}
                >
                  <BookMarked className="w-4 h-4 shrink-0" />
                  <span>{strings.shelf || 'Tàng thư'}</span>
                </button>
              </nav>

              <AstralDivider verticalPadding="py-1" />

              <div className="flex flex-col gap-1">
                <button
                  onClick={() => {
                    navigate('home', 'search');
                    setIsMobileMenuOpen(false);
                  }}
                  className="flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)] transition-all cursor-pointer"
                >
                  <Search className="w-4 h-4 shrink-0" />
                  <span>{strings.search || 'Tìm kiếm'}</span>
                </button>

                <button
                  onClick={() => {
                    navigate('home', 'identity');
                    setIsMobileMenuOpen(false);
                  }}
                  className={`flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs transition-all cursor-pointer ${
                    currentTab === 'home' && route.subpage === 'identity'
                      ? 'text-[var(--color-astral)] bg-[var(--color-hover-tint)] font-semibold'
                      : 'text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)]'
                  }`}
                >
                  {identity.creatorCredential ? (
                    <ShieldCheck className="w-4 h-4 text-amber-500 shrink-0" />
                  ) : identity.digitalIdentity ? (
                    <ShieldCheck className="w-4 h-4 text-[var(--color-astral)] shrink-0" />
                  ) : (
                    <User className="w-4 h-4 shrink-0" />
                  )}
                  <span className="truncate">
                    {identity.digitalIdentity?.bearer
                      ? identity.digitalIdentity.bearer === 'Bearer' && strings.isVietnamese
                        ? 'Ký giả'
                        : identity.digitalIdentity.bearer
                      : strings.identity || 'Định danh'}
                  </span>
                </button>

                <button
                  onClick={() => {
                    toggleTheme();
                  }}
                  className="flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)] transition-all cursor-pointer"
                >
                  {settings.appearance === 'dark' ? (
                    <Sun className="w-4 h-4 text-amber-400 shrink-0" />
                  ) : (
                    <Moon className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {settings.appearance === 'dark'
                      ? strings.t('Chế độ sáng', 'Light mode')
                      : strings.t('Chế độ tối', 'Dark mode')}
                  </span>
                </button>

                <button
                  onClick={() => {
                    navigate('home', 'settings');
                    setIsMobileMenuOpen(false);
                  }}
                  className="flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)] transition-all cursor-pointer"
                >
                  <Settings className="w-4 h-4 shrink-0" />
                  <span>{strings.settings || 'Cài đặt'}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Mobile Bottom Navigation Bar — Shown only when bottom_bar mode is active and not in reader mode */}
      {!isReaderMode && isBottomBarMode && (
        <nav
          aria-label={strings.t('Điều hướng dưới đáy màn hình', 'Bottom navigation')}
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--color-paper)]/95 backdrop-blur-md border-t border-[var(--color-border)] px-2 py-1.5 transition-colors shadow-lg"
          style={{ paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom))' }}
        >
          <div className="flex items-center justify-around max-w-lg mx-auto">
            {/* Home */}
            <button
              type="button"
              onClick={() => navigate('home')}
              className={`flex flex-col items-center justify-center flex-1 py-1 px-1 rounded-xl transition-all cursor-pointer ${
                currentTab === 'home' && !route.subpage
                  ? 'text-[var(--color-astral)] font-semibold'
                  : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              <Compass className="w-5 h-5" />
              <span className="text-[10px] mt-0.5 leading-tight">{strings.home || 'Trang đầu'}</span>
            </button>

            {/* Records */}
            <button
              type="button"
              onClick={() => navigate('records')}
              className={`flex flex-col items-center justify-center flex-1 py-1 px-1 rounded-xl transition-all cursor-pointer ${
                currentTab === 'records'
                  ? 'text-[var(--color-astral)] font-semibold'
                  : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              <BookOpen className="w-5 h-5" />
              <span className="text-[10px] mt-0.5 leading-tight">{strings.records || 'Điển tịch'}</span>
            </button>

            {/* Scripts */}
            <button
              type="button"
              onClick={() => navigate('scripts')}
              className={`flex flex-col items-center justify-center flex-1 py-1 px-1 rounded-xl transition-all cursor-pointer ${
                currentTab === 'scripts'
                  ? 'text-[var(--color-astral)] font-semibold'
                  : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              <Feather className="w-5 h-5" />
              <span className="text-[10px] mt-0.5 leading-tight">{strings.scripts || 'Bản thảo'}</span>
            </button>

            {/* Bookshelf */}
            <button
              type="button"
              onClick={() => navigate('bookshelf')}
              className={`flex flex-col items-center justify-center flex-1 py-1 px-1 rounded-xl transition-all cursor-pointer ${
                currentTab === 'bookshelf'
                  ? 'text-[var(--color-astral)] font-semibold'
                  : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              <BookMarked className="w-5 h-5" />
              <span className="text-[10px] mt-0.5 leading-tight">{strings.shelf || 'Tàng thư'}</span>
            </button>
          </div>
        </nav>
      )}

      {/* Main Page Body with Book Page Flip Animation */}
      <main
        className={`flex-1 min-w-0 z-20 relative ${
          isReaderMode
            ? 'p-0 w-full min-h-screen'
            : `pt-14 md:pt-0 ${isBottomBarMode ? 'pb-24 md:pb-10' : 'pb-10'} ${
                isPageFlipping || isOpeningReveal ? 'book-page-container' : ''
              }`
        }`}
      >
        {/* Book curl sheen during page flip */}
        {!isReaderMode && (isPageFlipping || isOpeningReveal) && (
          <div
            className={
              isOpeningReveal
                ? 'book-curl-sheen-forward'
                : pageFlipDirection === 'backward'
                  ? 'book-curl-sheen-backward'
                  : 'book-curl-sheen-forward'
            }
            aria-hidden="true"
          />
        )}
        <div
          key={routeKey}
          className={
            !isReaderMode && isOpeningReveal
              ? 'animate-grimoire-home-reveal'
              : !isReaderMode && isPageFlipping
                ? pageFlipDirection === 'backward'
                  ? 'animate-book-flip-backward'
                  : 'animate-book-flip-forward'
                : ''
          }
        >
          {children}
        </div>
      </main>
    </div>
  );
};
