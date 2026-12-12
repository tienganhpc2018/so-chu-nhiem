# 🎨 TÀI NGUYÊN ĐỒ HỌA & ÂM THANH — CHRISTMAS RACE V1.0

> **Asset Manifest:** `public/games/christmas-race/manifest.json`

---

## 1. Kiến trúc Đồ họa 60FPS không lỗi 404
Toàn bộ đồ họa mặc định của Christmas Race được dựng bằng **HTML5 Canvas 2D Procedural Vector + Hoạt hình xương 2D** để:
- Chạy mượt **60FPS** trên cả máy tính giáo viên lẫn tivi lớp học (tối đa 100 học sinh), tải tức thì (**0 lỗi 404** do thiếu ảnh).
- Tách thành **6 lớp Parallax** (Bầu trời / Cực quang → Núi tuyết → Rừng thông → Làng nhà gỗ Noel → Đường tuyết kẻ vạch xuất phát/đích → Tiền cảnh người tuyết, cây kẹo, hộp quà & tuyết rơi) cho cả 2 chủ đề:
  - **Ban ngày (`day`)**: Bầu trời xanh `#BDEBFF`, nắng ấm, núi tuyết sáng.
  - **Ban đêm (`night`)**: Trời xanh đêm `#12355B`, mặt trăng, sao lấp lánh, dải cực quang nhẹ, cây thông lên đèn, nhà gỗ phát sáng, đèn đường và khói ống khói.
- **Nhân vật Chibi Ông Già Noel (`santaRenderer.js`)**: Hỗ trợ 8 trạng thái hoạt ảnh (`idle`, `ready`, `run`, `sprint`, `jump`, `celebrate`, `wave`, `sleigh`), râu & quả bông mũ lắc theo quán tính, túi quà mang số thứ tự, bóng tiếp xúc mặt đất và thuật toán chống chồng lấn thẻ tên 2D.
- **Xe trượt tuyết & 2 chú Tuần lộc (`reindeerSleighRenderer.js`)**: Đứng chờ sau vạch đích (chớp mắt, vẫy đuôi, gật đầu, giậm chân), đón người chiến thắng bật nhảy lên xe, nhún lò xo và phi nước đại kéo xe trong tiếng chuông & pháo giấy.

---

## 2. Hướng dẫn thay thế hình ảnh / Sprite Atlas tùy chỉnh
Nếu sau này Thầy muốn nâng cấp sang bộ tranh PNG hoặc Sprite Atlas vẽ tay:
1. Đặt tệp ảnh vào các đường dẫn đã khai báo sẵn trong `public/games/christmas-race/manifest.json`:
   - Nền ban ngày: `public/games/christmas-race/backgrounds/day/`
   - Nền ban đêm: `public/games/christmas-race/backgrounds/night/`
   - Sprite Santa / Tuần lộc: `public/games/christmas-race/sprites/`
2. Cập nhật hàm vẽ trong:
   - `src/features/games/christmas-race/renderers/christmasSceneryRenderer.js`
   - `src/features/games/christmas-race/renderers/santaRenderer.js`
   - `src/features/games/christmas-race/renderers/reindeerSleighRenderer.js`
3. Tỷ lệ khuyến nghị: **1920×1080 (16:9)**, định dạng `.webp` hoặc `.png` nén nhẹ (< 350 KB/lớp nền) để giữ mượt 60FPS.

---

## 3. Hệ thống Âm thanh & Hướng dẫn đổi nhạc nền MP3/WAV/OGG
- **Mặc định (`christmasAudioManager.js`)**: Bộ tổng hợp **Web Audio API** nguyên bản (không phụ thuộc file ngoài, không vi phạm bản quyền):
  - Nhạc nền Giáng sinh tự tăng nhịp độ (+28%) ở giai đoạn **Final Sprint**.
  - Đầy đủ SFX: đếm ngược `3-2-1-GO`, tăng tốc, chuông xe tuần lộc, kèn chiến thắng, mở hộp quà, trả lời Đúng/Sai.
  - Có **Audio Ducking** (tự giảm nhạc nền khi đọc lời dẫn hoặc phát âm câu hỏi Tiếng Anh) và `DynamicsCompressorNode` chống chói tai.
  - Tự tắt sạch 100% khi đóng game.
- **Thay nhạc nền tùy chỉnh ngay trong giao diện**:
  1. Ở màn hình **Thiết lập → Cột C**, bấm nút **`🎵 Đổi nhạc MP3/WAV`**.
  2. Chọn file `.mp3`, `.wav` hoặc `.ogg` từ máy tính của Thầy.
  3. Âm lượng được điều chỉnh riêng theo thanh kéo **Nhạc nền** và tự động tăng nhịp nhẹ ở giai đoạn nước rút.
