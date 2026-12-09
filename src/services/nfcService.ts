/**
 * Đọc / ghi thẻ NFC chứa chứng chỉ tác quyền Lingervox (.lgv).
 *
 * Hai đường chạy:
 *  - APK Android: plugin native @capgo/capacitor-nfc (WebView trong APK KHÔNG hỗ trợ Web NFC).
 *    Trong APK có một phiên quét dùng chung: app luôn nghe thẻ khi đang mở (tự xác thực khi chạm thẻ),
 *    màn hình Xác Thực Ký Danh tạm "giành quyền" khi đang quét hoặc ghi.
 *  - Trình duyệt: Web NFC (NDEFReader) — chỉ có trên Chrome cho Android, trang https hoặc localhost.
 * iPhone (Safari) và máy tính không có Web NFC.
 *
 * Định dạng trên thẻ (NTAG215):
 *  1. Bản ghi MIME `application/vnd.lingervox.lgv+enc`: chứng chỉ ĐÃ MÃ HÓA (lgvCipher.ts), có gắn số seri (UID)
 *     của chính thẻ đó → chép sang thẻ khác là bị từ chối.
 *  2. Bản ghi Android Application Record (AAR) → chạm thẻ khi chưa mở app thì Android tự mở Lingervox.
 */

import { registerPlugin } from '@capacitor/core';
import { isNativeApp } from '../utils/nativePlatform';
import { looksLikeLgvCredential } from './lgvCredential';
import { isEncryptedLgvBytes, isEncryptedLgvText } from './lgvCipher';

/** Bản ghi chứng chỉ đã mã hóa (định dạng hiện tại). */
export const LGV_NFC_MIME = 'application/vnd.lingervox.lgv+enc';
/** Bản ghi chữ thường đời đầu (chỉ đọc để báo lỗi rõ ràng). */
const LGV_NFC_MIME_PLAIN = 'application/vnd.lingervox.lgv';
/** Mã gói Android của app (phải trùng appId trong capacitor.config.json). */
export const ANDROID_PACKAGE_ID = 'com.lingervox.codex';
const AAR_TYPE = 'android.com:pkg';

export type NfcSupport =
  | { available: true; mode: 'native' | 'web' }
  | {
      available: false;
      reason: 'insecure' | 'ios' | 'no-browser-support' | 'plugin-missing' | 'no-hardware';
    };

export type NfcScanError =
  | 'disabled'
  | 'permission'
  | 'no-hardware'
  | 'unsupported'
  | 'read-failed'
  | 'not-credential'
  | 'too-large'
  | 'read-only'
  | 'no-uid'
  | 'write-gesture'
  | 'write-failed'
  | 'lock-unverified'
  | 'lock-unsupported';

export interface NfcCredentialRead {
  /** Chứng chỉ mã hóa dạng nhị phân, hoặc dạng chữ (LVX-ENC1:... / chữ thường đời cũ). */
  content: string | Uint8Array;
  /** Số seri thẻ, dạng HEX viết hoa không dấu (vd. 04A1B2C3D4E5F6). Rỗng nếu không đọc được. */
  serialNumber: string;
}

interface NativeNdefRecord {
  tnf: number;
  type: number[];
  id: number[];
  payload: number[];
}

interface NativeNfcTag {
  id?: number[];
  type?: string | null;
  maxSize?: number | null;
  isWritable?: boolean | null;
  canMakeReadOnly?: boolean | null;
  ndefMessage?: NativeNdefRecord[] | null;
}

interface LaunchTagPlugin {
  take(): Promise<{ tag: NativeNfcTag | null }>;
  addListener(event: 'tag', fn: (tag: NativeNfcTag) => void): Promise<{ remove: () => Promise<void> }>;
}

const TNF_WELL_KNOWN = 1;
const TNF_MIME = 2;
const TNF_EXTERNAL = 4;

const utf8Encoder = new TextEncoder();

function getNativeNfcPlugin(): any | null {
  if (!isNativeApp()) return null;
  const plugins = (window as any)?.Capacitor?.Plugins || {};
  return plugins.CapacitorNfc || plugins.Nfc || null;
}

function hasWebNfc(): boolean {
  return typeof window !== 'undefined' && 'NDEFReader' in window;
}

function isIos(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && (navigator as any).maxTouchPoints > 1)
  );
}

