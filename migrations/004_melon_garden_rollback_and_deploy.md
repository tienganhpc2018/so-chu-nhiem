# Hướng Dẫn Sao Lưu, Triển Khai & Rollback Giữ Dữ Liệu (Migration 004 – Vườn Dưa Tri Thức V2.0)

> **Nguyên tắc an toàn:** Không bao giờ xem `DROP TABLE` là phương án hoàn nguyên duy nhất. Luôn sao lưu trước khi chạy migration và ưu tiên **Rollback giữ nguyên dữ liệu (Non-Destructive Rollback)** khi có sự cố sau triển khai.

---

## Phần A: Phương án sao lưu trước khi triển khai Production

1. **Tạo bản sao lưu tự động trên Supabase Dashboard:**
   - Vào **Supabase Project → Database → Backups → Create manual backup** (hoặc bật Point-in-Time Recovery nếu dùng gói Pro).
2. **Sao lưu nhanh bảng liên quan (`point_history`, `students`, `classes`) bằng `pg_dump`:**
   ```bash
   pg_dump "$SUPABASE_DB_URL" \
     --table=public.classes \
     --table=public.students \
     --table=public.point_history \
     --table=public.attendance \
     --format=custom \
     --file="backup_pre_melon_004_$(date +%Y%m%d_%H%M).dump"
   ```

---

## Phần B: Quy trình triển khai từng bước (Staging → Production)

1. **Bước 1 (Staging / Bản sao):**
   - Chạy `migrations/004_melon_garden_tables.sql` trên Supabase Staging / Local.
   - Chạy `migrations/004_melon_garden_verify.sql` và xác nhận đủ 4 thông báo `PASS`.
2. **Bước 2 (Kiểm thử thực tế 2 thiết bị trên Staging):**
   - Đăng nhập tài khoản giáo viên chủ nhiệm ở **Tivi (TV Presentation Mode)** và **Điện thoại (Teacher Control Mode)**.
   - Tưới `+2` từ điện thoại → xác nhận Tivi sáng ô & cập nhật ngay không cần F5.
   - Bấm thu hoạch đồng thời trên 2 máy cho quả cuối cùng → xác nhận chỉ 1 máy thành công, `point_history` chỉ thêm đúng 1 bản ghi `+10`.
   - Bấm **Chốt buổi** → xác nhận không thể tưới/hái thêm từ cả giao diện lẫn gọi RPC trực tiếp; thử **Mở lại buổi** có lý do → xác nhận lưu audit log.
   - Đăng nhập tài khoản khác không phải giáo viên lớp đó → xác nhận bị chặn mã lỗi `42501`.
3. **Bước 3 (Production — chỉ sau khi Thầy duyệt):**
   - Chạy `migrations/004_melon_garden_tables.sql` trên Supabase Production.
   - Gộp nhánh `feat/vuon-dua-tri-thuc` vào `main` và triển khai Vercel Production.

---

## Phần C: Phương án Rollback GIỮ DỮ LIỆU (Khuyến nghị — Không xóa bảng)

Khi cần tạm dừng tính năng Vườn Dưa sau khi đã phát sinh dữ liệu thật mà **vẫn bảo toàn 100% lịch sử tưới, thu hoạch và đối soát điểm**:

