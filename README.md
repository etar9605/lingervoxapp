# Lingervox

App đọc điển tịch của thế giới Lingervox (React 19 + Vite + Tailwind 4), đóng gói thành APK Android bằng Capacitor 9.
Dữ liệu điển tịch dùng chung với web Etarbox, lấy từ kho [`etar9605/codex-data-lingervox`](https://github.com/etar9605/codex-data-lingervox).

Phiên bản: bắt đầu từ **0.50.0**, tự tăng mỗi lần build APK. Số mới nhất xem ở [Releases](https://github.com/etar9605/lingervoxapp/releases).

## Cập nhật gần nhất

**16/12/2026: app và web dùng chung một kho dữ liệu**

- Web Etarbox (`etarbox3.1`) không còn giữ dữ liệu riêng. Cả web và app đều đọc điển tịch từ `codex-data-lingervox`.
- Các mục trước đây chỉ có trên web (quái vật, vật phẩm, Vũ kỹ của Dancer, sách…) đã được chuyển vào kho dữ liệu
  theo đúng định dạng record của app. Yi Ling được gộp vào record Chúa Tể Dối Trá.
- Thêm biến `VITE_CODEX_REF` để app đọc dữ liệu của một nhánh khác `main` khi xem trước (xem mục Chạy trên máy).
- Thống nhất cách đặt hình trong record: block hình nằm trong đúng mục mà nó minh họa. App hiện hình ngay trong mục
  đó theo thứ tự block. Web đặt chữ bên trái, hình bên phải. Chi tiết trong README của kho dữ liệu.

**09–10/12/2026: đóng gói Android**

- Cài Capacitor 9 cùng các plugin App, Filesystem, Share và NFC (`@capgo/capacitor-nfc`), tạo thư mục `android/`.
- Thẻ NFC ký danh: chạm thẻ để xác thực, chứng chỉ `.lgv` mã hóa AES-256-GCM gắn với số seri của thẻ.
- GitHub Actions tự build APK debug sau mỗi lần push.
- Font Google tải sẵn về `public/fonts/google` để mở app offline không bị sai font.

## Hướng dẫn kỹ thuật

### Chạy trên máy

Cần Node 24 trở lên (Capacitor 9 yêu cầu cho các lệnh `npx cap`).

```bash
npm install
npm run dev        # mở http://localhost:3000
```

Xem trước dữ liệu của một nhánh chưa gộp trong kho dữ liệu:

```bash
VITE_CODEX_REF=ten-nhanh npm run dev
```

Các lệnh khác:

| Lệnh | Việc làm |
|---|---|
| `npm run build` | Tải font nếu thiếu, tạo lại `public/world-updates/world-canonical.json`, kiểm tra TypeScript, build vào `dist/`. Luôn build bằng lệnh này, không gọi thẳng `vite build`. |
| `npm run lint` | Kiểm tra TypeScript (`tsc --noEmit`). |
| `npm run bundle` | Gom `src/data/codex/` thành gói thế giới trong `public/world-updates/`. |
| `npm run fonts` | Tải font Google về `public/fonts/google`. |
| `npm run lgv -- encrypt <tệp.lgv>` | Mã hóa chứng chỉ ký danh. `decrypt` để xem lại nội dung. |

### Dữ liệu điển tịch đến từ đâu

- **Nguồn chính:** kho `codex-data-lingervox`. Mỗi record là một file `data/record_*.json`, hình nằm ở `image/<tên>.webp`.
  Khi push vào `main` của kho đó, GitHub Action tự đóng gói ra `manifest.json` và `update-data-latest.json`.
- **App đọc thế nào:** `src/services/storage.ts` trỏ tới `manifest.json` của kho (nhánh `CODEX_REF`, mặc định `main`).
  App tự kiểm tra bản cập nhật (`autoCheckEnabled`), so mã gói với lịch sử đã áp dụng rồi tải gói mới
  (`src/services/worldSyncService.ts`, `src/context/AppContext.tsx`).
- **Hình:** app thử jsDelivr trước, GitHub Raw khi jsDelivr bị chặn, và nhớ ảnh thiếu trong 12 giờ
  (`src/data/frames/index.ts`, `src/services/offlineImageCache.ts`, `src/utils/missingImageCache.ts`).
- **Dữ liệu dựng sẵn trong app:** `src/data/codex/` là bản gốc đi kèm app để chạy được khi chưa có mạng.
  `npm run bundle` gom nó vào `public/world-updates/world-canonical.json`. Workflow `bundle-codex.yml` tự chạy
  bước này khi `src/data/codex/` thay đổi trên `main`.
- Khi chạy `npm run dev`, tính năng đồng bộ có thể ghi đè `world-canonical.json` thành bản rút gọn. `npm run build`
  sẽ tạo lại bản đầy đủ.

Sửa hoặc thêm điển tịch: sửa trong kho `codex-data-lingervox`, không sửa ở đây. Web và app sẽ cùng nhận bản mới.

### Cấu trúc thư mục chính

```
src/
  components/   giao diện theo màn hình (records, bookshelf, identity, settings…)
  context/      AppContext: trạng thái chung, đồng bộ dữ liệu thế giới
  data/         dữ liệu dựng sẵn, danh mục, thành tựu, đường dẫn hình
  services/     lưu trữ, đồng bộ, sao lưu, chứng chỉ .lgv, NFC
  utils/        tìm kiếm, chủ đề record, hàm riêng cho Android
android/        project Android do Capacitor tạo
scripts/        bundle dữ liệu, tải font, công cụ .lgv
```

### Android, NFC và chứng chỉ

Xem [PACKAGING-ANDROID.md](PACKAGING-ANDROID.md): các bước build APK, ký bản phát hành, cấu hình NFC trong
`AndroidManifest.xml`, cách ghi thẻ ký danh và giới hạn của chứng chỉ mã hóa.

APK debug: workflow `Build APK Android (debug)` chạy sau mỗi lần push. Tải APK ở bản phát hành thử `apk-debug`.
Mỗi lần build tự tăng số phiên bản (0.50.0 → 0.50.1). Muốn nhảy lên số lớn hơn thì sửa `version` trong `package.json`.
Trên `main`, mỗi lần build có thêm bản phát hành `v<số>` kèm APK.

## Việc cần làm tiếp

Lấy từ [VIEC-CAN-LAM.md](VIEC-CAN-LAM.md). Làm xong mục nào thì đánh dấu trong file đó.

**Thẻ NFC** (thẻ NTAG216 đã về, thẻ thử không khóa đã xác thực được)
- [ ] Ghi thẻ chính thức có bật "Khóa thẻ chỉ-đọc".

**Đóng gói APK**
- [ ] Tạo keystore và build APK release (ký) trong Android Studio.

**Bảo mật**
- [ ] Xoá hoặc cất kỹ tệp `etar.lgv` gốc (chưa mã hóa). Chỉ dùng `etar-encrypted.lgv`.

**Dữ liệu**
- [ ] Hai record dựng sẵn trong app (Shadow Stalker, Winter Rabbit trong `src/data/codex/`) còn dùng ảnh trên
  `etarbox.onrender.com`, nên không lưu offline được. Nên cập nhật bản dựng sẵn theo kho dữ liệu.

**Nội dung**
- [ ] Thành tựu **Kẻ Dệt Ánh Sao** cần 10 điểm, hiện chỉ có tối đa 2 điểm (4 điển tịch chủ đề phụ). Viết thêm điển
  tịch về sao/tinh tú và gắn nhãn `tinh-tu` (`primary` nếu sao là chủ đề chính, `secondary` nếu là chủ đề phụ).
