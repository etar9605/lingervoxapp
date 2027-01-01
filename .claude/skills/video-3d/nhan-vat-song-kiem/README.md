# Nhân vật song kiếm (từ bản vẽ của chủ nhân vật)

Dựng lại file: `pip install bpy numpy scipy scikit-image numba embreex trimesh fast-simplification pillow`, rồi trong `view/` chạy `npm i three@0.184.0 @pixiv/three-vrm@3.7.0 esbuild && mkdir -p site && node build.mjs`.
Phục vụ `view/site` ở cổng 8125 (`python3 -m http.server 8125`), `mkdir -p out`.

- `Q=full ./go.sh ten 2x1 '{v:"full"}' '{v:"face",ex:{happy:1}}'`: dựng lưới, texture, xương, ghi `view/site/model.vrm`, chụp ảnh. Bỏ `Q=full` để dựng nhanh, texture nửa cỡ.
- `./cmp.sh` (cần `ref.png` là bản vẽ 1080×1065): dựng rồi đặt bản vẽ, bản 3D và ảnh chồng hai bản cùng tỷ lệ vào `cmp.png`; `./cmp.sh pose` chỉ chụp lại dáng.
- `python3 blend.py`: xuất `out/*.blend`, `out/*.fbx` và texture. `python3 check.py fbx` / `blend`: mở lại để kiểm tra.
- `python3 viewer.py`: trang HTML tự chứa để xoay xem.

`body.py` thân, `face.py` mặt và biểu cảm, `hair.py` tóc, `cloth.py` trang phục và kiếm, `paint.py` màu, `view/pose.js` dáng.

Tiết diện chân (`LEG` trong `body.py`) lấy theo số đo từ model mẫu công khai của pixiv (VRM1_Constraint_Twist_Sample), chỉ lấy số đo, không chép lưới.
