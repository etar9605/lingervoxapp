---
name: video-3d
description: Làm video 3D ngắn kiểu anime hoàn toàn bằng code từ lời mô tả của người dùng (bối cảnh chi tiết, nhân vật có mặt, mắt, tóc, tay, quần áo, phép thuật, góc máy), xuất MP4 có tiếng. Dùng khi người dùng nhờ làm video, clip, cảnh hoặc nhân vật 3D.
---

# Làm video 3D bằng code

Mỗi lần là một bối cảnh và một nhân vật **mới**, dựng theo lời mô tả. Cảnh mẫu ở đây (người dệt sao trên đảo bay) để mượn cách làm và công cụ, không để đổi màu rồi giao. Video sạch, không hiện code.

## Chạy

1. `bash .claude/skills/video-3d/setup.sh <thư mục tạm>`, vào thư mục đó, chạy nền `python3 -m http.server 8124 --directory site`.
2. Chốt từ lời mô tả: nơi chốn, giờ trong ngày, nhân vật, việc xảy ra theo từng giây, đường máy, tiếng. Thiếu gì thì tự chọn.
3. Sửa rồi `node build.mjs`:
   - `kit.js`: công cụ dùng chung (đường cong, bảng số đo, tấm vải, ống, lọn tóc, khối tan vào nhau, chất liệu hai tông, nét mực). Ít khi phải sửa.
   - `girl.js`: nhân vật. `world.js`: bối cảnh. `shot.js`: thời gian, máy quay, diễn xuất, hậu kỳ.
4. Xem nhân vật trước, trên nền xám: `node studio.cjs face quarter side bust full back hand shut` (ảnh ở `st/`). Mặt đạt rồi mới làm áo.
5. Chụp thử khung hình: `node film.cjs 800 450 try 0,40,100,150,214`, ghép lại mà xem, rồi vài khung cỡ 1600x900 để soi lỗi.
6. Xuất, chạy nền: `./render.sh 1920 1080 <số khung> <giây chuông ngân> ra.mp4`. Xem lại khung trích từ chính tệp MP4 rồi mới gửi.

## Cách dựng bối cảnh

- **Chọn ánh sáng trước**: một hướng sáng, một màu nắng, một màu bóng (bóng có màu, không phải đen). Mọi vật dùng chung, vật xa tan vào màu trời sau lưng nó. Đây là thứ làm cảnh liền một khối.
- **Ba lớp xa gần**: gần có chi tiết để soi, giữa có hình khối lớn, xa chỉ còn bóng dáng.
- **Số đông từ một mẫu**: cỏ, hoa, lá, cánh hoa, mây là một hình nhỏ chép hàng nghìn lần, mỗi bản lệch cỡ, góc, màu.
- **Cây**: tán là danh sách vài quả cầu, rắc cụm lá lên mặt cầu, mỗi cụm nhận sáng theo *quả cầu* chứ không theo chính nó. Nhờ vậy tán có mảng sáng tối rõ như vẽ.
- **Đá, mây**: khối tròn bị nhiễu đẩy méo, tô hai ba tông phẳng. **Nền gạch, hoa văn**: tính thẳng trong shader nên phóng to vẫn nét.
- **Chuyển động nhỏ khắp nơi**: gió qua cỏ, cánh hoa bay, vòng xoay. Một sự kiện lan ra từ một điểm, cả cảnh đọc chung một đồng hồ.

## Cách dựng nhân vật

Thứ tự: bảng số đo → đầu → mắt → tóc → thân → áo → tay → diễn. Giữ cả người trên hình, thay dần từng phần thô.

- **Mặt**: gần như phẳng ở phía trước, gập nhanh ở thái dương, cằm nhỏ. Mắt cao khoảng 37 % từ cằm, hai mắt cách nhau hơn một mắt, mũi chỉ là chấm. Không để ánh sáng khắc lên mặt (`flat`), chỉ vẽ bóng tóc mái và má hồng.
- **Mắt** vẽ bằng công thức, theo lớp: tròng trắng → mống chuyển màu → đồng tử → bóng mi → đốm sáng → mi trên dày → mi dưới → nếp mí. Con ngươi dời nhẹ theo góc nhìn để mắt có chiều sâu.
- **Tóc**: một lớp vỏ cách sọ, rồi từng lọn có mặt cắt thấu kính, vuốt nhọn, khác nhau về rộng và dài. Dải bóng sáng vẽ sẵn. Tóc sau cổ phải tối.
- **Áo**: mỗi mảnh là một tấm đi qua các mặt cắt, nếp lớn dần về gấu. Viền vàng, hoa văn vẽ trong shader. Nhiều lớp chồng nhau và vài món kim loại nhỏ là thứ tạo cảm giác chi tiết.
- **Tay**: xương tan vào nhau rồi mới tạo lưới, ngón hơi cong, không duỗi thẳng.
- **Nét vẽ**: hai tông với ranh giới gọn, bóng có màu riêng theo chất liệu, viền sáng ngược, nét mực dày cỡ 1,5 điểm ảnh dù xa hay gần.
- **Diễn**: thở, chớp mắt, đầu nghiêng, mắt nhìn tới trước rồi đầu mới quay, tóc và vải tới sau.

## Máy quay và hậu kỳ

Một cú máy: cảnh rộng bay nhanh → chậm lại → cận mặt đúng lúc có chuyện. Ống kính hẹp dần, nền mờ dần khi vào cận. Sau đó quầng sáng, nén vùng cháy, tăng tương phản và độ tươi, tối nhẹ bốn góc.

## Điều đã vấp

- `ShaderPass` chép uniform và làm mất texture của render target: gán lại sau khi tạo, nếu không hình đen hết.
- Trong `toon`, `paint` chạy trước phần sáng nên đừng đặt biến trùng tên (`lit`, `fl`, `near`, `o`, `l`). Hàm có `fwidth` để ở `frag`, không để ở `head`.
- Nét mực ở vật xa bị lốm đốm đen: đặt `line: 0` cho vật xa hơn 20 m.
- Hai lớp váy gần nhau sẽ đâm xuyên: lớp ngoài phải rộng hơn hẳn ở mọi độ cao.
- Vật phát sáng nhỏ không tự có quầng: thêm một tấm sáng quay về máy.
- `studio.cjs` không đổi sang sRGB nên màu đậm hơn phim. Chốt màu bằng khung phim.
- Mọi chuyển động phải tính từ số khung, không dùng `Math.random` hay đồng hồ, vì bốn trình duyệt chia nhau các khung.
- Nhân vật mẫu mới đẹp ở góc trước và chếch. Nhìn ngang, tóc sau đầu còn phồng thành khối và đỉnh đầu hở: muốn quay vòng quanh thì làm lại tóc sau trước.
