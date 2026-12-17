-- ============================================================================
-- MIGRATION 004 (V2.2): VƯỜN DƯA TRI THỨC MR HAI (KNOWLEDGE MELON GARDEN)
-- Bản sửa lỗi hoàn tác liên tiếp (-10), giữ lịch sử melon_crops bằng voided_by_event_id,
-- kiểm tra học sinh thuộc lớp, khóa buổi học FOR UPDATE, đối chiếu idempotency replay,
-- bảng melon_pairing_tokens xác thực mã ghép nối phía server và RLS ghi qua RPC.
-- LƯU Ý: KHÔNG tự chạy lên Production khi Giáo viên chưa duyệt.
--        KHÔNG thay đổi học phí, điểm kiểm tra hay dữ liệu point_history cũ.
-- ============================================================================

-- 1. Bảng buổi học theo ngày (tách nhiều buổi cùng ngày + chốt buổi an toàn)
CREATE TABLE IF NOT EXISTS public.melon_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  academic_year TEXT NOT NULL DEFAULT '2026-2027',
  session_code TEXT NOT NULL,
  session_date DATE NOT NULL,
  session_slot TEXT NOT NULL DEFAULT 'S1',
  label TEXT NOT NULL DEFAULT 'Buổi chính',
  is_closed BOOLEAN NOT NULL DEFAULT false,
  closed_at TIMESTAMPTZ,
  closed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  teacher_note TEXT,
  reopened_at TIMESTAMPTZ,
  reopened_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reopen_reason TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (class_id, academic_year, session_code)
);

ALTER TABLE public.melon_sessions ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ;
ALTER TABLE public.melon_sessions ADD COLUMN IF NOT EXISTS closed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.melon_sessions ADD COLUMN IF NOT EXISTS teacher_note TEXT;
ALTER TABLE public.melon_sessions ADD COLUMN IF NOT EXISTS reopened_at TIMESTAMPTZ;
ALTER TABLE public.melon_sessions ADD COLUMN IF NOT EXISTS reopened_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.melon_sessions ADD COLUMN IF NOT EXISTS reopen_reason TEXT;

-- 2. Nhật ký thao tác buổi học (bắt đầu / chốt buổi / mở lại có lý do)
CREATE TABLE IF NOT EXISTS public.melon_session_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.melon_sessions(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  academic_year TEXT NOT NULL DEFAULT '2026-2027',
  session_code TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('start', 'close', 'reopen')),
  reason TEXT,
  summary_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Bảng hồ sơ cây dưa theo ghi danh + năm học (khóa hàng SELECT ... FOR UPDATE)
CREATE TABLE IF NOT EXISTS public.melon_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  academic_year TEXT NOT NULL DEFAULT '2026-2027',
  total_drops INTEGER NOT NULL DEFAULT 0 CHECK (total_drops >= 0),
  harvested_melons INTEGER NOT NULL DEFAULT 0 CHECK (harvested_melons >= 0),
  pending_melons INTEGER NOT NULL DEFAULT 0 CHECK (pending_melons >= 0),
  competition_points INTEGER NOT NULL DEFAULT 0 CHECK (competition_points >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (student_id, class_id, academic_year)
);

-- 4. Bảng sổ sự kiện bất biến (chống ghi lặp bằng UNIQUE source_event_id & reversed_event_id)
CREATE TABLE IF NOT EXISTS public.melon_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  academic_year TEXT NOT NULL DEFAULT '2026-2027',
  session_id UUID REFERENCES public.melon_sessions(id) ON DELETE SET NULL,
  session_code TEXT NOT NULL,
  session_date DATE NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('water', 'harvest', 'undo', 'attendance')),
  activity_code TEXT NOT NULL DEFAULT 'custom',
  label TEXT NOT NULL DEFAULT '',
  drops_delta INTEGER NOT NULL DEFAULT 0,
  harvest_delta INTEGER NOT NULL DEFAULT 0,
  points_delta INTEGER NOT NULL DEFAULT 0,
  attendance_status TEXT CHECK (attendance_status IS NULL OR attendance_status IN ('present', 'absent', 'unmarked')),
  source TEXT NOT NULL DEFAULT 'manual' CHECK (
    source IN ('manual', 'batch', 'group', 'game_verified', 'assignment_verified', 'attendance_sync', 'undo')
  ),
  source_event_id TEXT NOT NULL UNIQUE,
  reversed_event_id UUID UNIQUE REFERENCES public.melon_events(id) ON DELETE RESTRICT,
  reason TEXT,
  recorded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Bảng vụ quả đã thu hoạch (KHÔNG xóa lịch sử khi hoàn tác — đánh dấu voided_by_event_id)
CREATE TABLE IF NOT EXISTS public.melon_crops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  academic_year TEXT NOT NULL DEFAULT '2026-2027',
  crop_number INTEGER NOT NULL CHECK (crop_number >= 1),
  harvest_event_id UUID NOT NULL REFERENCES public.melon_events(id) ON DELETE RESTRICT,
  points_awarded INTEGER NOT NULL DEFAULT 10 CHECK (points_awarded = 10),
  harvested_by UUID REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  harvested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  voided_by_event_id UUID REFERENCES public.melon_events(id) ON DELETE RESTRICT,
  voided_at TIMESTAMPTZ,
  void_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.melon_crops ADD COLUMN IF NOT EXISTS voided_by_event_id UUID REFERENCES public.melon_events(id) ON DELETE RESTRICT;
ALTER TABLE public.melon_crops ADD COLUMN IF NOT EXISTS voided_at TIMESTAMPTZ;
ALTER TABLE public.melon_crops ADD COLUMN IF NOT EXISTS void_reason TEXT;

-- Chuyển ràng buộc UNIQUE toàn bảng sang Partial Unique Index cho các quả đang còn hiệu lực
ALTER TABLE public.melon_crops DROP CONSTRAINT IF EXISTS melon_crops_student_id_class_id_academic_year_crop_number_key;
CREATE UNIQUE INDEX IF NOT EXISTS uq_melon_crops_active_crop
  ON public.melon_crops (student_id, class_id, academic_year, crop_number)
  WHERE voided_by_event_id IS NULL;

-- 6. Bảng sổ giao dịch điểm thi đua riêng của Vườn dưa
CREATE TABLE IF NOT EXISTS public.melon_point_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  academic_year TEXT NOT NULL DEFAULT '2026-2027',
  melon_event_id UUID NOT NULL REFERENCES public.melon_events(id) ON DELETE CASCADE,
  points_delta INTEGER NOT NULL,
  source_tag TEXT NOT NULL DEFAULT 'melon_garden_harvest',
  reason TEXT NOT NULL,
  recorded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.melon_point_transactions
  ADD COLUMN IF NOT EXISTS source_tag TEXT NOT NULL DEFAULT 'melon_garden_harvest';