export async function getNfcSupport(): Promise<NfcSupport> {
  if (isNativeApp()) {
    const plugin = getNativeNfcPlugin();
    if (!plugin) return { available: false, reason: 'plugin-missing' };
    try {
      const res = await plugin.isSupported?.();
      if (res && res.supported === false) return { available: false, reason: 'no-hardware' };
    } catch {
      // không kiểm tra được thì vẫn cho thử
    }
    return { available: true, mode: 'native' };
  }
  if (hasWebNfc()) {
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      return { available: false, reason: 'insecure' };
    }
    return { available: true, mode: 'web' };
  }
  if (typeof window !== 'undefined' && window.isSecureContext === false && !isIos()) {
    // Chrome Android ẩn hẳn NDEFReader trên trang http không bảo mật
    return { available: false, reason: 'insecure' };
  }
  return { available: false, reason: isIos() ? 'ios' : 'no-browser-support' };
}

/** NFC trên máy đang tắt? (chỉ biết được trong APK) */
export async function isNativeNfcDisabled(): Promise<boolean> {
  const plugin = getNativeNfcPlugin();
  if (!plugin?.getStatus) return false;
  try {
    const { status } = await plugin.getStatus();
    return status === 'NFC_DISABLED';
  } catch {
    return false;
  }
}

export async function openNativeNfcSettings(): Promise<void> {
  const plugin = getNativeNfcPlugin();
  try {
    await plugin?.showSettings?.();
  } catch {
    // ignore
  }
}

// ─── Giải mã bản ghi NDEF ───────────────────────────────────────────────────

/** Chuẩn hoá số seri thẻ về HEX viết hoa không dấu. */
export function normalizeCardUid(uid: string | null | undefined): string {
  return String(uid || '')
    .replace(/[^0-9a-fA-F]/g, '')
    .toUpperCase();
}

function bytesToHex(bytes?: number[] | null): string {
  if (!bytes || bytes.length === 0) return '';
  return bytes.map((b) => (b & 0xff).toString(16).padStart(2, '0')).join('').toUpperCase();
}

function decodeTextRecordPayload(payload: Uint8Array): string {
  if (payload.length === 0) return '';
  const status = payload[0];
  const langLength = status & 0x3f;
  const isUtf16 = (status & 0x80) !== 0;
  const body = payload.slice(1 + langLength);
  return new TextDecoder(isUtf16 ? 'utf-16' : 'utf-8').decode(body);
}

type RecordContent = string | Uint8Array;

function pickCredential(candidates: RecordContent[]): RecordContent | null {
  for (const c of candidates) {
    if (c instanceof Uint8Array) {
      if (isEncryptedLgvBytes(c)) return c;
      continue;
    }
    const trimmed = (c || '').trim();
    if (trimmed && (isEncryptedLgvText(trimmed) || looksLikeLgvCredential(trimmed))) return trimmed;
  }
  return null;
}

function readNativeRecords(records: NativeNdefRecord[] | null | undefined): RecordContent[] {
  const out: RecordContent[] = [];
  for (const rec of records || []) {
    const type = String.fromCharCode(...(rec.type || []));
    const payload = Uint8Array.from(rec.payload || []);
    if (rec.tnf === TNF_MIME && type === LGV_NFC_MIME) {
      out.push(payload);
    } else if (rec.tnf === TNF_MIME && (type === LGV_NFC_MIME_PLAIN || type.startsWith('text/'))) {
      out.push(new TextDecoder('utf-8').decode(payload));
    } else if (rec.tnf === TNF_WELL_KNOWN && type === 'T') {
      out.push(decodeTextRecordPayload(payload));
    }
  }
  return out;
}

function readWebRecords(records: any[]): RecordContent[] {
  const out: RecordContent[] = [];
  for (const rec of records || []) {
    try {
      const view: DataView | undefined = rec.data;
      if (!view) continue;
      const bytes = new Uint8Array(view.buffer, view.byteOffset, view.byteLength).slice();
      if (rec.recordType === 'mime' && rec.mediaType === LGV_NFC_MIME) {
        out.push(bytes);
      } else if (rec.recordType === 'text') {
        out.push(new TextDecoder(rec.encoding || 'utf-8').decode(bytes));
      } else if (
        rec.recordType === 'mime' &&
        (rec.mediaType === LGV_NFC_MIME_PLAIN || String(rec.mediaType || '').startsWith('text/'))
      ) {
        out.push(new TextDecoder('utf-8').decode(bytes));
      }
    } catch {
      // bỏ qua bản ghi không đọc được
    }
  }
  return out;
}