```sql
-- 1. Khóa toàn bộ quyền ghi qua RPC ngay lập tức (không xóa dữ liệu)
REVOKE EXECUTE ON FUNCTION public.melon_record_activity(UUID, UUID, TEXT, TEXT, DATE, TEXT, TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.melon_harvest_melons(UUID, UUID, TEXT, TEXT, DATE, INTEGER, TEXT, TEXT) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.melon_undo_event(UUID, TEXT, BOOLEAN, TEXT) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.melon_close_session(UUID, TEXT, TEXT, DATE, TEXT, TEXT, TEXT, JSONB) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.melon_reopen_session(UUID, TEXT, TEXT, TEXT) FROM authenticated;

-- 2. Chuyển toàn bộ bảng Vườn dưa sang schema lưu trữ (archive) để đóng băng dữ liệu an toàn
CREATE SCHEMA IF NOT EXISTS archive_melon_v2;
ALTER TABLE IF EXISTS public.melon_teacher_notes SET SCHEMA archive_melon_v2;
ALTER TABLE IF EXISTS public.melon_point_transactions SET SCHEMA archive_melon_v2;
ALTER TABLE IF EXISTS public.melon_crops SET SCHEMA archive_melon_v2;
ALTER TABLE IF EXISTS public.melon_events SET SCHEMA archive_melon_v2;
ALTER TABLE IF EXISTS public.melon_profiles SET SCHEMA archive_melon_v2;
ALTER TABLE IF EXISTS public.melon_session_audit_logs SET SCHEMA archive_melon_v2;
ALTER TABLE IF EXISTS public.melon_sessions SET SCHEMA archive_melon_v2;

-- 3. Phục hồi điểm trong point_history bằng GIAO DỊCH BÙ (KHÔNG XÓA dòng lịch sử cũ):
-- Kiểm tra số điểm ròng đã cộng từ Vườn dưa theo từng học sinh:
-- SELECT student_id, class_id,
--        SUM(CASE WHEN action_type = 'deduct' THEN -points_changed ELSE points_changed END) AS melon_net_points
-- FROM public.point_history
-- WHERE reason LIKE '[MELON_GARDEN%'
-- GROUP BY student_id, class_id
-- HAVING SUM(CASE WHEN action_type = 'deduct' THEN -points_changed ELSE points_changed END) > 0;
--
-- Nếu cần thu hồi về đúng trạng thái trước khi bật Vườn dưa mà vẫn giữ trọn nhật ký:
-- INSERT INTO public.point_history (student_id, class_id, points_changed, reason, action_type)
-- SELECT student_id, class_id,
--        SUM(CASE WHEN action_type = 'deduct' THEN -points_changed ELSE points_changed END),
--        '[MELON_GARDEN_ROLLBACK] Thu hồi bù điểm Vườn dưa khi hoàn nguyên phiên bản',
--        'deduct'
-- FROM public.point_history
-- WHERE reason LIKE '[MELON_GARDEN%'
-- GROUP BY student_id, class_id
-- HAVING SUM(CASE WHEN action_type = 'deduct' THEN -points_changed ELSE points_changed END) > 0;
```

> Sau bước trên, quay mã nguồn giao diện về commit trước khi tích hợp (`git revert <commit>`); toàn bộ dữ liệu cũ của LMS giữ nguyên 100%, đồng thời dữ liệu Vườn Dưa vẫn nằm nguyên vẹn trong `archive_melon_v2` để khôi phục hoặc đối soát bất cứ lúc nào.

---

## Phần D: Rollback xóa sạch (CHỈ dùng cho môi trường thử nghiệm / chưa có dữ liệu thật)

```sql
DROP FUNCTION IF EXISTS public.melon_reopen_session(UUID, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.melon_close_session(UUID, TEXT, TEXT, DATE, TEXT, TEXT, TEXT, JSONB);
DROP FUNCTION IF EXISTS public.melon_undo_event(UUID, TEXT, BOOLEAN, TEXT);
DROP FUNCTION IF EXISTS public.melon_harvest_melons(UUID, UUID, TEXT, TEXT, DATE, INTEGER, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.melon_record_activity(UUID, UUID, TEXT, TEXT, DATE, TEXT, TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.melon_recompute_profile(UUID, UUID, TEXT);
DROP FUNCTION IF EXISTS public.melon_assert_session_open(UUID, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.melon_assert_teacher_access(UUID);
DROP TABLE IF EXISTS public.melon_teacher_notes;
DROP TABLE IF EXISTS public.melon_point_transactions;
DROP TABLE IF EXISTS public.melon_crops;
DROP TABLE IF EXISTS public.melon_events;
DROP TABLE IF EXISTS public.melon_profiles;
DROP TABLE IF EXISTS public.melon_session_audit_logs;
DROP TABLE IF EXISTS public.melon_sessions;
```
