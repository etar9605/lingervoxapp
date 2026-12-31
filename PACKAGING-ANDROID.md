# Đóng gói Lingervox thành APK Android

Ghi chú để sau này đóng gói không bị quên. App là web (React + Vite) nên đóng gói bằng **Capacitor**:
app chạy bên trong WebView của Android, gần như toàn bộ mã giữ nguyên.

## Đã sửa sẵn trong mã (ngày 03/12/2026)

| Vấn đề khi lên APK | Đã xử lý | File |
|---|---|---|
| Nút "Xuất sao lưu" dùng `<a download>`, WebView trong APK không tải được | Trong APK: ghi file rồi mở bảng **Chia sẻ** của Android (lưu vào Files/Drive, gửi Zalo…). Không chia sẻ được thì lưu vào **Documents**. Trên web vẫn tải file như cũ | `src/utils/nativePlatform.ts`, `src/components/settings/BackupRestoreView.tsx` |
| `/api/world-canonical` chỉ có khi `npm run dev`. Bản build/APK gọi vào sẽ lỗi, có thể làm **không nạp được dữ liệu thế giới** | Ngoài chế độ dev chỉ đọc file tĩnh `public/world-updates/world-canonical.json`. Các lệnh ghi dữ liệu chỉ chạy khi dev | `src/context/AppContext.tsx`, `OpeningRitualOverlay.tsx` |
| Font Google (Be Vietnam Pro, Cormorant Garamond, EB Garamond, Nunito, Dancing Script) tải từ mạng → mở app offline lần đầu bị sai font | Script `npm run fonts` tải font về `public/fonts/google/`. `index.html` nạp thêm bản offline. `npm run build` tự tải nếu chưa có | `scripts/download-google-fonts.js`, `index.html`, `package.json` |
| Nút Back của Android mặc định thoát app | Back: đóng trình xem ảnh → đóng hộp thoại/menu nổi → lùi trang → ở trang chủ thì thu nhỏ app | `src/App.tsx`, `src/utils/nativePlatform.ts` |
| Mỗi lần mở app thử ~16 đường dẫn cho mỗi ảnh không có trên kho → hàng chục lỗi 404, tốn mạng/pin | Ảnh ở máy chủ ngoài chỉ thử đúng URL đó. Ảnh trong kho: thử jsDelivr, chỉ dùng GitHub Raw khi jsDelivr bị chặn. Ảnh đã xác nhận thiếu được ghi nhớ 12 giờ (xoá ghi nhớ khi áp dụng bản cập nhật thế giới) | `src/utils/missingImageCache.ts`, `src/services/offlineImageCache.ts`, `src/data/frames/index.ts` |
| Bản build không biết ảnh mới lưu trong `public/assets/codex-images` (chỉ bản dev biết qua API) | `npm run bundle` ghi thêm `frameMap` vào `world-canonical.json` | `scripts/bundle-world-canonical.js` |
| Tai thỏ / thanh trạng thái che nội dung | `viewport-fit=cover` + chừa khoảng `env(safe-area-inset-*)` cho header mobile, menu, nội dung chính, thanh bên, trình đọc | `index.html`, `LingervoxShell.tsx`, `RecordReaderView.tsx` |

Tất cả phần native chỉ kích hoạt khi chạy trong APK (`window.Capacitor`). Trên trình duyệt app chạy y như cũ,
và **chưa cần cài Capacitor** cho tới khi đóng gói.

## Đã làm (09/12/2026)

- Đã cài Capacitor 9 + `@capacitor/app`, `@capacitor/filesystem`, `@capacitor/share`, `@capgo/capacitor-nfc`
  và tạo sẵn thư mục `android/` (đã sửa `AndroidManifest.xml` cho NFC như mục dưới).
- `src/main.tsx` import các plugin trên để chúng tự đăng ký vào `window.Capacitor.Plugins`. Thiếu bước này thì trong
  APK mọi plugin đều "không có" (NFC báo thiếu plugin, nút Back/Chia sẻ không chạy).
- **Capacitor 9 cần Node 24 trở lên** cho các lệnh `npx cap ...`.
- GitHub tự build APK sau mỗi lần push (workflow `Build APK Android`, hoặc bấm Run workflow trong tab
  Actions). Tải file ở bản phát hành thử `apk-debug` rồi cài lên điện thoại (cho phép cài app không rõ nguồn).

Còn lại khi làm trên máy: `npm install`, `npm run build`, `npx cap sync android`, rồi mở Android Studio.

## Các bước đóng gói (khi sẵn sàng)

Chạy trong thư mục dự án, có mạng:

```bash
npm run fonts                      # tải font offline (chỉ cần 1 lần, nhớ commit public/fonts/google)
npm install @capacitor/core @capacitor/app @capacitor/filesystem @capacitor/share @capgo/capacitor-nfc
npm install -D @capacitor/cli @capacitor/android
npx cap add android                # tạo thư mục android/ (dùng capacitor.config.json có sẵn)
npm run build                      # build web vào dist/
npx cap sync android               # chép dist/ + plugin vào project Android
npx cap open android               # mở bằng Android Studio
```