function mapWebNfcError(err: any): NfcScanError {
  const name = String(err?.name || '');
  if (name === 'NotAllowedError') return 'permission';
  if (name === 'NotSupportedError') return 'no-hardware';
  if (name === 'NotReadableError') return 'disabled';
  return 'read-failed';
}

// ─── Phiên quét dùng chung trong APK ────────────────────────────────────────

type NativeTagHandler = (tag: NativeNfcTag) => void | Promise<void>;

const nativeHandlerStack: NativeTagHandler[] = [];
let nativeBaseHandler: NativeTagHandler | null = null;
let nativeSessionPromise: Promise<void> | null = null;
let nativeListenerHandle: any = null;
let nativeAppStateHandle: any = null;
let nativeAppActive = true;

function nativeHasConsumers(): boolean {
  return nativeHandlerStack.length > 0 || nativeBaseHandler !== null;
}

function dispatchNativeTag(event: { tag?: NativeNfcTag }) {
  const tag = event?.tag || {};
  const handler = nativeHandlerStack[nativeHandlerStack.length - 1] || nativeBaseHandler;
  if (handler) void handler(tag);
}

async function ensureNativeSession(): Promise<void> {
  const plugin = getNativeNfcPlugin();
  if (!plugin) throw 'unsupported' as NfcScanError;
  if (!nativeSessionPromise) {
    nativeSessionPromise = (async () => {
      nativeListenerHandle = await plugin.addListener('nfcEvent', dispatchNativeTag);
      // Android tắt chế độ đọc thẻ khi app ẩn → bật lại khi app hiện lên
      const AppPlugin = (window as any)?.Capacitor?.Plugins?.App;
      if (AppPlugin?.addListener && !nativeAppStateHandle) {
        nativeAppStateHandle = await AppPlugin.addListener(
          'appStateChange',
          ({ isActive }: { isActive: boolean }) => {
            nativeAppActive = isActive;
            if (!nativeHasConsumers()) return;
            if (isActive) void plugin.startScanning?.({ invalidateAfterFirstRead: false })?.catch?.(() => {});
            else void plugin.stopScanning?.()?.catch?.(() => {});
          }
        );
      }
      if (nativeAppActive) await plugin.startScanning({ invalidateAfterFirstRead: false });
    })().catch((err) => {
      nativeSessionPromise = null;
      void nativeListenerHandle?.remove?.();
      nativeListenerHandle = null;
      throw err;
    });
  }
  return nativeSessionPromise;
}

function maybeStopNativeSession() {
  if (nativeHasConsumers() || !nativeSessionPromise) return;
  const plugin = getNativeNfcPlugin();
  nativeSessionPromise = null;
  void nativeListenerHandle?.remove?.();
  nativeListenerHandle = null;
  void nativeAppStateHandle?.remove?.();
  nativeAppStateHandle = null;
  void plugin?.stopScanning?.()?.catch?.(() => {});
}

async function pushNativeHandler(handler: NativeTagHandler): Promise<() => void> {
  nativeHandlerStack.push(handler);
  try {
    await ensureNativeSession();
  } catch (err) {
    const i = nativeHandlerStack.lastIndexOf(handler);
    if (i >= 0) nativeHandlerStack.splice(i, 1);
    maybeStopNativeSession();
    throw err;
  }
  return () => {
    const i = nativeHandlerStack.lastIndexOf(handler);
    if (i >= 0) nativeHandlerStack.splice(i, 1);
    maybeStopNativeSession();
  };
}

function credentialFromNativeTag(tag: NativeNfcTag): NfcCredentialRead | null {
  const content = pickCredential(readNativeRecords(tag?.ndefMessage));
  return content ? { content, serialNumber: bytesToHex(tag?.id) } : null;
}

// ─── Quét thẻ ───────────────────────────────────────────────────────────────

