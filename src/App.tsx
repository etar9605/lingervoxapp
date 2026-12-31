import React, { useEffect, useRef } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { getFrameUrl } from './data/frames';
import { CODEX_RECORDS } from './data/codex';
import { recordCatalog } from './data/recordCatalog';
import { LingervoxShell } from './components/layout/LingervoxShell';
import { LivingPageView } from './components/home/LivingPageView';
import { RecentRecordsView } from './components/home/RecentRecordsView';
import { RecordsIndexView } from './components/records/RecordsIndexView';
import { RecordReaderView } from './components/records/RecordReaderView';
import { RelationshipView } from './components/records/RelationshipView';
import { ScriptsIndexView } from './components/scripts/ScriptsIndexView';
import { ScriptEditorView } from './components/scripts/ScriptEditorView';
import { LifeProfileView } from './components/lives/LifeProfileView';
import { LifeTimelineView } from './components/lives/LifeTimelineView';
import { BookshelfIndexView } from './components/bookshelf/BookshelfIndexView';
import { BookshelfItemView } from './components/bookshelf/BookshelfItemView';
import { BookmarksListView } from './components/bookshelf/BookmarksListView';
import { CollectionListView } from './components/bookshelf/CollectionListView';
import { IdentityView } from './components/identity/IdentityView';
import { RecognitionView } from './components/identity/RecognitionView';
import { SettingsIndexView } from './components/settings/SettingsIndexView';
import { BackupRestoreView } from './components/settings/BackupRestoreView';
import { WorldUpdateView } from './components/settings/WorldUpdateView';
import { StorageMediaView } from './components/settings/StorageMediaView';
import { AboutView } from './components/settings/AboutView';
import { OnlineUpdatePromptModal } from './components/settings/OnlineUpdatePromptModal';
import { GlobalSearchView } from './components/search/GlobalSearchView';
import { MediaViewerModal } from './components/media/MediaViewerModal';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { EmptyNote, primaryBtn, secondaryBtn } from './components/common/PageKit';
import { ToastNotification } from './components/common/ToastNotification';
import { OpeningRitualOverlay } from './components/common/OpeningRitualOverlay';
import { useNfcAutoVerify } from './hooks/useNfcAutoVerify';
import {
  NATIVE_BACK_EVENT,
  dismissTopmostOverlay,
  exitNativeApp,
  onAndroidBackButton,
} from './utils/nativePlatform';

