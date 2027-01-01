---
name: video-3d
description: Làm video 3D ngắn kiểu anime hoàn toàn bằng code từ lời mô tả của người dùng (bối cảnh, nhân vật, phép thuật, góc máy), xuất MP4 có tiếng. Dùng khi người dùng nhờ làm video, clip hoặc cảnh 3D như video "Anime Meadow" của Clay Engine.
---

# Làm video 3D bằng code

Cảnh nền là [Anime Meadow](https://github.com/andrewtdiz/anime-meadow) (MIT, ghi nguồn khi đăng), viết cho Clay Engine. Tải Clay Engine phải đăng nhập tài khoản Clay, nên ở đây cảnh chạy bằng Three.js trong Chromium không màn hình, qua hai lớp nối `three-shim.js` và `clay-shim.js`.

## Các bước

1. `bash .claude/skills/video-3d/setup.sh <thư mục tạm>`, rồi vào `<thư mục tạm>/web` và chạy máy chủ: `python3 -m http.server 8123 --directory site` (chạy nền).
2. Từ lời mô tả, chốt: bối cảnh, nhân vật, việc xảy ra theo từng giây, đường máy quay, tiếng. Người dùng muốn video sạch, không hiện code.
3. Sửa cảnh, rồi `node build.mjs`:
   - `film.js`: độ dài, mốc thời gian, đường máy quay, lúc nào gió nổi.
   - `mage.js`: nhân vật mẫu. Mỗi mảnh vải là một `sheet` với hàm `f(u, v, t)` cho biết từng điểm nằm đâu ở giây `t`. Làm nhân vật khác theo cùng cách.
   - `../anime-meadow/src/field/`: `plan.ts` (cây, đá), `air.ts` (nắng, màu không khí), `trees.ts` (tán, màu lá), `sky.ts`, `grass.ts`.
4. Chụp thử trước khi xuất: `node film.cjs 800 450 try 20,60,110,190`, ghép lại và xem. Sửa tới khi đạt.
5. Xuất: `./render.sh 1920 1080 <số khung> ra.mp4` (30 khung/giây, chạy nền). Xem lại vài khung trích từ chính tệp MP4 rồi mới gửi.

## Điều đã vấp

- Clay dùng độ sâu ngược (gần 1, xa 0), Three.js thì xuôi: sửa ở `boot.js` (sương) và `three-shim.js` (trời).
- Trong Clay `modelMatrix` đã gồm ma trận từng bản sao. Thiếu bước này mọi tảng đá dồn về giữa.
- Vật có shader riêng cần `depthTwin()` để bóng đổ đúng hình.
- Ánh sáng ban ngày mạnh: màu áo phải tối và nhạt hơn màu muốn thấy, màu trắng sẽ cháy.
- Mọi chuyển động phải tính từ `t`, và `Math.random` đã cố định hạt, vì bốn trình duyệt chia nhau các khung.
- Máy không có GPU nên mỗi khung 1080p mất vài giây.