export interface NfcScanHandlers {
  onCredential: (read: NfcCredentialRead) => void;
  /** Đọc được thẻ nhưng không có chứng chỉ, hoặc lỗi đọc. Phiên quét vẫn tiếp tục. */
  onError: (error: NfcScanError) => void;
}

/**
 * Bắt đầu chờ chạm thẻ (màn hình Xác Thực Ký Danh). Trả về hàm dừng quét.
 * Ném lỗi (NfcScanError) nếu không bắt đầu được.
 */
export async function startNfcCredentialScan(handlers: NfcScanHandlers): Promise<() => void> {
  const support = await getNfcSupport();
  if (!support.available) throw 'unsupported' as NfcScanError;

  if (support.mode === 'native') {
    if (await isNativeNfcDisabled()) throw 'disabled' as NfcScanError;
    try {
      return await pushNativeHandler((tag) => {
        const read = credentialFromNativeTag(tag);
        if (read) handlers.onCredential(read);
        else handlers.onError('not-credential');
      });
    } catch {
      throw 'read-failed' as NfcScanError;
    }
  }

  // Web NFC
  const NDEFReaderCtor = (window as any).NDEFReader;
  const reader = new NDEFReaderCtor();
  const controller = new AbortController();
  try {
    await reader.scan({ signal: controller.signal });
  } catch (err) {
    throw mapWebNfcError(err);
  }
  reader.onreading = (event: any) => {
    const content = pickCredential(readWebRecords(event?.message?.records || []));
    if (content) {
      handlers.onCredential({ content, serialNumber: normalizeCardUid(event?.serialNumber) });
    } else {
      handlers.onError('not-credential');
    }
  };
  reader.onreadingerror = () => handlers.onError('read-failed');
  return () => controller.abort();
}

/**
 * Nghe thẻ suốt lúc app đang mở (chỉ trong APK) để chạm thẻ là tự xác thực, ở bất kỳ màn hình nào.
 * Khi chạm thẻ lúc app chưa mở, Android mở app (nhờ bản ghi AAR + intent-filter) và phiên này
 * bắt lại thẻ vẫn đang áp vào máy. Trên trình duyệt hàm này không làm gì. Trả về hàm huỷ.
 */
export function startBackgroundCredentialListener(handlers: NfcScanHandlers): () => void {
  if (!isNativeApp() || !getNativeNfcPlugin()) return () => {};
  const base: NativeTagHandler = (tag) => {
    const read = credentialFromNativeTag(tag);
    if (read) handlers.onCredential(read);
    else handlers.onError('not-credential');
  };
  nativeBaseHandler = base;
  // Thẻ đã dùng để mở app (plugin NFC không bắt được thẻ này) và thẻ chạm khi app đang chạy nền
  const launchTag = registerPlugin<LaunchTagPlugin>('LaunchTag');
  const tagListener = launchTag.addListener('tag', base).catch(() => null);
  launchTag.take().then(({ tag }) => tag && base(tag)).catch(() => {});
  void (async () => {
    if (await isNativeNfcDisabled()) return;
    try {
      await ensureNativeSession();
    } catch {
      // NFC không bật được: bỏ qua, màn Xác Thực Ký Danh sẽ báo lỗi khi người dùng chủ động quét
    }
  })();
  return () => {
    void tagListener.then((l) => l?.remove());
    if (nativeBaseHandler === base) nativeBaseHandler = null;
    maybeStopNativeSession();
  };
}

// ─── Ghi thẻ ────────────────────────────────────────────────────────────────

export interface NfcWriteOptions {
  /** Khóa thẻ chỉ-đọc vĩnh viễn sau khi ghi (KHÔNG thể hoàn tác). */
  makeReadOnly?: boolean;
}

export interface NfcWriteResult {
  serialNumber: string;
  lockedReadOnly: boolean;
}

/** Tạo dữ liệu chứng chỉ cho đúng thẻ có số seri `uid` (null nếu không tạo được). */
export type CardPayloadBuilder = (uid: string) => Promise<Uint8Array | null>;

function ndefRecordSize(typeLength: number, payloadLength: number): number {
  return 2 + (payloadLength > 255 ? 4 : 1) + typeLength + payloadLength;
}

