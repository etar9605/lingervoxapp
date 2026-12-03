/**
 * Cầu nối nhẹ tới Capacitor (khi app được đóng gói thành APK Android).
 *
 * File này KHÔNG import gói @capacitor/* nào, nên bản web chạy bình thường
 * kể cả khi chưa cài Capacitor. Khi chạy trong APK, Capacitor tự gắn
 * `window.Capacitor` và các plugin native vào `window.Capacitor.Plugins`.
 *
 * Plugin native cần cài khi đóng gói (xem PACKAGING-ANDROID.md):
 *   @capacitor/app, @capacitor/filesystem, @capacitor/share
 */

interface PluginListenerHandle {
  remove: () => Promise<void> | void;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: Record<string, any>;
}

function getCapacitor(): CapacitorGlobal | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  return cap || null;
}

/** true khi đang chạy bên trong APK/ứng dụng native (không phải trình duyệt). */
export function isNativeApp(): boolean {
  const cap = getCapacitor();
  try {
    return Boolean(cap?.isNativePlatform?.());
  } catch {
    return false;
  }
}

function getPlugin<T = any>(name: string): T | null {
  if (!isNativeApp()) return null;
  const plugin = getCapacitor()?.Plugins?.[name];
  return (plugin as T) || null;
}

export type SaveFileResult = 'downloaded' | 'shared' | 'saved' | 'cancelled';

/**
 * Lưu một tệp văn bản (vd. bản sao lưu .json) cho người dùng.
 * - Trình duyệt: tải file về như cũ.
 * - APK Android: ghi file vào bộ nhớ app rồi mở bảng Chia sẻ của Android
 *   để người dùng lưu vào Files/Drive hoặc gửi qua Zalo, Messenger…
 *   (WebView trong APK không hỗ trợ <a download>.)
 */
export async function saveTextFile(
  filename: string,
  content: string,
  mimeType = 'application/json'
): Promise<SaveFileResult> {
  const Filesystem = getPlugin('Filesystem');

  if (Filesystem) {
    const Share = getPlugin('Share');
    const written = await Filesystem.writeFile({
      path: filename,
      data: content,
      directory: 'CACHE',
      encoding: 'utf8',
    });

    if (Share) {
      try {
        await Share.share({
          title: filename,
          dialogTitle: 'Lưu hoặc gửi tệp sao lưu',
          files: [written.uri],
        });
        return 'shared';
      } catch (err: any) {
        const msg = String(err?.message || err || '').toLowerCase();
        if (msg.includes('cancel')) return 'cancelled';
        // Thiết bị không chia sẻ được → rơi xuống lưu vào thư mục Documents
      }
    }

    await Filesystem.writeFile({
      path: filename,
      data: content,
      directory: 'DOCUMENTS',
      encoding: 'utf8',
      recursive: true,
    });
    return 'saved';
  }

  // Trình duyệt thường
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Thu hồi sau một nhịp để trình duyệt kịp bắt đầu tải (thu hồi ngay có thể làm hỏng tải trên một số máy)
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}

/**
 * Đăng ký xử lý nút Back vật lý / cử chỉ vuốt Back của Android.
 * Trên trình duyệt hàm này không làm gì. Trả về hàm huỷ đăng ký.
 */
export function onAndroidBackButton(handler: () => void): () => void {
  const AppPlugin = getPlugin('App');
  if (!AppPlugin?.addListener) return () => {};

  let handle: PluginListenerHandle | null = null;
  let disposed = false;

  Promise.resolve(AppPlugin.addListener('backButton', () => handler()))
    .then((h: PluginListenerHandle) => {
      if (disposed) {
        void h?.remove?.();
      } else {
        handle = h;
      }
    })
    .catch(() => {});

  return () => {
    disposed = true;
    void handle?.remove?.();
  };
}

/** Thoát app (chỉ có tác dụng trong APK). */
export function exitNativeApp(): void {
  const AppPlugin = getPlugin('App');
  try {
    if (AppPlugin?.minimizeApp) {
      // Thu nhỏ thay vì giết app: mở lại nhanh hơn và giữ nguyên trạng thái đọc
      void AppPlugin.minimizeApp();
    } else {
      void AppPlugin?.exitApp?.();
    }
  } catch {
    // ignore
  }
}

/**
 * Sự kiện cho các modal/khung nổi tự đóng khi người dùng bấm Back trên Android.
 * Modal nào muốn hỗ trợ: lắng nghe 'lingervox:back' trên window và gọi
 * event.preventDefault() sau khi tự đóng, để app không lùi trang nữa.
 */
export const NATIVE_BACK_EVENT = 'lingervox:back';

/**
 * Tìm lớp phủ modal đang mở trên cùng (nền tối `fixed inset-0 bg-black/..`) và "chạm ra ngoài"
 * để nó tự đóng giống khi người dùng chạm vào nền tối.
 * Modal nào không đóng khi chạm nền (vd. trình soạn có dữ liệu chưa lưu) sẽ giữ nguyên,
 * và nút Back cũng KHÔNG lùi trang, tránh mất nội dung đang soạn.
 * Trả về true nếu có modal đang mở (đã xử lý Back).
 */
export function dismissTopmostOverlay(): boolean {
  if (typeof document === 'undefined') return false;
  const candidates = Array.from(document.querySelectorAll<HTMLElement>('div.fixed.inset-0')).filter(
    (el) => {
      if (!/\bbg-black\//.test(el.className)) return false;
      if (el.getClientRects().length === 0) return false;
      const style = window.getComputedStyle(el);
      return (
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        style.pointerEvents !== 'none' &&
        parseFloat(style.opacity || '1') > 0.05
      );
    }
  );
  if (candidates.length === 0) return false;

  const zOf = (el: HTMLElement) => parseInt(window.getComputedStyle(el).zIndex, 10) || 0;
  let top = candidates[0];
  for (const el of candidates) {
    // Cùng z-index thì phần tử nằm sau trong DOM là phần tử hiển thị trên cùng
    if (zOf(el) >= zOf(top)) top = el;
  }
  top.click();
  return true;
}
