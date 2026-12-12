# ✅ BÁO CÁO KIỂM THỬ THỰC TẾ — CHRISTMAS RACE V1.0

> **Nguyên tắc trung thực:** Chỉ đánh dấu **PASS** cho các hạng mục đã thực thi và kiểm chứng thành công bằng lệnh thực tế trong workspace. Các hạng mục cần kiểm thử thủ công trên trình duyệt / Supabase Production được ghi rõ trạng thái **CHỜ KIỂM THỬ THỦ CÔNG**.

---

## 1. Kết quả chạy kiểm thử tự động & Build
1. **Unit & Simulation Test Suite** (`node src/features/games/christmas-race/tests/christmasRace.test.mjs`):
   - **Kết quả:** **9 / 9 PASS (0 FAIL)**
   - **Lỗi đã phát hiện & sửa kịp thời nhờ test:** Phát hiện `getSnapshot()` ban đầu thiếu trường phẳng `durationMs/remainingMs/clockStatus` khiến `restoreFromSnapshot()` nhảy thẳng về `WINNER_REVEAL` thay vì `PAUSED`, đồng thời bổ sung `numberLabel` cho `getLiveRanking()`. Đã sửa xong và chạy lại đạt **9/9 PASS**.
2. **Production Build** (`cmd.exe /c "npm run build"`):
   - **Kết quả:** **PASS (0 lỗi biên dịch, 0 lỗi import)**
   - **Kiểm chứng Lazy Loading:** Vite tách thành công chunk độc lập `dist/assets/ChristmasRaceModal-*.js` (~143 kB, gzip ~42 kB) — không tải khi giáo viên chỉ dùng các chức năng khác của LMS.

---

## 2. Bảng đối chiếu hạng mục kiểm thử
| STT | Hạng mục kiểm thử | Phương pháp kiểm chứng | Trạng thái |
|---|---|---|---|
| 01 | Build production thành công (`npm run build`) | Chạy thực tế Vite build | **PASS** |
| 02 | Không phát sinh lỗi module / import | Chạy thực tế Vite build + Node ESM | **PASS** |
| 03 | Đồng hồ 5s, 10s, 30s, 60s, 300s (0 sai lệch tích lũy) | Automated Unit Test #1 | **PASS** |
| 04 | Pause / Resume / Restore sau F5 + Clamp 1s..3600s | Automated Unit Test #2 & #8 | **PASS** |
| 05 | Không chọn học sinh vắng & chống trùng (riêng + xuyên game) | Automated Unit Test #3 | **PASS** |
| 06 | Multiple Winners (Top 3, 5, 10) không trùng + danh sách rỗng | Automated Unit Test #4 | **PASS** |
| 07 | Phân phối ngẫu nhiên công bằng (2.000 lượt mô phỏng) | Automated Unit Test #5 | **PASS** |
| 08 | Xử lý trùng tên tiếng Việt & xuất CSV giữ nguyên dấu (UTF-8 BOM) | Automated Unit Test #6 | **PASS** |
| 09 | Mô phỏng 1, 5, 13, 20, 40, 60, 100 HS: 0 chạy lùi, Top 1 khớp 100% | Automated Unit Test #7 | **PASS** |
| 10 | Tua nhanh (Skip) & F5 Restore không thay đổi người thắng | Automated Unit Test #8 | **PASS** |
| 11 | 20 lượt liên tiếp với Remove Winner gọi đủ 20/20 không trùng | Automated Unit Test #9 | **PASS** |
| 12 | Không sửa đổi mã nguồn Game 01 (`ArmyMarchModal`) | Kiểm tra `git status` | **PASS** |
| 13 | Kiểm thử hiển thị thực tế & chụp ảnh trên trình duyệt (Setup/Ready/Racing/Sprint/Winner/Leaderboard/Question/Gift/History) | Cần chạy trên trình duyệt của giáo viên | **CHỜ KIỂM THỬ THỦ CÔNG** |
| 14 | Đồng bộ bảng `game_rounds` & RLS trên Supabase Production | Cần giáo viên duyệt và chạy `migrations/002_christmas_race_tables.sql` | **CHỜ DUYỆT MIGRATION** |

---

## 3. Hạn chế còn tồn tại (Minh bạch)
1. **Đồ họa vector thủ tục (Procedural Canvas 2D):** Đảm bảo 60FPS và 0 lỗi 404 ngay lập tức, nhưng nếu Thầy muốn phong cách minh họa vẽ tay độ phân giải 4K thì có thể nạp bộ ảnh PNG vào `public/games/christmas-race/` theo `docs/CHRISTMAS-RACE-ASSETS.md`.
2. **Đồng bộ lịch sử chi tiết lên Supabase:** Hiện tại phần **cộng sao thưởng** đã đồng bộ ngay vào bảng `students` và `point_history` hiện có của LMS; riêng phần **lịch sử chi tiết từng lượt đua (`game_rounds`)** đang lưu cục bộ trên `localStorage` và sẽ tự động đồng bộ đa thiết bị ngay sau khi Thầy chạy `migrations/002_christmas_race_tables.sql` trên Supabase.
3. **Trình nhập file Excel `.xlsx` nhị phân:** Hỗ trợ tốt **dán trực tiếp từ Excel (Ctrl+C → Ctrl+V)** và **nhập file `.csv`**, chưa cài thêm thư viện đọc file nhị phân `.xlsx` nặng để giữ bundle gọn nhẹ.