/** Số byte cả thông điệp NDEF sẽ chiếm trên thẻ (chứng chỉ + bản ghi mở app). */
export function estimateNdefBytes(cardPayload: Uint8Array | number): number {
  const payloadLength = typeof cardPayload === 'number' ? cardPayload : cardPayload.length;
  const message =
    ndefRecordSize(LGV_NFC_MIME.length, payloadLength) +
    ndefRecordSize(AAR_TYPE.length, ANDROID_PACKAGE_ID.length);
  const tlv = message > 254 ? 4 : 2;
  return message + tlv + 1;
}

function nativeRecords(payload: Uint8Array): NativeNdefRecord[] {
  return [
    {
      tnf: TNF_MIME,
      type: Array.from(utf8Encoder.encode(LGV_NFC_MIME)),
      id: [],
      payload: Array.from(payload),
    },
    // AAR đặt cuối để bản ghi đầu quyết định loại dữ liệu khi Android mở app
    {
      tnf: TNF_EXTERNAL,
      type: Array.from(utf8Encoder.encode(AAR_TYPE)),
      id: [],
      payload: Array.from(utf8Encoder.encode(ANDROID_PACKAGE_ID)),
    },
  ];
}

/**
 * Chờ chạm thẻ trắng, đọc số seri của thẻ, tạo chứng chỉ gắn với số seri đó rồi ghi lên thẻ.
 * `signal` để huỷ khi người dùng bấm Huỷ. Ném NfcScanError (hoặc 'cancelled') nếu thất bại.
 */
export async function writeNfcCredential(
  buildPayload: CardPayloadBuilder,
  options: NfcWriteOptions,
  signal: AbortSignal
): Promise<NfcWriteResult> {
  const support = await getNfcSupport();
  if (!support.available) throw 'unsupported' as NfcScanError;

  if (support.mode === 'native') {
    const plugin = getNativeNfcPlugin();
    if (await isNativeNfcDisabled()) throw 'disabled' as NfcScanError;

    return await new Promise<NfcWriteResult>((resolve, reject) => {
      let pop: (() => void) | null = null;
      let settled = false;
      let busy = false;
      const finish = (fn: () => void) => {
        if (settled) return;
        settled = true;
        pop?.();
        fn();
      };
      signal.addEventListener('abort', () => finish(() => reject('cancelled')));

      pushNativeHandler(async (tag) => {
        if (settled || busy) return;
        busy = true;
        try {
          const uid = bytesToHex(tag.id);
          if (!uid) return finish(() => reject('no-uid' as NfcScanError));
          if (tag.isWritable === false) return finish(() => reject('read-only' as NfcScanError));
          const payload = await buildPayload(uid);
          if (!payload) return finish(() => reject('write-failed' as NfcScanError));
          if (tag.maxSize && tag.maxSize < estimateNdefBytes(payload)) {
            return finish(() => reject('too-large' as NfcScanError));
          }
          await plugin.write({ records: nativeRecords(payload), allowFormat: true });
          let locked = false;
          if (options.makeReadOnly && tag.canMakeReadOnly !== false) {
            await plugin.makeReadOnly();
            locked = true;
          }
          finish(() => resolve({ serialNumber: uid, lockedReadOnly: locked }));
        } catch {
          finish(() => reject('write-failed' as NfcScanError));
        } finally {
          busy = false;
        }
      })
        .then((p) => {
          pop = p;
          if (settled) p();
        })
        .catch(() => finish(() => reject('write-failed' as NfcScanError)));
    });
  }

  // Web NFC: quét để lấy số seri, rồi ghi ngay khi thẻ còn áp vào máy (cùng một lần chạm)
  const NDEFReaderCtor = (window as any).NDEFReader;
  const reader = new NDEFReaderCtor();
  const scanAbort = new AbortController();
  const stopScan = () => scanAbort.abort();
  signal.addEventListener('abort', stopScan);

  try {
    await reader.scan({ signal: scanAbort.signal });
  } catch (err) {
    signal.removeEventListener('abort', stopScan);
    throw mapWebNfcError(err);
  }

  return await new Promise<NfcWriteResult>((resolve, reject) => {
    let settled = false;
    let busy = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      signal.removeEventListener('abort', stopScan);
      stopScan();
      fn();
    };
    signal.addEventListener('abort', () => finish(() => reject('cancelled')));

    reader.onreading = async (event: any) => {
      if (settled || busy) return;
      busy = true;
      const uid = normalizeCardUid(event?.serialNumber);
      try {
        if (!uid) return finish(() => reject('no-uid' as NfcScanError));
        const payload = await buildPayload(uid);
        if (!payload) return finish(() => reject('write-failed' as NfcScanError));
        const credentialRecord = { recordType: 'mime', mediaType: LGV_NFC_MIME, data: payload };
        const aarRecord = { recordType: AAR_TYPE, data: utf8Encoder.encode(ANDROID_PACKAGE_ID) };
        try {
          await reader.write({ records: [credentialRecord, aarRecord] }, { overwrite: true });
        } catch (err: any) {
          if (String(err?.name) === 'TypeError') {
            // Trình duyệt không cho ghi bản ghi AAR → chỉ ghi chứng chỉ (vẫn xác thực được, chỉ không tự mở app)
            await reader.write({ records: [credentialRecord] }, { overwrite: true });
          } else {
            throw err;
          }
        }
        let locked = false;
        if (options.makeReadOnly && 'makeReadOnly' in reader) {
          try {
            await reader.makeReadOnly();
            locked = true;
          } catch {
            locked = false;
          }
        }
        finish(() => resolve({ serialNumber: uid, lockedReadOnly: locked }));
      } catch (err: any) {
        const name = String(err?.name || '');
        if (name === 'NotAllowedError') return finish(() => reject('write-gesture' as NfcScanError));
        if (name === 'NotSupportedError') return finish(() => reject('no-hardware' as NfcScanError));
        finish(() => reject('write-failed' as NfcScanError));
      } finally {
        busy = false;
      }
    };
    reader.onreadingerror = () => {
      // Thẻ trắng chưa định dạng NDEF có thể báo lỗi đọc: vẫn chờ, người dùng chạm lại
    };
  });
}

