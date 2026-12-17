# Báo Cáo Kiểm Định Cơ Sở Dữ Liệu — Vườn Dưa Tri Thức MR HAI (Migration 004 · V2.1)

## 1. Giải thích rõ 2 bảng mới bổ sung từ V1.0 (5 bảng) → V2.0/V2.1 (7 bảng)

| Nhóm | Tên bảng | Quan hệ khóa ngoại (FK) | Mục đích & Lý do cần bổ sung |
| :--- | :--- | :--- | :--- |
| **V1.0 (5 bảng gốc)** | `melon_sessions` | `class_id → classes(id)` | Quản lý buổi học theo ngày & tách nhiều buổi trong cùng 1 ngày (`session_code`), giữ cột `is_closed` khóa chỉnh sửa buổi đã chốt. |
| | `melon_profiles` | `student_id → students(id)`, `class_id → classes(id)` | Hồ sơ cây dưa tổng hợp theo `(student_id, class_id, academic_year)`, dùng khóa hàng `SELECT ... FOR UPDATE` chống thu hoạch kép. |
| | `melon_events` | `class_id`, `student_id`, `session_id → melon_sessions(id)`, `reversed_event_id → melon_events(id)` | Sổ sự kiện bất biến (Single Source of Truth) có `UNIQUE(source_event_id)` chống ghi lặp khi mất mạng/nhấn kép và `UNIQUE(reversed_event_id)` chống hoàn tác 2 lần. |
| | `melon_crops` | `student_id`, `class_id`, `harvest_event_id → melon_events(id)` | Sổ mã vụ đã thu hoạch có `UNIQUE(student_id, class_id, academic_year, crop_number)` bảo đảm **mỗi mã vụ chỉ được thưởng 10 điểm đúng 1 lần**. |
| | `melon_point_transactions` | `class_id`, `student_id`, `melon_event_id → melon_events(id)` | Sổ đối soát điểm thi đua riêng của Vườn dưa (`source_tag = 'melon_garden_harvest' / 'melon_garden_undo'`) tách bạch hoàn toàn với điểm kiểm tra & dữ liệu lịch sử cũ. |
| **V2.0/V2.1 (+2 bảng mới)** | **`melon_session_audit_logs`** | `session_id → melon_sessions(id)`, `class_id → classes(id)`, `actor_id → auth.users(id)` | **Mục đích:** Ghi nhật ký bất biến mọi thao tác `start` / `close` / `reopen` buổi học kèm `reason` (lý do bắt buộc khi mở lại), `summary_snapshot` (ảnh chụp 10 chỉ số tổng kết buổi) và `actor_id`.<br>**Lý do bổ sung:** Đáp ứng yêu cầu V2.0 *“Mở lại buổi đã chốt cần quyền giáo viên được phân công, lý do và nhật ký thao tác”* — nếu chỉ lưu 1 cột `reopen_reason` trên `melon_sessions` thì lần mở lại thứ 2 sẽ ghi đè mất lịch sử lần 1. |
| | **`melon_teacher_notes`** | `class_id → classes(id)`, `student_id → students(id)`, `recorded_by → auth.users(id)` | **Mục đích:** Lưu danh sách nhận xét sư phạm của giáo viên theo từng học sinh & năm học (`academic_year`).<br>**Lý do bổ sung:** Đáp ứng yêu cầu V2.0 mục 7 (*Tab Nhận xét giáo viên trong Hồ sơ thi đua cá nhân & PDF A4*) và mục 8 (*Cột Nhận xét trong Ma trận theo dõi & Sheet `01_Tong_hop` Excel*) mà **không sửa cấu trúc bảng `students` cũ của LMS**. |

---

## 2. Đối chiếu tương thích Schema LMS hiện tại (`schema.sql`)

| Hạng mục kiểm định | Trạng thái thiết kế SQL | Chi tiết đối chiếu |
| :--- | :---: | :--- |
| **Foreign Keys** | ĐẠT | Tất cả `class_id`, `student_id`, `recorded_by` tham chiếu đúng kiểu `UUID` của `public.classes(id)`, `public.students(id)`, `auth.users(id)` hiện có. |
| **RLS & quyền giáo viên** | ĐẠT | Bật RLS 7/7 bảng; `melon_assert_teacher_access(p_class_id)` xác minh `classes.teacher_id = auth.uid()` hoặc `profiles.role = 'admin'`; thu hồi `EXECUTE` khỏi `PUBLIC`/`anon`, chỉ cấp `authenticated`. |
| **Quyền học sinh** | ĐẠT | Policy `SELECT` riêng `student_id = auth.uid()` cho phép học sinh chỉ đọc hồ sơ/sự kiện/nhận xét của chính mình; tuyệt đối không có policy `INSERT/UPDATE/DELETE`. |
| **Giao dịch thu hoạch & chống cộng 2 lần** | ĐẠT | `melon_harvest_melons` khóa hàng `melon_profiles ... FOR UPDATE`, tính lại `pending` trên server, ghi `melon_crops` với `UNIQUE(student_id, class_id, academic_year, crop_number)` — nhấn kép hoặc 2 thiết bị thu cùng lúc quả cuối chỉ 1 giao dịch thành công. |
| **Đồng bộ `point_history`** | ĐẠT | Mỗi lượt thu hoạch tạo đúng 1 dòng `point_history` (`action_type = 'add'`, gắn thẻ `[MELON_GARDEN|event=...|crops=...|by=...]`); trigger `update_total_stars` hiện có tự cộng `students.total_stars`, không sửa điểm lịch sử cũ, không đụng điểm kiểm tra chính thức. |
| **Hoàn tác sau thu hoạch** | ĐẠT | `melon_undo_event` dùng giao dịch đảo (không xóa dòng cũ), kiểm tra ảnh hưởng điểm, yêu cầu `p_confirm_point_impact = true`, xóa mã vụ tương ứng trong `melon_crops` và ghi dòng `deduct` vào `point_history` gắn thẻ `[MELON_GARDEN_UNDO|orig=...|undo=...|by=...]`. |
| **Khóa buổi đã chốt** | ĐẠT | `melon_assert_session_open` được gọi trong cả 3 RPC (`melon_record_activity`, `melon_harvest_melons`, `melon_undo_event`), chặn chỉnh sửa từ cả UI lẫn gọi API trực tiếp khi `is_closed = true`. |
| **Dữ liệu xuyên tuần / xuyên tháng** | ĐẠT | `melon_recompute_profile` tổng hợp toàn bộ `melon_events` theo `(student_id, class_id, academic_year)` nên đổi tuần/tháng/buổi không bao giờ mất cây. |
| **Khôi phục khi mất mạng** | ĐẠT | Mọi lệnh ghi mang `source_event_id` (`UNIQUE`); gửi lại cùng mã khi rớt mạng trả về `idempotent_replay = true` và bản ghi cũ, không cộng trùng. |
| **Kiểm thử chạy thực tế trên Supabase Local/Staging** | **BLOCKED** | Máy cục bộ chưa cài Supabase CLI / Docker và chưa chạy lên Production theo chỉ đạo. Cần chạy `004_melon_garden_tables.sql` + `004_melon_garden_verify.sql` trên 1 Supabase Staging Project trước khi lên Production. |