-- 7. Bảng nhận xét riêng của giáo viên theo học sinh & năm học (CHỈ giáo viên được phân công đọc/ghi)
CREATE TABLE IF NOT EXISTS public.melon_teacher_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  academic_year TEXT NOT NULL DEFAULT '2026-2027',
  note TEXT NOT NULL,
  recorded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. Bảng mã ghép nối thiết bị điều khiển điện thoại phía server (có hạn & thu hồi được, KHÔNG thay thế đăng nhập)
CREATE TABLE IF NOT EXISTS public.melon_pairing_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  academic_year TEXT NOT NULL DEFAULT '2026-2027',
  session_code TEXT NOT NULL,
  pair_code TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Chỉ mục truy vấn nhanh
CREATE INDEX IF NOT EXISTS idx_melon_sessions_class_date
  ON public.melon_sessions (class_id, academic_year, session_date);
CREATE INDEX IF NOT EXISTS idx_melon_session_audit_class
  ON public.melon_session_audit_logs (class_id, academic_year, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_melon_events_class_session
  ON public.melon_events (class_id, academic_year, session_code, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_melon_events_student_year
  ON public.melon_events (student_id, academic_year, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_melon_crops_student_year
  ON public.melon_crops (student_id, academic_year, crop_number);
CREATE INDEX IF NOT EXISTS idx_melon_crops_harvest_active
  ON public.melon_crops (harvest_event_id) WHERE voided_by_event_id IS NULL;
CREATE INDEX IF NOT EXISTS idx_melon_points_student_year
  ON public.melon_point_transactions (student_id, academic_year, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_melon_notes_student_year
  ON public.melon_teacher_notes (student_id, academic_year, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_melon_pairing_code_active
  ON public.melon_pairing_tokens (pair_code) WHERE revoked_at IS NULL;

-- ============================================================================
-- HÀM KIỂM TRA QUYỀN GIÁO VIÊN & XÁC MINH HỌC SINH THUỘC ĐÚNG LỚP
-- ============================================================================
CREATE OR REPLACE FUNCTION public.melon_assert_teacher_access(p_class_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_allowed BOOLEAN := false;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Bạn cần đăng nhập tài khoản giáo viên để thực hiện thao tác này.'
      USING ERRCODE = '42501';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.classes c
    WHERE c.id = p_class_id
      AND (
        c.teacher_id = v_uid
        OR EXISTS (
          SELECT 1 FROM public.profiles p
          WHERE p.id = v_uid AND p.role = 'admin'
        )
      )
  ) INTO v_allowed;

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'Chỉ giáo viên được phân công lớp này mới có quyền ghi nhận Vườn dưa.'
      USING ERRCODE = '42501';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.melon_assert_student_in_class(
  p_student_id UUID,
  p_class_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.students s
    WHERE s.id = p_student_id AND s.class_id = p_class_id
  ) THEN
    RAISE EXCEPTION 'Học sinh không thuộc lớp học đang thao tác.'
      USING ERRCODE = '23503';
  END IF;
END;
$$;

-- ============================================================================
-- HÀM KHÓA HÀNG BUỔI HỌC (FOR UPDATE) & KIỂM TRA CHƯA CHỐT SỔ
-- ============================================================================
CREATE OR REPLACE FUNCTION public.melon_lock_and_assert_session_open(
  p_class_id UUID,
  p_academic_year TEXT,
  p_session_code TEXT,
  p_session_date DATE DEFAULT NULL,
  p_session_slot TEXT DEFAULT NULL,
  p_session_label TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session public.melon_sessions;
  v_slot TEXT := COALESCE(NULLIF(btrim(p_session_slot), ''), NULLIF(split_part(p_session_code, '__', 2), ''), 'S1');
BEGIN
  IF p_session_date IS NOT NULL THEN
    INSERT INTO public.melon_sessions (
      class_id, academic_year, session_code, session_date, session_slot, label, created_by
    )
    VALUES (
      p_class_id, p_academic_year, p_session_code, p_session_date,
      v_slot, COALESCE(NULLIF(btrim(p_session_label), ''), 'Buổi ' || v_slot), auth.uid()
    )
    ON CONFLICT (class_id, academic_year, session_code) DO NOTHING;
  END IF;

  SELECT * INTO v_session
  FROM public.melon_sessions
  WHERE class_id = p_class_id
    AND academic_year = p_academic_year
    AND session_code = p_session_code
  FOR UPDATE;

  IF FOUND AND v_session.is_closed THEN
    RAISE EXCEPTION 'Buổi học (%) đã chốt sổ. Vui lòng mở lại buổi có lý do trước khi chỉnh sửa.', p_session_code
      USING ERRCODE = 'P0001';
  END IF;

  RETURN v_session.id;
END;
$$;

-- ============================================================================
-- HÀM TÍNH LẠI HỒ SƠ CHÍNH XÁC TỪ SỔ GIAO DỊCH (KHÔNG DÙNG GREATEST(0) CHE LỆCH)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.melon_recompute_profile(
  p_student_id UUID,
  p_class_id UUID,
  p_academic_year TEXT
)
RETURNS public.melon_profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total_drops INTEGER := 0;
  v_harvested_events INTEGER := 0;
  v_active_crops INTEGER := 0;
  v_pending INTEGER := 0;
  v_points INTEGER := 0;
  v_profile public.melon_profiles;
BEGIN
  SELECT
    COALESCE(SUM(drops_delta), 0),
    COALESCE(SUM(harvest_delta), 0),
    COALESCE(SUM(points_delta), 0)
  INTO v_total_drops, v_harvested_events, v_points
  FROM public.melon_events
  WHERE student_id = p_student_id
    AND class_id = p_class_id
    AND academic_year = p_academic_year;

  SELECT COUNT(*)::INTEGER INTO v_active_crops
  FROM public.melon_crops
  WHERE student_id = p_student_id
    AND class_id = p_class_id
    AND academic_year = p_academic_year
    AND voided_by_event_id IS NULL;

  IF v_active_crops <> v_harvested_events THEN
    RAISE EXCEPTION 'Phát hiện chênh lệch sổ cái: số quả hiệu lực (%) khác tổng harvest_delta (%).',
      v_active_crops, v_harvested_events;
  END IF;

  IF v_points <> (v_active_crops * 10) THEN
    RAISE EXCEPTION 'Phát hiện chênh lệch điểm thi đua: tổng điểm (%) khác số quả hiệu lực × 10 (%).',
      v_points, v_active_crops * 10;
  END IF;

  IF v_total_drops < 0 OR v_points < 0 THEN
    RAISE EXCEPTION 'Tổng giọt (%) hoặc tổng điểm (%) không hợp lệ (âm).', v_total_drops, v_points;
  END IF;

  v_pending := (v_total_drops / 20) - v_active_crops;
  IF v_pending < 0 THEN
    RAISE EXCEPTION 'Số quả đang chờ âm (%): tổng giọt (%) không đủ cho % quả hiệu lực.',
      v_pending, v_total_drops, v_active_crops;
  END IF;

  INSERT INTO public.melon_profiles (
    student_id, class_id, academic_year,
    total_drops, harvested_melons, pending_melons, competition_points, updated_at
  )
  VALUES (
    p_student_id, p_class_id, p_academic_year,
    v_total_drops, v_active_crops, v_pending, v_points, now()
  )
  ON CONFLICT (student_id, class_id, academic_year)
  DO UPDATE SET
    total_drops = EXCLUDED.total_drops,
    harvested_melons = EXCLUDED.harvested_melons,
    pending_melons = EXCLUDED.pending_melons,
    competition_points = EXCLUDED.competition_points,
    updated_at = now()
  RETURNING * INTO v_profile;

  RETURN v_profile;
END;
$$;

-- ============================================================================
-- RPC 1: GHI HOẠT ĐỘNG TƯỚI NƯỚC
-- ============================================================================
CREATE OR REPLACE FUNCTION public.melon_record_activity(
  p_class_id UUID,
  p_student_id UUID,
  p_academic_year TEXT,
  p_session_code TEXT,
  p_session_date DATE,
  p_session_slot TEXT,
  p_session_label TEXT,
  p_activity_code TEXT,
  p_label TEXT,
  p_drops_delta INTEGER,
  p_source TEXT,
  p_source_event_id TEXT,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing public.melon_events;
  v_session_id UUID;
  v_latest_attendance TEXT;
  v_vn_today DATE := (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
  v_event public.melon_events;
  v_profile public.melon_profiles;
BEGIN
  PERFORM public.melon_assert_teacher_access(p_class_id);
  PERFORM public.melon_assert_student_in_class(p_student_id, p_class_id);

  IF p_drops_delta IS NULL OR p_drops_delta <= 0 THEN
    RAISE EXCEPTION 'Số giọt nước cộng phải lớn hơn 0.';
  END IF;

  IF COALESCE(p_source, 'manual') NOT IN ('manual', 'batch', 'group', 'game_verified', 'assignment_verified') THEN
    RAISE EXCEPTION 'Nguồn ghi nhận (%) không hợp lệ cho hoạt động tưới cây.', p_source;
  END IF;

  -- Đối chiếu đầy đủ lớp, học sinh, năm học, buổi và số giọt khi gặp source_event_id cũ
  SELECT * INTO v_existing
  FROM public.melon_events
  WHERE source_event_id = p_source_event_id;

  IF FOUND THEN
    IF v_existing.class_id <> p_class_id
       OR v_existing.student_id <> p_student_id
       OR v_existing.academic_year <> p_academic_year
       OR v_existing.session_code <> p_session_code
       OR v_existing.event_type <> 'water'
       OR v_existing.drops_delta <> p_drops_delta THEN
      RAISE EXCEPTION 'Mã chống trùng (%) đã được dùng cho giao dịch khác, từ chối phát lại.', p_source_event_id
        USING ERRCODE = '23505';
    END IF;

    SELECT * INTO v_profile
    FROM public.melon_profiles
    WHERE student_id = p_student_id AND class_id = p_class_id AND academic_year = p_academic_year;
    RETURN jsonb_build_object(
      'idempotent_replay', true,
      'event', to_jsonb(v_existing),
      'profile', to_jsonb(v_profile)
    );
  END IF;

  -- Khóa buổi học & kiểm tra chưa bị chốt
  v_session_id := public.melon_lock_and_assert_session_open(
    p_class_id, p_academic_year, p_session_code, p_session_date, p_session_slot, p_session_label
  );

  IF p_session_date < v_vn_today AND COALESCE(btrim(p_reason), '') = '' THEN
    RAISE EXCEPTION 'Ghi bổ sung cho ngày cũ (%) bắt buộc phải nhập lý do.', p_session_date;
  END IF;

  -- Khóa hồ sơ học sinh trong giao dịch
  INSERT INTO public.melon_profiles (student_id, class_id, academic_year)
  VALUES (p_student_id, p_class_id, p_academic_year)
  ON CONFLICT (student_id, class_id, academic_year) DO NOTHING;

  PERFORM 1 FROM public.melon_profiles
  WHERE student_id = p_student_id AND class_id = p_class_id AND academic_year = p_academic_year
  FOR UPDATE;

  -- Kiểm tra điểm danh đúng buổi (bỏ qua sự kiện điểm danh đã bị hoàn tác)
  SELECT e.attendance_status INTO v_latest_attendance
  FROM public.melon_events e
  WHERE e.class_id = p_class_id
    AND e.student_id = p_student_id
    AND e.academic_year = p_academic_year
    AND e.session_code = p_session_code
    AND e.event_type = 'attendance'
    AND NOT EXISTS (
      SELECT 1 FROM public.melon_events u WHERE u.reversed_event_id = e.id
    )
  ORDER BY e.created_at DESC
  LIMIT 1;

  IF v_latest_attendance = 'absent' THEN
    RAISE EXCEPTION 'Học sinh đang được đánh dấu Vắng ở buổi này, không thể tưới cây.';
  END IF;

  INSERT INTO public.melon_events (
    class_id, student_id, academic_year, session_id, session_code, session_date,
    event_type, activity_code, label, drops_delta, harvest_delta, points_delta,
    source, source_event_id, reason, recorded_by
  )
  VALUES (
    p_class_id, p_student_id, p_academic_year, v_session_id, p_session_code, p_session_date,
    'water', COALESCE(p_activity_code, 'custom'), COALESCE(p_label, 'Tưới cây'),
    p_drops_delta, 0, 0,
    COALESCE(p_source, 'manual'), p_source_event_id, p_reason, auth.uid()
  )
  RETURNING * INTO v_event;

  v_profile := public.melon_recompute_profile(p_student_id, p_class_id, p_academic_year);

  RETURN jsonb_build_object(
    'idempotent_replay', false,
    'event', to_jsonb(v_event),
    'profile', to_jsonb(v_profile)
  );
END;
$$;

-- ============================================================================
-- RPC 2: THU HOẠCH DƯA TRONG 1 GIAO DỊCH (KHÓA HỒ SƠ + KHÓA BUỔI + UNIQUE MÃ VỤ)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.melon_harvest_melons(
  p_class_id UUID,
  p_student_id UUID,
  p_academic_year TEXT,
  p_session_code TEXT,
  p_session_date DATE,
  p_quantity INTEGER,
  p_source_event_id TEXT,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing public.melon_events;
  v_profile public.melon_profiles;
  v_session_id UUID;
  v_latest_attendance TEXT;
  v_pending INTEGER;
  v_harvest_qty INTEGER;
  v_start_crop INTEGER;
  v_crop_idx INTEGER;
  v_points INTEGER;
  v_event public.melon_events;
BEGIN
  PERFORM public.melon_assert_teacher_access(p_class_id);
  PERFORM public.melon_assert_student_in_class(p_student_id, p_class_id);

  -- Đối chiếu đầy đủ ngữ cảnh khi replay source_event_id
  SELECT * INTO v_existing
  FROM public.melon_events
  WHERE source_event_id = p_source_event_id;

  IF FOUND THEN
    IF v_existing.class_id <> p_class_id
       OR v_existing.student_id <> p_student_id
       OR v_existing.academic_year <> p_academic_year
       OR v_existing.session_code <> p_session_code
       OR v_existing.event_type <> 'harvest' THEN
      RAISE EXCEPTION 'Mã chống trùng thu hoạch (%) đã được dùng cho giao dịch khác.', p_source_event_id
        USING ERRCODE = '23505';
    END IF;

    SELECT * INTO v_profile
    FROM public.melon_profiles
    WHERE student_id = p_student_id AND class_id = p_class_id AND academic_year = p_academic_year;
    RETURN jsonb_build_object(
      'idempotent_replay', true,
      'harvested_qty', v_existing.harvest_delta,
      'points_awarded', v_existing.points_delta,
      'event', to_jsonb(v_existing),
      'profile', to_jsonb(v_profile)
    );
  END IF;

  -- Khóa buổi học (tự tách slot từ session_code, KHÔNG cố định 'S1') & kiểm tra chưa chốt
  v_session_id := public.melon_lock_and_assert_session_open(
    p_class_id, p_academic_year, p_session_code, p_session_date, NULL, NULL
  );

  INSERT INTO public.melon_profiles (student_id, class_id, academic_year)
  VALUES (p_student_id, p_class_id, p_academic_year)
  ON CONFLICT (student_id, class_id, academic_year) DO NOTHING;

  SELECT * INTO v_profile
  FROM public.melon_profiles
  WHERE student_id = p_student_id AND class_id = p_class_id AND academic_year = p_academic_year
  FOR UPDATE;

  SELECT e.attendance_status INTO v_latest_attendance
  FROM public.melon_events e
  WHERE e.class_id = p_class_id
    AND e.student_id = p_student_id
    AND e.academic_year = p_academic_year
    AND e.session_code = p_session_code
    AND e.event_type = 'attendance'
    AND NOT EXISTS (
      SELECT 1 FROM public.melon_events u WHERE u.reversed_event_id = e.id
    )
  ORDER BY e.created_at DESC
  LIMIT 1;

  IF v_latest_attendance = 'absent' THEN
    RAISE EXCEPTION 'Học sinh đang Vắng ở buổi này, không thể thu hoạch.';
  END IF;

  v_profile := public.melon_recompute_profile(p_student_id, p_class_id, p_academic_year);
  v_pending := v_profile.pending_melons;

  IF v_pending <= 0 THEN
    RAISE EXCEPTION 'Học sinh hiện không còn quả dưa chín chờ thu hoạch.';
  END IF;

  v_harvest_qty := CASE
    WHEN p_quantity IS NULL OR p_quantity <= 0 THEN v_pending
    ELSE LEAST(p_quantity, v_pending)
  END;

  v_points := v_harvest_qty * 10;

  -- Tính mã vụ kế tiếp từ số vụ lớn nhất hiện còn hiệu lực
  SELECT COALESCE(MAX(crop_number), 0)::INTEGER INTO v_start_crop
  FROM public.melon_crops
  WHERE student_id = p_student_id
    AND class_id = p_class_id
    AND academic_year = p_academic_year
    AND voided_by_event_id IS NULL;

  INSERT INTO public.melon_events (
    class_id, student_id, academic_year, session_id, session_code, session_date,
    event_type, activity_code, label, drops_delta, harvest_delta, points_delta,
    source, source_event_id, reason, recorded_by
  )
  VALUES (
    p_class_id, p_student_id, p_academic_year, v_session_id, p_session_code, p_session_date,
    'harvest', 'harvest',
    format('Thu hoạch %s quả dưa (+%s điểm thi đua)', v_harvest_qty, v_points),
    0, v_harvest_qty, v_points,
    'manual', p_source_event_id, p_reason, auth.uid()
  )
  RETURNING * INTO v_event;

  FOR v_crop_idx IN 1..v_harvest_qty LOOP
    INSERT INTO public.melon_crops (
      student_id, class_id, academic_year, crop_number,
      harvest_event_id, points_awarded, harvested_by
    )
    VALUES (
      p_student_id, p_class_id, p_academic_year, v_start_crop + v_crop_idx,
      v_event.id, 10, auth.uid()
    );
  END LOOP;

  INSERT INTO public.melon_point_transactions (
    class_id, student_id, academic_year, melon_event_id, points_delta, source_tag, reason, recorded_by
  )
  VALUES (
    p_class_id, p_student_id, p_academic_year, v_event.id, v_points, 'melon_garden_harvest',
    format('Vườn dưa tri thức: Thu hoạch %s quả (vụ #%s..#%s)', v_harvest_qty, v_start_crop + 1, v_start_crop + v_harvest_qty),
    auth.uid()
  );

  INSERT INTO public.point_history (student_id, class_id, points_changed, reason, action_type)
  VALUES (
    p_student_id, p_class_id, v_points,
    format('[MELON_GARDEN|event=%s|crops=#%s-#%s|by=%s] Thu hoạch %s quả dưa (+%s điểm thi đua)',
      v_event.id, v_start_crop + 1, v_start_crop + v_harvest_qty, auth.uid(), v_harvest_qty, v_points),
    'add'
  );

  v_profile := public.melon_recompute_profile(p_student_id, p_class_id, p_academic_year);

  RETURN jsonb_build_object(
    'idempotent_replay', false,
    'harvested_qty', v_harvest_qty,
    'points_awarded', v_points,
    'event', to_jsonb(v_event),
    'profile', to_jsonb(v_profile)
  );
END;
$$;

-- ============================================================================
-- RPC 3: HOÀN TÁC BẰNG GIAO DỊCH ĐẢO (SỬA TẬN GỐC LỖI -10, GIỮ LỊCH SỬ CROP)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.melon_undo_event(
  p_event_id UUID,
  p_source_event_id TEXT,
  p_confirm_point_impact BOOLEAN DEFAULT false,
  p_reason TEXT DEFAULT 'Hoàn tác thao tác'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing_undo public.melon_events;
  v_target public.melon_events;
  v_profile public.melon_profiles;
  v_new_total_drops INTEGER;
  v_max_supported_harvest INTEGER;
  v_crops_to_void INTEGER := 0;
  v_points_to_deduct INTEGER := 0;
  v_crop_ids_to_void UUID[];
  v_undo_event public.melon_events;
BEGIN
  -- Idempotency replay cho chính yêu cầu hoàn tác
  SELECT * INTO v_existing_undo
  FROM public.melon_events
  WHERE source_event_id = p_source_event_id;

  IF FOUND THEN
    IF v_existing_undo.event_type <> 'undo' OR v_existing_undo.reversed_event_id <> p_event_id THEN
      RAISE EXCEPTION 'Mã chống trùng hoàn tác (%) đã dùng cho giao dịch khác.', p_source_event_id
        USING ERRCODE = '23505';
    END IF;
    SELECT * INTO v_profile
    FROM public.melon_profiles
    WHERE student_id = v_existing_undo.student_id
      AND class_id = v_existing_undo.class_id
      AND academic_year = v_existing_undo.academic_year;
    RETURN jsonb_build_object(
      'idempotent_replay', true,
      'requires_confirmation', false,
      'crops_voided', ABS(v_existing_undo.harvest_delta),
      'points_deducted', ABS(v_existing_undo.points_delta),
      'event', to_jsonb(v_existing_undo),
      'profile', to_jsonb(v_profile)
    );
  END IF;

  SELECT * INTO v_target FROM public.melon_events WHERE id = p_event_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Không tìm thấy sự kiện cần hoàn tác.';
  END IF;

  PERFORM public.melon_assert_teacher_access(v_target.class_id);
  PERFORM public.melon_lock_and_assert_session_open(
    v_target.class_id, v_target.academic_year, v_target.session_code, NULL, NULL, NULL
  );

  IF v_target.event_type = 'undo' THEN
    RAISE EXCEPTION 'Không thể hoàn tác một giao dịch đảo.';
  END IF;

  -- Khóa hồ sơ học sinh trước khi đọc lại trạng thái hiệu lực
  SELECT * INTO v_profile
  FROM public.melon_profiles
  WHERE student_id = v_target.student_id
    AND class_id = v_target.class_id
    AND academic_year = v_target.academic_year
  FOR UPDATE;

  -- Kiểm tra lại dưới khóa giao dịch xem sự kiện này đã được đảo trực tiếp chưa
  IF EXISTS (SELECT 1 FROM public.melon_events WHERE reversed_event_id = p_event_id) THEN
    RAISE EXCEPTION 'Sự kiện này đã được hoàn tác trước đó.';
  END IF;

  v_profile := public.melon_recompute_profile(v_target.student_id, v_target.class_id, v_target.academic_year);

  IF v_target.event_type = 'harvest' THEN
    -- CHỈ lấy những quả thu hoạch thuộc ĐÚNG harvest_event_id này mà VẪN CÒN HIỆU LỰC (chưa bị đảo trước đó)
    SELECT ARRAY_AGG(id ORDER BY crop_number DESC) INTO v_crop_ids_to_void
    FROM (
      SELECT id, crop_number
      FROM public.melon_crops
      WHERE harvest_event_id = v_target.id
        AND voided_by_event_id IS NULL
      ORDER BY crop_number DESC
      FOR UPDATE
    ) active_h;

    v_crops_to_void := COALESCE(array_length(v_crop_ids_to_void, 1), 0);
    IF v_crops_to_void = 0 THEN
      RAISE EXCEPTION 'Lượt thu hoạch này không còn quả nào đang hiệu lực để hoàn tác (đã được thu hồi trước đó).';
    END IF;
    v_points_to_deduct := v_crops_to_void * 10;

  ELSIF v_target.event_type = 'water' THEN
    v_new_total_drops := v_profile.total_drops - v_target.drops_delta;
    IF v_new_total_drops < 0 THEN
      RAISE EXCEPTION 'Không thể hoàn tác vì tổng giọt sẽ âm.';
    END IF;
    v_max_supported_harvest := v_new_total_drops / 20;
    IF v_profile.harvested_melons > v_max_supported_harvest THEN
      v_crops_to_void := v_profile.harvested_melons - v_max_supported_harvest;
      v_points_to_deduct := v_crops_to_void * 10;

      -- Chọn chính xác các quả còn hiệu lực cần thu hồi (giữ nguyên harvest_event_id để lần đảo sau biết đã bị thu hồi)
      SELECT ARRAY_AGG(id ORDER BY crop_number DESC) INTO v_crop_ids_to_void
      FROM (
        SELECT id, crop_number
        FROM public.melon_crops
        WHERE student_id = v_target.student_id
          AND class_id = v_target.class_id
          AND academic_year = v_target.academic_year
          AND voided_by_event_id IS NULL
        ORDER BY crop_number DESC
        LIMIT v_crops_to_void
        FOR UPDATE
      ) active_w;

      IF COALESCE(array_length(v_crop_ids_to_void, 1), 0) <> v_crops_to_void THEN
        RAISE EXCEPTION 'Không đủ quả đang hiệu lực để thu hồi an toàn.';
      END IF;
    END IF;
  END IF;

  -- Yêu cầu xác nhận rõ ràng bằng IS NOT TRUE (an toàn cả khi p_confirm_point_impact IS NULL)
  IF v_points_to_deduct > 0 AND (p_confirm_point_impact IS NOT TRUE) THEN
    RETURN jsonb_build_object(
      'requires_confirmation', true,
      'crops_to_void', v_crops_to_void,
      'points_to_deduct', v_points_to_deduct,
      'target_event', to_jsonb(v_target)
    );
  END IF;

  INSERT INTO public.melon_events (
    class_id, student_id, academic_year, session_id, session_code, session_date,
    event_type, activity_code, label, drops_delta, harvest_delta, points_delta,
    source, source_event_id, reversed_event_id, reason, recorded_by
  )
  VALUES (
    v_target.class_id, v_target.student_id, v_target.academic_year,
    v_target.session_id, v_target.session_code, v_target.session_date,
    'undo', 'undo',
    format('Hoàn tác: %s', v_target.label),
    -v_target.drops_delta,
    -v_crops_to_void,
    -v_points_to_deduct,
    'undo', p_source_event_id, v_target.id, COALESCE(p_reason, 'Hoàn tác thao tác'), auth.uid()
  )
  RETURNING * INTO v_undo_event;

  -- Đánh dấu voided_by_event_id theo từng quả (KHÔNG DELETE, giữ trọn lịch sử đối soát)
  IF v_crops_to_void > 0 THEN
    UPDATE public.melon_crops
    SET
      voided_by_event_id = v_undo_event.id,
      voided_at = now(),
      void_reason = COALESCE(p_reason, 'Hoàn tác thao tác'),
      updated_at = now()
    WHERE id = ANY(v_crop_ids_to_void)
      AND voided_by_event_id IS NULL;

    INSERT INTO public.melon_point_transactions (
      class_id, student_id, academic_year, melon_event_id, points_delta, source_tag, reason, recorded_by
    )
    VALUES (
      v_target.class_id, v_target.student_id, v_target.academic_year,
      v_undo_event.id, -v_points_to_deduct, 'melon_garden_undo',
      format('Hoàn tác Vườn dưa (-%s điểm, thu hồi %s quả) | Lý do: %s', v_points_to_deduct, v_crops_to_void, COALESCE(p_reason, '')),
      auth.uid()
    );

    INSERT INTO public.point_history (student_id, class_id, points_changed, reason, action_type)
    VALUES (
      v_target.student_id, v_target.class_id, v_points_to_deduct,
      format('[MELON_GARDEN_UNDO|orig=%s|undo=%s|by=%s] Hoàn tác Vườn dưa (-%s điểm) | Lý do: %s',
        v_target.id, v_undo_event.id, auth.uid(), v_points_to_deduct, COALESCE(p_reason, 'Hoàn tác thao tác')),
      'deduct'
    );
  END IF;

  v_profile := public.melon_recompute_profile(v_target.student_id, v_target.class_id, v_target.academic_year);

  RETURN jsonb_build_object(
    'idempotent_replay', false,
    'requires_confirmation', false,
    'crops_voided', v_crops_to_void,
    'points_deducted', v_points_to_deduct,
    'event', to_jsonb(v_undo_event),
    'profile', to_jsonb(v_profile)
  );
END;
$$;

-- ============================================================================
-- RPC 4: GHI ĐIỂM DANH BUỔI HỌC (QUA RPC ĐỂ KHÓA BUỔI ĐÃ CHỐT & KIỂM QUYỀN)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.melon_record_attendance(
  p_class_id UUID,
  p_student_id UUID,
  p_academic_year TEXT,
  p_session_code TEXT,
  p_session_date DATE,
  p_attendance_status TEXT,
  p_source_event_id TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session_id UUID;
  v_has_activity BOOLEAN := false;
  v_event public.melon_events;
BEGIN
  PERFORM public.melon_assert_teacher_access(p_class_id);
  PERFORM public.melon_assert_student_in_class(p_student_id, p_class_id);

  IF p_attendance_status NOT IN ('present', 'absent', 'unmarked') THEN
    RAISE EXCEPTION 'Trạng thái điểm danh (%) không hợp lệ.', p_attendance_status;
  END IF;

  v_session_id := public.melon_lock_and_assert_session_open(
    p_class_id, p_academic_year, p_session_code, p_session_date, NULL, NULL
  );

  IF p_attendance_status = 'absent' THEN
    SELECT (COALESCE(SUM(drops_delta), 0) > 0 OR COALESCE(SUM(harvest_delta), 0) > 0)
    INTO v_has_activity
    FROM public.melon_events
    WHERE class_id = p_class_id
      AND student_id = p_student_id
      AND academic_year = p_academic_year
      AND session_code = p_session_code;

    IF v_has_activity THEN
      RAISE EXCEPTION 'Buổi này đã ghi hoạt động cho học sinh. Hãy hoàn tác trước khi đánh dấu Vắng.';
    END IF;
  END IF;

  INSERT INTO public.melon_events (
    class_id, student_id, academic_year, session_id, session_code, session_date,
    event_type, activity_code, label, drops_delta, harvest_delta, points_delta,
    attendance_status, source, source_event_id, recorded_by
  )
  VALUES (
    p_class_id, p_student_id, p_academic_year, v_session_id, p_session_code, p_session_date,
    'attendance', 'attendance',
    CASE p_attendance_status WHEN 'present' THEN 'Điểm danh: Có mặt' WHEN 'absent' THEN 'Điểm danh: Vắng mặt' ELSE 'Đặt lại: Chưa điểm danh' END,
    0, 0, 0, p_attendance_status, 'attendance_sync', p_source_event_id, auth.uid()
  )
  RETURNING * INTO v_event;

  RETURN jsonb_build_object('ok', true, 'event', to_jsonb(v_event));
END;
$$;

-- ============================================================================
-- RPC 5 & 6: CHỐT BUỔI HỌC & MỞ LẠI BUỔI HỌC (KHÓA HÀNG FOR UPDATE)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.melon_close_session(
  p_class_id UUID,
  p_academic_year TEXT,
  p_session_code TEXT,
  p_session_date DATE,
  p_session_slot TEXT DEFAULT 'S1',
  p_session_label TEXT DEFAULT 'Buổi chính',
  p_teacher_note TEXT DEFAULT NULL,
  p_summary_snapshot JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session public.melon_sessions;
  v_slot TEXT := COALESCE(NULLIF(btrim(p_session_slot), ''), NULLIF(split_part(p_session_code, '__', 2), ''), 'S1');
BEGIN
  PERFORM public.melon_assert_teacher_access(p_class_id);

  INSERT INTO public.melon_sessions (
    class_id, academic_year, session_code, session_date, session_slot, label, created_by
  )
  VALUES (
    p_class_id, p_academic_year, p_session_code, p_session_date,
    v_slot, COALESCE(NULLIF(btrim(p_session_label), ''), 'Buổi ' || v_slot), auth.uid()
  )
  ON CONFLICT (class_id, academic_year, session_code) DO NOTHING;

  SELECT * INTO v_session
  FROM public.melon_sessions
  WHERE class_id = p_class_id
    AND academic_year = p_academic_year
    AND session_code = p_session_code
  FOR UPDATE;

  UPDATE public.melon_sessions
  SET
    is_closed = true,
    closed_at = now(),
    closed_by = auth.uid(),
    teacher_note = COALESCE(p_teacher_note, teacher_note),
    updated_at = now()
  WHERE id = v_session.id
  RETURNING * INTO v_session;

  INSERT INTO public.melon_session_audit_logs (
    session_id, class_id, academic_year, session_code, action, reason, summary_snapshot, actor_id
  )
  VALUES (
    v_session.id, p_class_id, p_academic_year, p_session_code,
    'close', p_teacher_note, COALESCE(p_summary_snapshot, '{}'::jsonb), auth.uid()
  );

  RETURN jsonb_build_object('ok', true, 'session', to_jsonb(v_session));
END;
$$;

CREATE OR REPLACE FUNCTION public.melon_reopen_session(
  p_class_id UUID,
  p_academic_year TEXT,
  p_session_code TEXT,
  p_reason TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session public.melon_sessions;
BEGIN
  PERFORM public.melon_assert_teacher_access(p_class_id);

  IF COALESCE(btrim(p_reason), '') = '' THEN
    RAISE EXCEPTION 'Mở lại buổi học đã chốt bắt buộc phải nhập lý do.';
  END IF;

  SELECT * INTO v_session
  FROM public.melon_sessions
  WHERE class_id = p_class_id
    AND academic_year = p_academic_year
    AND session_code = p_session_code
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Không tìm thấy buổi học (%) để mở lại.', p_session_code;
  END IF;

  UPDATE public.melon_sessions
  SET
    is_closed = false,
    reopened_at = now(),
    reopened_by = auth.uid(),
    reopen_reason = btrim(p_reason),
    updated_at = now()
  WHERE id = v_session.id
  RETURNING * INTO v_session;

  INSERT INTO public.melon_session_audit_logs (
    session_id, class_id, academic_year, session_code, action, reason, actor_id
  )
  VALUES (
    v_session.id, p_class_id, p_academic_year, p_session_code,
    'reopen', btrim(p_reason), auth.uid()
  );

  RETURN jsonb_build_object('ok', true, 'session', to_jsonb(v_session));
END;
$$;

-- ============================================================================
-- RPC 7, 8, 9: QUẢN LÝ MÃ GHÉP NỐI THIẾT BỊ PHÍA SERVER (HẠN + THU HỒI)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.melon_create_pairing_token(
  p_class_id UUID,
  p_academic_year TEXT,
  p_session_code TEXT,
  p_pair_code TEXT,
  p_ttl_minutes INTEGER DEFAULT 15
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.melon_pairing_tokens;
  v_ttl INTEGER := GREATEST(1, LEAST(COALESCE(p_ttl_minutes, 15), 60));
BEGIN
  PERFORM public.melon_assert_teacher_access(p_class_id);

  INSERT INTO public.melon_pairing_tokens (
    class_id, academic_year, session_code, pair_code, expires_at, created_by
  )
  VALUES (
    p_class_id, p_academic_year, p_session_code, upper(btrim(p_pair_code)),
    now() + make_interval(mins => v_ttl), auth.uid()
  )
  RETURNING * INTO v_row;

  RETURN jsonb_build_object('ok', true, 'token', to_jsonb(v_row));
END;
$$;

CREATE OR REPLACE FUNCTION public.melon_revoke_pairing_token(p_pair_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.melon_pairing_tokens;
BEGIN
  SELECT * INTO v_row FROM public.melon_pairing_tokens WHERE pair_code = upper(btrim(p_pair_code));
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Không tìm thấy mã ghép nối cần thu hồi.';
  END IF;

  PERFORM public.melon_assert_teacher_access(v_row.class_id);

  UPDATE public.melon_pairing_tokens
  SET revoked_at = now(), updated_at = now()
  WHERE id = v_row.id
  RETURNING * INTO v_row;

  RETURN jsonb_build_object('ok', true, 'token', to_jsonb(v_row));
END;
$$;

CREATE OR REPLACE FUNCTION public.melon_verify_pairing_token(p_pair_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.melon_pairing_tokens;
BEGIN
  SELECT * INTO v_row FROM public.melon_pairing_tokens WHERE pair_code = upper(btrim(p_pair_code));
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Mã ghép nối không tồn tại.';
  END IF;

  -- Luôn yêu cầu xác thực tài khoản giáo viên được phân công (mã ghép nối KHÔNG thay thế auth)
  PERFORM public.melon_assert_teacher_access(v_row.class_id);

  IF v_row.revoked_at IS NOT NULL THEN
    RAISE EXCEPTION 'Mã ghép nối đã bị thu hồi.';
  END IF;

  IF v_row.expires_at < now() THEN
    RAISE EXCEPTION 'Mã ghép nối đã hết hạn.';
  END IF;

  RETURN jsonb_build_object('ok', true, 'token', to_jsonb(v_row));
END;
$$;

-- ============================================================================
-- PHÂN QUYỀN THỰC THI RPC (KHÓA PUBLIC/ANON, CHỈ CẤP AUTHENTICATED)
-- ============================================================================
REVOKE ALL ON FUNCTION public.melon_assert_teacher_access(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.melon_assert_student_in_class(UUID, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.melon_lock_and_assert_session_open(UUID, TEXT, TEXT, DATE, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.melon_recompute_profile(UUID, UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.melon_record_activity(UUID, UUID, TEXT, TEXT, DATE, TEXT, TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.melon_harvest_melons(UUID, UUID, TEXT, TEXT, DATE, INTEGER, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.melon_undo_event(UUID, TEXT, BOOLEAN, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.melon_record_attendance(UUID, UUID, TEXT, TEXT, DATE, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.melon_close_session(UUID, TEXT, TEXT, DATE, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.melon_reopen_session(UUID, TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.melon_create_pairing_token(UUID, TEXT, TEXT, TEXT, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.melon_revoke_pairing_token(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.melon_verify_pairing_token(TEXT) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.melon_record_activity(UUID, UUID, TEXT, TEXT, DATE, TEXT, TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.melon_harvest_melons(UUID, UUID, TEXT, TEXT, DATE, INTEGER, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.melon_undo_event(UUID, TEXT, BOOLEAN, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.melon_record_attendance(UUID, UUID, TEXT, TEXT, DATE, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.melon_close_session(UUID, TEXT, TEXT, DATE, TEXT, TEXT, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.melon_reopen_session(UUID, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.melon_create_pairing_token(UUID, TEXT, TEXT, TEXT, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.melon_revoke_pairing_token(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.melon_verify_pairing_token(TEXT) TO authenticated;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS):
-- Các bảng sổ cái/hồ sơ/quả/điểm/audit CHỈ cho đọc qua RLS; mọi ghi nhận đi qua RPC có kiểm định.
-- Bảng melon_teacher_notes là ghi chú riêng của giáo viên (học sinh KHÔNG được đọc).
-- ============================================================================
ALTER TABLE public.melon_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.melon_session_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.melon_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.melon_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.melon_crops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.melon_point_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.melon_teacher_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.melon_pairing_tokens ENABLE ROW LEVEL SECURITY;

-- melon_sessions: giáo viên đọc & tạo buổi; đóng/mở đi qua RPC
DROP POLICY IF EXISTS "Assigned teacher manages melon_sessions" ON public.melon_sessions;
DROP POLICY IF EXISTS "Assigned teacher reads melon_sessions" ON public.melon_sessions;
CREATE POLICY "Assigned teacher reads melon_sessions"
  ON public.melon_sessions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = melon_sessions.class_id
        AND (c.teacher_id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
    )
  );

DROP POLICY IF EXISTS "Students read class melon_sessions" ON public.melon_sessions;
CREATE POLICY "Students read class melon_sessions"
  ON public.melon_sessions FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.students s WHERE s.id = auth.uid() AND s.class_id = melon_sessions.class_id)
  );

-- melon_session_audit_logs: chỉ giáo viên được phân công đọc (ghi qua RPC)
DROP POLICY IF EXISTS "Assigned teacher reads/writes melon_session_audit_logs" ON public.melon_session_audit_logs;
DROP POLICY IF EXISTS "Assigned teacher reads melon_session_audit_logs" ON public.melon_session_audit_logs;
CREATE POLICY "Assigned teacher reads melon_session_audit_logs"
  ON public.melon_session_audit_logs FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = melon_session_audit_logs.class_id
        AND (c.teacher_id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
    )
  );

-- melon_profiles: chỉ đọc (ghi qua RPC)
DROP POLICY IF EXISTS "Assigned teacher manages melon_profiles" ON public.melon_profiles;
DROP POLICY IF EXISTS "Assigned teacher reads melon_profiles" ON public.melon_profiles;
CREATE POLICY "Assigned teacher reads melon_profiles"
  ON public.melon_profiles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = melon_profiles.class_id
        AND (c.teacher_id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
    )
  );

DROP POLICY IF EXISTS "Students read own melon_profiles" ON public.melon_profiles;
CREATE POLICY "Students read own melon_profiles"
  ON public.melon_profiles FOR SELECT
  USING (student_id = auth.uid());

-- melon_events: chỉ đọc (mọi ghi nhận đi qua RPC)
DROP POLICY IF EXISTS "Assigned teacher manages melon_events" ON public.melon_events;
DROP POLICY IF EXISTS "Assigned teacher reads melon_events" ON public.melon_events;
CREATE POLICY "Assigned teacher reads melon_events"
  ON public.melon_events FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = melon_events.class_id
        AND (c.teacher_id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
    )
  );

DROP POLICY IF EXISTS "Students read own melon_events" ON public.melon_events;
CREATE POLICY "Students read own melon_events"
  ON public.melon_events FOR SELECT
  USING (student_id = auth.uid());

-- melon_crops: chỉ đọc (ghi qua RPC)
DROP POLICY IF EXISTS "Assigned teacher manages melon_crops" ON public.melon_crops;
DROP POLICY IF EXISTS "Assigned teacher reads melon_crops" ON public.melon_crops;
CREATE POLICY "Assigned teacher reads melon_crops"
  ON public.melon_crops FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = melon_crops.class_id
        AND (c.teacher_id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
    )
  );

DROP POLICY IF EXISTS "Students read own melon_crops" ON public.melon_crops;
CREATE POLICY "Students read own melon_crops"
  ON public.melon_crops FOR SELECT
  USING (student_id = auth.uid());

-- melon_point_transactions: chỉ đọc (ghi qua RPC)
DROP POLICY IF EXISTS "Assigned teacher manages melon_point_transactions" ON public.melon_point_transactions;
DROP POLICY IF EXISTS "Assigned teacher reads melon_point_transactions" ON public.melon_point_transactions;
CREATE POLICY "Assigned teacher reads melon_point_transactions"
  ON public.melon_point_transactions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = melon_point_transactions.class_id
        AND (c.teacher_id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
    )
  );

DROP POLICY IF EXISTS "Students read own melon_point_transactions" ON public.melon_point_transactions;
CREATE POLICY "Students read own melon_point_transactions"
  ON public.melon_point_transactions FOR SELECT
  USING (student_id = auth.uid());

-- melon_teacher_notes: ghi chú riêng của giáo viên (học sinh KHÔNG có quyền đọc)
DROP POLICY IF EXISTS "Students read own melon_teacher_notes" ON public.melon_teacher_notes;
DROP POLICY IF EXISTS "Assigned teacher manages melon_teacher_notes" ON public.melon_teacher_notes;
CREATE POLICY "Assigned teacher manages melon_teacher_notes"
  ON public.melon_teacher_notes FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = melon_teacher_notes.class_id
        AND (c.teacher_id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = melon_teacher_notes.class_id
        AND (c.teacher_id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
    )
  );

-- melon_pairing_tokens: chỉ giáo viên được phân công đọc (tạo/thu hồi qua RPC)
DROP POLICY IF EXISTS "Assigned teacher reads melon_pairing_tokens" ON public.melon_pairing_tokens;
CREATE POLICY "Assigned teacher reads melon_pairing_tokens"
  ON public.melon_pairing_tokens FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = melon_pairing_tokens.class_id
        AND (c.teacher_id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
    )
  );

-- ============================================================================
-- BẬT SUPABASE REALTIME CHO ĐỒNG BỘ ĐIỆN THOẠI -> TIVI KHÔNG CẦN F5
-- ============================================================================
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.melon_events;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.melon_sessions;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;