// ─── Xóa thẻ ────────────────────────────────────────────────────────────────

/**
 * Chờ chạm thẻ rồi xóa sạch dữ liệu (ghi thông điệp NDEF rỗng) để ghi lại được.
 * Thẻ đã khóa chỉ-đọc thì không xóa được. Trả về số seri thẻ. Ném NfcScanError (hoặc 'cancelled').
 */
export async function eraseNfcCard(signal: AbortSignal): Promise<string> {
  const support = await getNfcSupport();
  if (!support.available) throw 'unsupported' as NfcScanError;

  if (support.mode === 'native') {
    const plugin = getNativeNfcPlugin();
    if (await isNativeNfcDisabled()) throw 'disabled' as NfcScanError;
    return await new Promise<string>((resolve, reject) => {
      let pop: (() => void) | null = null;
      let settled = false;
      let busy = false;
      const finish = (fn: () => void) => {
        if (settled) return;
        settled = true;
        pop?.();
        fn();
      };
      signal.addEventListener('abort', () => finish(() => reject('cancelled')));
      pushNativeHandler(async (tag) => {
        if (settled || busy) return;
        busy = true;
        try {
          if (tag.isWritable === false) return finish(() => reject('read-only' as NfcScanError));
          await plugin.erase();
          const uid = bytesToHex(tag.id);
          finish(() => resolve(uid));
        } catch {
          finish(() => reject('write-failed' as NfcScanError));
        } finally {
          busy = false;
        }
      })
        .then((p) => {
          pop = p;
          if (settled) p();
        })
        .catch(() => finish(() => reject('write-failed' as NfcScanError)));
    });
  }

  // Web NFC: quét rồi ghi bản ghi rỗng trong cùng lần chạm
  const NDEFReaderCtor = (window as any).NDEFReader;
  const reader = new NDEFReaderCtor();
  const scanAbort = new AbortController();
  const stopScan = () => scanAbort.abort();
  signal.addEventListener('abort', stopScan);
  try {
    await reader.scan({ signal: scanAbort.signal });
  } catch (err) {
    signal.removeEventListener('abort', stopScan);
    throw mapWebNfcError(err);
  }
  return await new Promise<string>((resolve, reject) => {
    let settled = false;
    let busy = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      signal.removeEventListener('abort', stopScan);
      stopScan();
      fn();
    };
    signal.addEventListener('abort', () => finish(() => reject('cancelled')));
    reader.onreading = async (event: any) => {
      if (settled || busy) return;
      busy = true;
      try {
        await reader.write({ records: [{ recordType: 'empty' }] }, { overwrite: true });
        finish(() => resolve(normalizeCardUid(event?.serialNumber)));
      } catch (err: any) {
        const name = String(err?.name || '');
        if (name === 'NotAllowedError') return finish(() => reject('write-gesture' as NfcScanError));
        if (name === 'NotSupportedError') return finish(() => reject('read-only' as NfcScanError));
        finish(() => reject('write-failed' as NfcScanError));
      } finally {
        busy = false;
      }
    };
    reader.onreadingerror = () => {};
  });
}