const AppContent: React.FC = () => {
  const { route, settings, activeMediaList, activeMediaIndex, closeMediaViewer, toast, dismissToast, goBack, historyStack, showToast, strings, navigate, worldOverlayRecords, checkForOnlineWorldUpdate, isCheckingOnlineUpdate } = useApp();

  // Nút Back của Android (chỉ có tác dụng khi chạy trong APK; trên trình duyệt không làm gì).
  // Thứ tự: sự kiện riêng cho modal → đóng trình xem ảnh → đóng hộp thoại nổi → lùi trang
  // → ở trang chủ: báo "nhấn Back lần nữa", nhấn lần 2 trong 2 giây thì thoát app.
  // Chạm thẻ ký danh NFC là tự xác thực (chỉ trong APK)
  useNfcAutoVerify();

  const backStateRef = useRef({ route, historyStack, activeMediaList, closeMediaViewer, goBack, showToast, strings });
  backStateRef.current = { route, historyStack, activeMediaList, closeMediaViewer, goBack, showToast, strings };
  const lastHomeBackAtRef = useRef(0);

  useEffect(() => {
    return onAndroidBackButton(() => {
      const backEvent = new Event(NATIVE_BACK_EVENT, { cancelable: true });
      window.dispatchEvent(backEvent);
      if (backEvent.defaultPrevented) return;

      const state = backStateRef.current;
      if (state.activeMediaList && state.activeMediaList.length > 0) {
        state.closeMediaViewer();
        return;
      }

      // Đang mở hộp thoại/menu nổi → đóng nó trước, không lùi trang
      if (dismissTopmostOverlay()) return;

      const atHomeRoot =
        !state.route.subpage && state.route.tab === 'home' && state.historyStack.length <= 1;
      if (atHomeRoot) {
        const now = Date.now();
        if (now - lastHomeBackAtRef.current < 2000) {
          exitNativeApp();
          return;
        }
        lastHomeBackAtRef.current = now;
        state.showToast(state.strings.t('Nhấn Back lần nữa để thoát', 'Press Back again to exit'));
        return;
      }

      state.goBack();
    });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const titleFont = settings.readerTitleFont || 'EB Garamond';
    const dropcapFont = settings.readerDropcapFont || 'kus-SingleGhost';
    const bodyFont = settings.readerBodyFont || 'EB Garamond';
    root.style.setProperty('--font-grimoire-title', `'${titleFont}'`);
    root.style.setProperty('--font-grimoire-dropcap', `'${dropcapFont}'`);
    root.style.setProperty('--font-grimoire-body', `'${bodyFont}'`);
  }, [settings.readerTitleFont, settings.readerDropcapFont, settings.readerBodyFont]);

  useEffect(() => {
    const logoDataUrl = getFrameUrl('logoapp');
    if (!logoDataUrl) return;
    document
      .querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="apple-touch-icon"]')
      .forEach((link) => {
        link.href = logoDataUrl;
      });
  }, []);

  const renderCurrentView = () => {
    // 1. Subpage Routing
    if (route.subpage) {
      switch (route.subpage) {
        case 'home/recent':
          return <RecentRecordsView />;
        case 'search':
          return <GlobalSearchView />;
        case 'settings':
          return <SettingsIndexView />;
        case 'settings/backup':
          return <BackupRestoreView />;
        case 'settings/about':
          return <AboutView />;
        case 'settings/world-updates':
          return <WorldUpdateView />;
        case 'settings/storage-media':
          return <StorageMediaView />;
        case 'identity':
          return <IdentityView />;
        case 'identity/recognition':
          return <RecognitionView />;
        case 'records/reader': {
          const recordId =
            route.params?.recordId || Object.keys(CODEX_RECORDS)[0] || 'record_ayinviel';
          if (!recordCatalog[recordId] && !worldOverlayRecords[recordId]) {
            return (
              <div className="max-w-3xl mx-auto px-4 py-16">
                <EmptyNote
                  action={
                    <>
                      <button onClick={goBack} className={secondaryBtn}>
                        {strings.t('Quay lại', 'Go back')}
                      </button>
                      <button
                        onClick={() =>
                          checkForOnlineWorldUpdate({ silent: false, forceShowDismissed: true })
                        }
                        disabled={isCheckingOnlineUpdate}
                        className={primaryBtn}
                      >
                        {strings.t('Cập nhật điển tịch', 'Update Records')}
                      </button>
                    </>
                  }
                >
                  {strings.recordUnavailable}
                </EmptyNote>
              </div>
            );
          }
          return (
            <RecordReaderView
              recordId={recordId}
              initialAnchor={route.params?.sectionId}
              searchQuery={route.params?.query}
            />
          );
        }
        case 'records/relationships':
          return <RelationshipView recordId={route.params?.recordId} />;
        case 'bookshelf/bookmarks':
        case 'bookshelf/reading-bookmarks':
          return <BookmarksListView />;
        case 'bookshelf/collection':
          return <CollectionListView />;
        case 'bookshelf/item':
          return <BookshelfItemView />;
        case 'scripts/editor':
          return <ScriptEditorView initialSearchQuery={route.params?.query} />;
        case 'scripts/life-profile':
          return (
            <LifeProfileView
              lifeId={route.params?.lifeId || ''}
              initialEdit={route.params?.edit === 'true'}
            />
          );
        case 'scripts/life-timeline':
          return (
            <LifeTimelineView
              lifeId={route.params?.lifeId || ''}
            />
          );
      }
    }

    // 2. Main Tab Root Routing
    switch (route.tab) {
      case 'home':
        return <LivingPageView />;
      case 'records':
        return <RecordsIndexView />;
      case 'scripts':
        return <ScriptsIndexView />;
      case 'bookshelf':
        return <BookshelfIndexView />;
      default:
        return <LivingPageView />;
    }
  };

  return (
    <>
      {!settings.reduceMotion && <OpeningRitualOverlay />}
      <LingervoxShell>
        <ErrorBoundary
          resetKey={route}
          fallback={
            <div className="max-w-3xl mx-auto px-4 py-16">
              <EmptyNote
                action={
                  <button onClick={() => navigate('home')} className={primaryBtn}>
                    {strings.t('Về trang chủ', 'Go home')}
                  </button>
                }
              >
                {strings.t(
                  'Trang này gặp lỗi. Dữ liệu của bạn vẫn còn.',
                  'This page hit an error. Your data is still here.'
                )}
              </EmptyNote>
            </div>
          }
        >
          {renderCurrentView()}
        </ErrorBoundary>
      </LingervoxShell>
      <OnlineUpdatePromptModal />
      <MediaViewerModal
        isOpen={Boolean(activeMediaList && activeMediaList.length > 0)}
        media={activeMediaList ? activeMediaList[activeMediaIndex || 0] || null : null}
        onClose={closeMediaViewer}
      />
      {toast && (
        <ToastNotification
          key={toast.id}
          id={toast.id}
          message={toast.message}
          onDismiss={dismissToast}
        />
      )}
    </>
  );
};

export const App: React.FC = () => {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
};

export default App;