**NFC (thẻ ký danh):** sau `npx cap add android`, mở `android/app/src/main/AndroidManifest.xml`:

1. Thêm vào trong thẻ `<manifest>` (ngoài `<application>`):

```xml
<uses-permission android:name="android.permission.NFC" />
<uses-feature android:name="android.hardware.nfc" android:required="false" />
```

2. Thêm vào trong thẻ `<activity android:name=".MainActivity" ...>` (cạnh intent-filter MAIN/LAUNCHER có sẵn),
   để chạm thẻ khi app chưa mở thì Android mở thẳng Lingervox, không hỏi chọn app:

```xml
<intent-filter>
    <action android:name="android.nfc.action.NDEF_DISCOVERED" />
    <category android:name="android.intent.category.DEFAULT" />
    <data android:mimeType="application/vnd.lingervox.lgv+enc" />
</intent-filter>
```

`required="false"` để máy không có NFC vẫn cài được app (chỉ không dùng được mục thẻ NFC).
Manifest còn 2 intent-filter cho link trên thẻ (`https://etarbox.onrender.com/alchemy/lingervox`). Nếu đổi `appId`
hoặc khóa ký APK thì sửa luôn `.well-known/assetlinks.json` của kho `etarbox3.1`.

**Đưa APK lên trang tải:** mỗi lần build trên `main`, workflow chép APK sang bản phát hành `invii` của kho công khai
`App-By-Etar`; trang `etarbox.onrender.com/alchemy/lingervox` tự lấy bản mới nhất. Cần secret `APP_BY_ETAR_TOKEN`
trong kho `lingervoxapp`: fine-grained token chỉ chọn kho `App-By-Etar`, quyền **Contents: Read and write**.

**Khóa ký:** từ bản 0.50.23 app có khóa riêng, `signing/lingervox.keystore`. Mật khẩu **không** nằm trong kho mã mà ở
secret `SIGNING_PASSWORD` của kho `lingervoxapp`. GitHub không cho xem lại secret, nên phải tự cất thêm một bản: mất mật
khẩu là không ra bản cập nhật được nữa.

- `scripts/sign-apk.sh` ký bằng cả khóa mới lẫn khóa cũ (`signing/debug.keystore`, chung với `etar-mini-apps`). Khóa cũ
  chứng nhận khóa mới nên máy đang dùng bản cũ cài đè được, không mất dữ liệu. **Đừng xóa khóa cũ.**
- Android 9 trở lên dùng khóa mới. Android 8 không hiểu việc đổi khóa nên vẫn dùng khóa cũ.
- Các bản từ 0.50.1 trở về trước ký khóa khác nhau: phải xuất sao lưu, gỡ app rồi mới cài bản mới.

Mỗi lần sửa mã web sau này: đẩy lên GitHub để tự build và ký. APK build trong Android Studio chỉ để thử, không cài đè lên bản
tải về được vì khác khóa.

Build APK **không cần** máy ảo, nên không bị ảnh hưởng chuyện ảo hóa (VT-x) trong BIOS. Muốn chạy thử thì cắm
điện thoại thật qua USB (bật Gỡ lỗi USB) và bấm Run.

## Chứng chỉ .lgv mã hóa (cập nhật 03/12/2026)

- Tệp .lgv giờ được **mã hóa AES-256-GCM** (nén trước khi mã hóa). Mở bằng Notepad chỉ thấy 1 dòng
  `LVX-ENC1:...` vô nghĩa. Sửa dù 1 ký tự là app từ chối.
- App **không còn nhận tệp .lgv chữ thường** (`ACCEPT_PLAINTEXT_LGV = false` trong `src/services/lgvCredential.ts`).
- Tạo tệp mã hóa: `npm run lgv -- encrypt duong-dan/ten.lgv` → ra `ten-encrypted.lgv`.
  Xem lại nội dung: `npm run lgv -- decrypt ten-encrypted.lgv` (chỉ in ra màn hình).
- Khóa nằm trong `src/services/lgvCipher.ts` (tách 2 phần). Đổi khóa = mọi tệp và thẻ cũ hết hiệu lực.
- `.gitignore` đã chặn `*.lgv`: đừng để chứng chỉ trong kho mã.
- **Giới hạn:** khóa phải nằm trong app thì app mới tự giải mã được. Người thường không mở được tệp, nhưng người
  rành kỹ thuật vẫn có thể moi khóa từ app đã build. Tệp mã hóa vẫn là "chìa khóa": ai có bản sao tệp (hoặc thẻ)
  vẫn dùng được, nên giữ kín như mật khẩu.

## Thẻ NFC ký danh