// ─── Khóa thẻ chỉ-đọc (có kiểm tra trước) ───────────────────────────────────

/**
 * Chờ chạm thẻ, đọc lại chứng chỉ trên thẻ, chỉ khóa chỉ-đọc khi `verify` xác nhận hợp lệ (đúng số seri).
 * Khóa là vĩnh viễn (phần cứng NTAG), nên không bao giờ khóa thẻ chưa kiểm tra. Trả về số seri thẻ.
 */
export async function lockVerifiedNfcCard(
  verify: (read: NfcCredentialRead) => Promise<boolean>,
  signal: AbortSignal
): Promise<string> {
  const support = await getNfcSupport();
  if (!support.available) throw 'unsupported' as NfcScanError;

  if (support.mode === 'native') {
    const plugin = getNativeNfcPlugin();
    if (await isNativeNfcDisabled()) throw 'disabled' as NfcScanError;
    return await new Promise<string>((resolve, reject) => {
      let pop: (() => void) | null = null;
      let settled = false;
      let busy = false;
      const finish = (fn: () => void) => {
        if (settled) return;
        settled = true;
        pop?.();
        fn();
      };
      signal.addEventListener('abort', () => finish(() => reject('cancelled')));
      pushNativeHandler(async (tag) => {
        if (settled || busy) return;
        busy = true;
        try {
          if (tag.isWritable === false) return finish(() => reject('read-only' as NfcScanError));
          const read = credentialFromNativeTag(tag);
          if (!read) return finish(() => reject('not-credential' as NfcScanError));
          if (!(await verify(read))) return finish(() => reject('lock-unverified' as NfcScanError));
          if (tag.canMakeReadOnly === false) return finish(() => reject('lock-unsupported' as NfcScanError));
          await plugin.makeReadOnly();
          finish(() => resolve(read.serialNumber));
        } catch {
          finish(() => reject('write-failed' as NfcScanError));
        } finally {
          busy = false;
        }
      })
        .then((p) => {
          pop = p;
          if (settled) p();
        })
        .catch(() => finish(() => reject('write-failed' as NfcScanError)));
    });
  }

  // Web NFC
  const NDEFReaderCtor = (window as any).NDEFReader;
  const reader = new NDEFReaderCtor();
  if (!('makeReadOnly' in reader)) throw 'lock-unsupported' as NfcScanError;
  const scanAbort = new AbortController();
  const stopScan = () => scanAbort.abort();
  signal.addEventListener('abort', stopScan);
  try {
    await reader.scan({ signal: scanAbort.signal });
  } catch (err) {
    signal.removeEventListener('abort', stopScan);
    throw mapWebNfcError(err);
  }
  return await new Promise<string>((resolve, reject) => {
    let settled = false;
    let busy = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      signal.removeEventListener('abort', stopScan);
      stopScan();
      fn();
    };
    signal.addEventListener('abort', () => finish(() => reject('cancelled')));
    reader.onreading = async (event: any) => {
      if (settled || busy) return;
      busy = true;
      try {
        const content = pickCredential(readWebRecords(event?.message?.records || []));
        if (!content) return finish(() => reject('not-credential' as NfcScanError));
        const read = { content, serialNumber: normalizeCardUid(event?.serialNumber) };
        if (!(await verify(read))) return finish(() => reject('lock-unverified' as NfcScanError));
        await reader.makeReadOnly();
        finish(() => resolve(read.serialNumber));
      } catch (err: any) {
        const name = String(err?.name || '');
        if (name === 'NotAllowedError') return finish(() => reject('write-gesture' as NfcScanError));
        finish(() => reject('write-failed' as NfcScanError));
      } finally {
        busy = false;
      }
    };
    reader.onreadingerror = () => {};
  });
}
