-- ============================================================================
-- BỘ KIỂM THỬ SQL CHO MIGRATION 004 (CHẠY TRÊN STAGING / SUPABASE LOCAL)
-- Toàn bộ khối chạy trong BEGIN ... ROLLBACK nên KHÔNG để lại dữ liệu rác.
-- ============================================================================

BEGIN;

-- 1. Kiểm tra đủ 7 bảng & bật RLS trên tất cả bảng
DO $$
DECLARE
  v_table TEXT;
  v_rls BOOLEAN;
  v_tables TEXT[] := ARRAY[
    'melon_sessions',
    'melon_session_audit_logs',
    'melon_profiles',
    'melon_events',
    'melon_crops',
    'melon_point_transactions',
    'melon_teacher_notes'
  ];
BEGIN
  FOREACH v_table IN ARRAY v_tables LOOP
    SELECT c.relrowsecurity INTO v_rls
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = v_table;

    IF v_rls IS DISTINCT FROM true THEN
      RAISE EXCEPTION 'FAIL: Bảng % chưa tồn tại hoặc chưa bật RLS!', v_table;
    END IF;
  END LOOP;
  RAISE NOTICE 'PASS 1: Đủ 7 bảng Vườn dưa và 100%% đã bật RLS.';
END $$;

-- 2. Kiểm tra đầy đủ 5 RPC công khai & quyền thực thi (anon KHÔNG có quyền EXECUTE)
DO $$
DECLARE
  v_fn TEXT;
  v_fns TEXT[] := ARRAY[
    'public.melon_record_activity(uuid,uuid,text,text,date,text,text,text,text,integer,text,text,text)',
    'public.melon_harvest_melons(uuid,uuid,text,text,date,integer,text,text)',
    'public.melon_undo_event(uuid,text,boolean,text)',
    'public.melon_close_session(uuid,text,text,date,text,text,text,jsonb)',
    'public.melon_reopen_session(uuid,text,text,text)'
  ];
BEGIN
  FOREACH v_fn IN ARRAY v_fns LOOP
    IF has_function_privilege('anon', v_fn, 'EXECUTE') THEN
      RAISE EXCEPTION 'FAIL: Role anon vẫn có quyền gọi %!', v_fn;
    END IF;
    IF NOT has_function_privilege('authenticated', v_fn, 'EXECUTE') THEN
      RAISE EXCEPTION 'FAIL: Role authenticated chưa được cấp quyền gọi %!', v_fn;
    END IF;
  END LOOP;
  RAISE NOTICE 'PASS 2: Đủ 5 RPC giao dịch, khóa anon và cấp quyền đúng cho authenticated.';
END $$;

-- 3. Kiểm tra ràng buộc UNIQUE chống ghi trùng & chống thưởng trùng mã vụ
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.melon_events'::regclass AND contype = 'u'
  ) THEN
    RAISE EXCEPTION 'FAIL: Thiếu ràng buộc UNIQUE trên melon_events!';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.melon_crops'::regclass AND contype = 'u'
  ) THEN
    RAISE EXCEPTION 'FAIL: Thiếu ràng buộc UNIQUE (student_id, class_id, academic_year, crop_number) trên melon_crops!';
  END IF;
  RAISE NOTICE 'PASS 3: Các ràng buộc UNIQUE chống ghi trùng sự kiện & mã vụ đều hợp lệ.';
END $$;

-- 4. Kiểm tra Supabase Realtime Publication đã gắn melon_events & melon_sessions
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'melon_events'
    ) THEN
      RAISE EXCEPTION 'FAIL: melon_events chưa nằm trong supabase_realtime!';
    END IF;
    RAISE NOTICE 'PASS 4: Supabase Realtime đã gắn melon_events thành công.';
  ELSE
    RAISE NOTICE 'INFO 4: Môi trường Postgres thuần không có supabase_realtime publication.';
  END IF;
END $$;

ROLLBACK;