- Thẻ **NTAG215** đủ chỗ: toàn bộ dữ liệu ghi lên khoảng **385/504 byte**. NTAG213 (144 byte) không đủ.
- Trên thẻ có 2 bản ghi:
  1. Link `https://etarbox.onrender.com/alchemy/lingervox`: máy chưa có app thì mở trang tải, máy có app thì mở
     Lingervox (Android 17 trở lên hiện thông báo, bấm vào mới mở). Thẻ đã khóa thì không đổi được link này.
  2. Chứng chỉ **đã mã hóa**, kèm **số seri (UID) của chính thẻ đó** nằm bên trong phần mã hóa
     (MIME `application/vnd.lingervox.lgv+enc`). App NFC khác đọc vào chỉ thấy dữ liệu vô nghĩa.
- App từ chối: thẻ chép sang thẻ khác (sai số seri), thẻ ghi bằng app khác (không có ràng buộc số seri),
  và dữ liệu thẻ bị trích ra thành tệp rồi tải lên.
- **Tự xác thực khi chạm thẻ (APK):** app đang mở → chạm thẻ là xác thực ngay ở bất kỳ màn hình nào, không chuyển
  trang. App chưa mở → Android mở app và app bắt lại thẻ vẫn đang áp vào máy (giữ thẻ 1–2 giây). Nếu lỡ nhấc thẻ
  ra sớm thì chạm lại. Trình duyệt web không tự mở app được; ở đó vẫn phải vào màn Xác Thực Ký Danh và bấm quét.
- Ghi thẻ: Danh tính → Xác thực ký danh → Tiếp Xúc Thẻ NFC → mục **Ghi Thẻ Ký Danh** (chỉ hiện ở cấp Kẻ Khởi
  Nguyên, trong tệp `.lgv` vẫn ghi là Sáng Thế Thần). Chọn tệp `.lgv` đã mã hóa → bấm Ghi → chạm thẻ trắng. App tự đọc số seri thẻ rồi ghi trong cùng một lần chạm.
- **Nên bật "Khóa thẻ chỉ-đọc"** khi ghi thẻ thật: chống người khác xoá hoặc ghi đè thẻ của bạn.
  Không hoàn tác được, nên thử trên 1 thẻ trước.
- Giới hạn còn lại: có loại thẻ "đổi được số seri" (thẻ giả lập) có thể sao chép cả số seri. Chặn triệt để cần
  thẻ bảo mật (NTAG 424 DNA) + máy chủ.
- Chạy được ở: APK Android (plugin `@capgo/capacitor-nfc`) và Chrome trên Android với trang https hoặc localhost.
  Không chạy trên iPhone (web), máy tính, hoặc địa chỉ `http://192.168…` khi thử trong mạng nhà.

## Cần quyết định / kiểm tra thêm khi đóng gói

- **Luôn build bằng `npm run build`** (không gọi thẳng `vite build`): lệnh này chạy `bundle` để tạo lại
  `public/world-updates/world-canonical.json` đầy đủ. Khi chạy `npm run dev`, tính năng đồng bộ của app có thể
  ghi đè file này thành bản rút gọn (không có điển tịch); bản build sẽ tự tạo lại.
- **Ảnh chưa có trên kho `codex-data-lingervox/image`** (03/12/2026): `dakini`, `inky_arbiter`, `mizuumi`,
  `hulking_shadow_demon`. Tải ảnh lên kho (đúng tên, đuôi .webp) là app tự nhận.
- **Ảnh để ở `etarbox.onrender.com`** (`1h-rabit.png`, `31cfb3.png`) hiển thị được khi có mạng nhưng không lưu
  offline được, vì máy chủ đó không cho phép CORS. Muốn xem offline thì chuyển ảnh sang kho `codex-data-lingervox`.

- **appId** đang đặt là `com.lingervox.codex` trong `capacitor.config.json`. Đổi thoải mái **trước** lần phát
  hành đầu tiên, sau đó không đổi được nữa (Google Play coi là app khác).
- **Icon và màn hình chờ**: dùng `@capacitor/assets` để sinh từ `public/assets/frames/logoapp.webp`
  (nên có bản PNG 1024×1024).
- **Xác thực Creator (Ed25519)** dùng Web Crypto. Cần Android System WebView / Chrome đủ mới (khoảng bản 137 trở
  lên). Máy cũ chưa cập nhật WebView có thể báo chữ ký không hợp lệ. Nếu cần hỗ trợ máy cũ, thay bằng thư viện
  `@noble/ed25519`.
- **Bộ nhớ localStorage** (~5–10 MB) giống trên web. Ảnh base64 nhiều có thể chạm giới hạn. Gỡ app là mất dữ liệu,
  nên nhắc người dùng xuất sao lưu.
- **Thử trên điện thoại qua `http://192.168…`** (không phải https) thì trình duyệt tắt Web Crypto → xác thực
  Creator báo lỗi. Đây không phải lỗi app; trong APK hoặc trên https sẽ chạy bình thường.
- Modal mới thêm sau này: nếu muốn tự xử lý nút Back, lắng nghe sự kiện `lingervox:back` trên `window`, đóng modal
  rồi gọi `event.preventDefault()`. Modal có nền tối `fixed inset-0 bg-black/..` thì đã được tự đóng sẵn.
