# Việc cần làm / cần nhớ (Lingervox)

Ghi chú giữa các phiên làm việc. Làm xong mục nào thì đánh dấu [x].

## Dữ liệu thế giới trên GitHub (kho `etar9605/codex-data-lingervox`)

- [x] Bổ sung ảnh vào bản cập nhật dữ liệu thế giới (thư mục `image/`, đuôi `.webp`, đúng tên):
  - `dakini`
  - `inky_arbiter`
  - `mizuumi`
  - `hulking_shadow_demon`
  (16/12/2026: đã có trên kho, ảnh dakini mang tên `dakini_s_stat`.)
- [x] Gắn nhãn chủ đề cho dữ liệu trên GitHub giống trong app (thêm vào payload điển tịch):
  `"themes": { "secondary": ["tinh-tu"] }` cho **Vainheim, Regan, Nguyệt Tự Bí Ngân, Yali-yasi**.
  (Bản cập nhật thiếu nhãn thì app vẫn dùng nhãn trong file gốc, nhưng nên đồng bộ cho chắc.)
- [x] Nếu bản cập nhật trên GitHub có định nghĩa thành tựu `ke-det-anh-sao`, sửa mô tả/gợi ý cho khớp cách tính
  mới (một OC liên kết đủ 10 điểm chủ đề sao; chính 1 điểm, phụ 0,5 điểm).
  (16/12/2026: kho dữ liệu không có định nghĩa thành tựu này, không cần sửa.)
- [ ] (Tuỳ chọn) Chuyển 2 ảnh đang để ở `etarbox.onrender.com` (`1h-rabit.png`, `31cfb3.png`) sang kho trên,
  để app lưu được ảnh offline.

## Thẻ NFC (thẻ NTAG216 đã về, 16/12/2026)

- [x] Ghi thử 1 thẻ KHÔNG khóa, chạm thử xác thực vài lần.
- [ ] Tạo secret `APP_BY_ETAR_TOKEN` (xem PACKAGING-ANDROID.md) để APK tự sang App-By-Etar.
- [ ] Ghi lại thẻ thử bằng app bản mới (thẻ cũ chưa có link tải), thử trên máy có app và máy chưa có app.
- [ ] Ghi thẻ chính thức CÓ bật "Khóa thẻ chỉ-đọc".
- Cách thử trước khi có APK: cắm điện thoại qua USB → `chrome://inspect` → chuyển tiếp cổng 3000 →
  mở `http://localhost:3000` trên Chrome điện thoại.

## Đóng gói APK

- [x] Cài plugin, tạo `android/`, sửa `AndroidManifest.xml` cho NFC, GitHub tự build APK debug (09/12/2026).
- [ ] Tạo keystore và build APK release (ký) trong Android Studio.
- [x] Chạy `npm run fonts` một lần (cần mạng) và commit `public/fonts/google`.

## Bảo mật

- [ ] Xoá hoặc cất kỹ tệp `etar.lgv` gốc (chưa mã hóa). Chỉ dùng `etar-encrypted.lgv`.

## Nội dung

- [ ] Thành tựu **Kẻ Dệt Ánh Sao** cần 10 điểm, hiện chỉ có tối đa 2 điểm (4 điển tịch chủ đề phụ).
  Viết thêm điển tịch về sao/tinh tú trong các bản cập nhật sau và gắn nhãn `tinh-tu`
  (`primary` nếu sao là chủ đề chính, `secondary` nếu là chủ đề phụ).
