# 🎅 HƯỚNG DẪN GIÁO VIÊN — CUỘC ĐUA ÔNG GIÀ NOEL (CHRISTMAS RACE V1.0)

> **Phân hệ:** MR HAI LMS – GAME CENTER (GAME MODULE 02)  
> **Vị trí trong LMS:** Sổ Nề Nếp → Thanh công cụ trò chơi → Nút **`🎅 Cuộc Đua Ông Già Noel 🎄`**

---

## 1. Quy trình sử dụng nhanh trên lớp (30 giây)
1. Chọn lớp học đang dạy tại **Sổ Nề Nếp** (hoặc chọn trực tiếp ở Cột A trong màn hình Thiết lập).
2. Nhấn **`🎅 Cuộc Đua Ông Già Noel 🎄`**.
3. Kiểm tra 3 cột thiết lập:
   - **Cột A (Danh sách học sinh):** Tự động nạp sĩ số lớp, tự bỏ qua học sinh đang điểm danh Vắng. Có thể dán nhanh cột tên từ Excel, nhập file `.csv`, sắp xếp A–Z, xáo trộn hoặc nạp 20 HS Demo khi cần tập dượt.
   - **Cột B (Đồng hồ điện tử `HH:MM:SS`):** Mặc định **10 giây**, có 11 mốc chọn nhanh (`5s` → `300s`) và tùy chỉnh `1 giây – 60 phút`. Chọn giao diện **☀️ Ban ngày** hoặc **🌙 Đêm Noel**.
   - **Cột C (5 Chế độ chơi & Âm thanh):** Chọn chế độ phù hợp tiết học, bật/tắt chống gọi trùng (riêng game hoặc xuyên game với Bộ Đội Hành Quân), điều chỉnh âm lượng.
4. Bấm **`▶ BẮT ĐẦU CUỘC ĐUA`** → Màn hình vào trạng thái chờ **`ARE YOU READY?`** → Bấm **`BẮT ĐẦU!`** hoặc nhấn phím **`Space`**.

---

## 2. 5 Chế độ chơi tích hợp
| Mã | Tên chế độ | Cách dùng hiệu quả trong tiết học |
|---|---|---|
| **MODE 01** | 🎯 Gọi tên ngẫu nhiên | Gọi kiểm tra bài cũ, đọc bài, mời lên bảng. Người về nhất nhảy lên xe tuần lộc. |
| **MODE 02** | ❓ Đếm ngược & Trả lời | Hiện câu hỏi Tiếng Anh (English 6–9 Global Success) ở nửa trên màn hình để cả lớp cùng suy nghĩ trong lúc đua. Hết giờ mời bạn về nhất trả lời; đáp án **chỉ hiện khi giáo viên bấm "Kiểm tra đáp án"**. |
| **MODE 03** | 🎁 Hộp quà Giáng sinh | Học sinh thắng chọn mở **duy nhất 1/10 hộp quà bí mật**. Giáo viên bấm **"Chỉnh sửa quà"** để tự thêm/sửa/xóa quà, điểm thưởng & số lượng. |
| **MODE 04** | 🚩 Đua theo Đội (2–6 đội) | Chia lớp thành 2–6 đội, mỗi đội có Ông già Noel màu cờ riêng. Cộng sao đồng loạt cho cả đội chiến thắng. |
| **MODE 05** | 🏆 Nhiều người thắng (Top K) | Chọn cùng lúc Top 2, 3, 5, 10 hoặc tùy chỉnh (tuyệt đối không trùng người). |

---

## 3. Phím tắt trình chiếu Tivi lớp học
- **`Space`**: Bắt đầu / Tạm dừng / Tiếp tục cuộc đua.
- **`Enter`**: Đua lượt mới (khi đang ở màn hình kết quả).
- **`F`**: Bật / Tắt Toàn màn hình.
- **`M`**: Bật / Tắt Nhạc nền Giáng sinh.
- **`S`**: Bật / Tắt Hiệu ứng âm thanh (chuông tuần lộc, đếm ngược).
- **`L`**: Mở / Thu gọn Bảng Xếp Hạng góc phải dưới.
- **`R`**: Đặt lại lượt đua (có hộp thoại xác nhận).
- **`Esc`**: Đóng hộp thoại / bảng thông báo đang mở (không thoát nhầm khỏi game).

*(Phím tắt tự động vô hiệu hóa khi Giáo viên đang gõ chữ trong ô tìm kiếm hoặc nhập danh sách.)*

---

## 4. Hướng dẫn Triển khai Vercel & Rollback an toàn
### Triển khai Vercel
1. Kiểm tra bản dựng production: `npm run build` (xác nhận có chunk tách riêng `ChristmasRaceModal-*.js` được lazy-load).
2. Push lên nhánh `main` (hoặc nhánh deploy đã cấu hình trên Vercel).
3. *(Tùy chọn đồng bộ lịch sử đa thiết bị)*: Chạy file SQL `migrations/002_christmas_race_tables.sql` trong Supabase SQL Editor khi Giáo viên muốn lưu lịch sử chi tiết vào bảng `game_rounds`. Trước khi chạy migration này, game vẫn lưu điểm sao bình thường vào `students` / `point_history` và lưu lịch sử cục bộ trên máy.

### Hướng dẫn Rollback (hoàn tác nếu cần)
- **Cách nhanh trên Vercel:** Vào Dashboard Vercel → Deployments → chọn bản deployment trước commit tích hợp Christmas Race → bấm **Promote to Production**.
- **Cách qua Git:** `git revert <commit-hash>` rồi `git push`. Không ảnh hưởng dữ liệu học sinh hay Game 01 (`Bộ Đội Hành Quân`) vì toàn bộ mã nguồn Christmas Race nằm biệt lập trong `src/features/games/christmas-race/`.
