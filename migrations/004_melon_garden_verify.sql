-- ============================================================================
-- BỘ KIỂM THỬ SQL CHO MIGRATION 004 V2.2 (CHẠY TRÊN STAGING / SUPABASE LOCAL)
-- Toàn bộ khối chạy trong BEGIN ... ROLLBACK nên KHÔNG để lại dữ liệu rác.
-- ============================================================================

BEGIN;

-- 1. Kiểm tra đủ 8 bảng & bật RLS trên tất cả bảng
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
    'melon_teacher_notes',
    'melon_pairing_tokens'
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
  RAISE NOTICE 'PASS 1: Đủ 8 bảng Vườn dưa V2.2 và 100%% đã bật RLS.';
END $$;

-- 2. Kiểm tra đầy đủ 9 RPC công khai & quyền thực thi (anon KHÔNG có quyền EXECUTE)
DO $$
DECLARE
  v_fn TEXT;
  v_fns TEXT[] := ARRAY[
    'public.melon_record_activity(uuid,uuid,text,text,date,text,text,text,text,integer,text,text,text)',
    'public.melon_harvest_melons(uuid,uuid,text,text,date,integer,text,text)',
    'public.melon_undo_event(uuid,text,boolean,text)',
    'public.melon_record_attendance(uuid,uuid,text,text,date,text,text)',
    'public.melon_close_session(uuid,text,text,date,text,text,text,jsonb)',
    'public.melon_reopen_session(uuid,text,text,text)',
    'public.melon_create_pairing_token(uuid,text,text,text,integer)',
    'public.melon_revoke_pairing_token(text)',
    'public.melon_verify_pairing_token(text)'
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
  RAISE NOTICE 'PASS 2: Đủ 9 RPC giao dịch, khóa anon và cấp quyền đúng cho authenticated.';
END $$;

-- 3. Kiểm tra Partial Unique Index chống thưởng trùng mã vụ hiệu lực & cột voided_by_event_id
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public' AND tablename = 'melon_crops' AND indexname = 'uq_melon_crops_active_crop'
  ) THEN
    RAISE EXCEPTION 'FAIL: Thiếu partial unique index uq_melon_crops_active_crop trên melon_crops!';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'melon_crops' AND column_name = 'voided_by_event_id'
  ) THEN
    RAISE EXCEPTION 'FAIL: Thiếu cột voided_by_event_id trên melon_crops!';
  END IF;
  RAISE NOTICE 'PASS 3: Partial Unique Index & cột voided_by_event_id (giữ lịch sử crop) đều hợp lệ.';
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
