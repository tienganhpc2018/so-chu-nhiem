-- ============================================================================
-- MIGRATION 004 (V2.0): VƯỜN DƯA TRI THỨC MR HAI (KNOWLEDGE MELON GARDEN)
-- Mục đích: Sổ sự kiện bất biến, quản lý buổi học + chốt/mở lại buổi có nhật ký,
--           hồ sơ cây dưa khóa giao dịch, vụ thu hoạch duy nhất, giao dịch điểm
--           đồng bộ point_history có mã nguồn riêng, nhận xét giáo viên và Realtime.
-- Khóa nghiệp vụ: (student_id, class_id, academic_year).
-- LƯU Ý: KHÔNG tự chạy lên Production khi Giáo viên chưa duyệt.
--        KHÔNG thay đổi bảng học phí, điểm kiểm tra hay dữ liệu point_history cũ.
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

-- Bổ sung cột mới nếu bảng đã tồn tại từ bản V1.0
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

-- 5. Bảng vụ quả đã thu hoạch (UNIQUE theo mã vụ -> mỗi vụ CHỈ thưởng 10 điểm đúng 1 lần)
CREATE TABLE IF NOT EXISTS public.melon_crops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  academic_year TEXT NOT NULL DEFAULT '2026-2027',
  crop_number INTEGER NOT NULL CHECK (crop_number >= 1),
  harvest_event_id UUID NOT NULL REFERENCES public.melon_events(id) ON DELETE CASCADE,
  points_awarded INTEGER NOT NULL DEFAULT 10 CHECK (points_awarded = 10),
  harvested_by UUID REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  harvested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (student_id, class_id, academic_year, crop_number)
);

-- 6. Bảng sổ giao dịch điểm thi đua riêng của Vườn dưa (truy vết nguồn rõ ràng)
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

-- 7. Bảng nhận xét giáo viên theo học sinh & năm học (Hồ sơ thi đua cá nhân)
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
CREATE INDEX IF NOT EXISTS idx_melon_points_student_year
  ON public.melon_point_transactions (student_id, academic_year, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_melon_notes_student_year
  ON public.melon_teacher_notes (student_id, academic_year, created_at DESC);

-- ============================================================================
-- HÀM KIỂM TRA QUYỀN GIÁO VIÊN ĐƯỢC PHÂN CÔNG LỚP (HOẶC ADMIN)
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

-- ============================================================================
-- HÀM KIỂM TRA BUỔI HỌC CHƯA BỊ CHỐT SỔ (CHẶN GHI TỪ CẢ UI LẪN RPC)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.melon_assert_session_open(
  p_class_id UUID,
  p_academic_year TEXT,
  p_session_code TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_closed BOOLEAN := false;
BEGIN
  SELECT is_closed INTO v_closed
  FROM public.melon_sessions
  WHERE class_id = p_class_id
    AND academic_year = p_academic_year
    AND session_code = p_session_code;

  IF COALESCE(v_closed, false) THEN
    RAISE EXCEPTION 'Buổi học (%) đã chốt sổ. Vui lòng mở lại buổi có lý do trước khi chỉnh sửa.', p_session_code
      USING ERRCODE = 'P0001';
  END IF;
END;
$$;

-- ============================================================================
-- HÀM TÍNH LẠI HỒ SƠ TỪ SỔ GIAO DỊCH TRÊN SERVER (SINGLE SOURCE OF TRUTH)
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
  v_harvested INTEGER := 0;
  v_pending INTEGER := 0;
  v_points INTEGER := 0;
  v_profile public.melon_profiles;
BEGIN
  SELECT
    GREATEST(0, COALESCE(SUM(drops_delta), 0)),
    GREATEST(0, COALESCE(SUM(harvest_delta), 0)),
    GREATEST(0, COALESCE(SUM(points_delta), 0))
  INTO v_total_drops, v_harvested, v_points
  FROM public.melon_events
  WHERE student_id = p_student_id
    AND class_id = p_class_id
    AND academic_year = p_academic_year;

  v_pending := GREATEST(0, (v_total_drops / 20) - v_harvested);

  INSERT INTO public.melon_profiles (
    student_id, class_id, academic_year,
    total_drops, harvested_melons, pending_melons, competition_points, updated_at
  )
  VALUES (
    p_student_id, p_class_id, p_academic_year,
    v_total_drops, v_harvested, v_pending, v_points, now()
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
-- RPC 1: GHI HOẠT ĐỘNG TƯỚI NƯỚC (KHÓA BUỔI ĐÃ CHỐT, KHÓA HS VẮNG, CHỐNG TRÙNG)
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
  PERFORM public.melon_assert_session_open(p_class_id, p_academic_year, p_session_code);

  IF p_drops_delta IS NULL OR p_drops_delta <= 0 THEN
    RAISE EXCEPTION 'Số giọt nước cộng phải lớn hơn 0.';
  END IF;

  -- Chống ghi lặp theo ID sự kiện nguồn (retry mạng trả về kết quả cũ an toàn)
  SELECT * INTO v_existing
  FROM public.melon_events
  WHERE source_event_id = p_source_event_id;

  IF FOUND THEN
    SELECT * INTO v_profile
    FROM public.melon_profiles
    WHERE student_id = p_student_id AND class_id = p_class_id AND academic_year = p_academic_year;
    RETURN jsonb_build_object(
      'idempotent_replay', true,
      'event', to_jsonb(v_existing),
      'profile', to_jsonb(v_profile)
    );
  END IF;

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

  -- Khóa tưới nếu học sinh đang Vắng buổi này
  SELECT attendance_status INTO v_latest_attendance
  FROM public.melon_events
  WHERE class_id = p_class_id
    AND student_id = p_student_id
    AND academic_year = p_academic_year
    AND session_code = p_session_code
    AND event_type = 'attendance'
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_latest_attendance = 'absent' THEN
    RAISE EXCEPTION 'Học sinh đang được đánh dấu Vắng ở buổi này, không thể tưới cây.';
  END IF;

  INSERT INTO public.melon_sessions (class_id, academic_year, session_code, session_date, session_slot, label, created_by)
  VALUES (p_class_id, p_academic_year, p_session_code, p_session_date, COALESCE(p_session_slot, 'S1'), COALESCE(p_session_label, 'Buổi chính'), auth.uid())
  ON CONFLICT (class_id, academic_year, session_code)
  DO UPDATE SET updated_at = now()
  RETURNING id INTO v_session_id;

  -- Ghi sự kiện tưới nước (0 điểm thi đua - điểm chỉ cộng khi thu hoạch thủ công)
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
-- RPC 2: THU HOẠCH DƯA TRONG 1 GIAO DỊCH (KHÓA HỒ SƠ + UNIQUE MÃ VỤ + POINT_HISTORY)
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
  PERFORM public.melon_assert_session_open(p_class_id, p_academic_year, p_session_code);

  SELECT * INTO v_existing
  FROM public.melon_events
  WHERE source_event_id = p_source_event_id;

  IF FOUND THEN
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

  INSERT INTO public.melon_profiles (student_id, class_id, academic_year)
  VALUES (p_student_id, p_class_id, p_academic_year)
  ON CONFLICT (student_id, class_id, academic_year) DO NOTHING;

  SELECT * INTO v_profile
  FROM public.melon_profiles
  WHERE student_id = p_student_id AND class_id = p_class_id AND academic_year = p_academic_year
  FOR UPDATE;

  SELECT attendance_status INTO v_latest_attendance
  FROM public.melon_events
  WHERE class_id = p_class_id
    AND student_id = p_student_id
    AND academic_year = p_academic_year
    AND session_code = p_session_code
    AND event_type = 'attendance'
  ORDER BY created_at DESC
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
  v_start_crop := v_profile.harvested_melons;

  INSERT INTO public.melon_sessions (class_id, academic_year, session_code, session_date, session_slot, label, created_by)
  VALUES (p_class_id, p_academic_year, p_session_code, p_session_date, 'S1', 'Buổi chính', auth.uid())
  ON CONFLICT (class_id, academic_year, session_code)
  DO UPDATE SET updated_at = now()
  RETURNING id INTO v_session_id;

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

  -- Đồng bộ sang point_history với mã nhận diện nguồn riêng (không sửa dữ liệu lịch sử cũ)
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
-- RPC 3: HOÀN TÁC BẰNG GIAO DỊCH ĐẢO (KHÓA BUỔI ĐÃ CHỐT + ĐỒNG BỘ POINT_HISTORY)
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
  v_target public.melon_events;
  v_profile public.melon_profiles;
  v_new_total_drops INTEGER;
  v_max_supported_harvest INTEGER;
  v_crops_to_void INTEGER := 0;
  v_points_to_deduct INTEGER := 0;
  v_undo_event public.melon_events;
BEGIN
  SELECT * INTO v_target FROM public.melon_events WHERE id = p_event_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Không tìm thấy sự kiện cần hoàn tác.';
  END IF;

  PERFORM public.melon_assert_teacher_access(v_target.class_id);
  PERFORM public.melon_assert_session_open(v_target.class_id, v_target.academic_year, v_target.session_code);

  IF v_target.event_type = 'undo' THEN
    RAISE EXCEPTION 'Không thể hoàn tác một giao dịch đảo.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.melon_events WHERE reversed_event_id = p_event_id) THEN
    RAISE EXCEPTION 'Sự kiện này đã được hoàn tác trước đó.';
  END IF;

  SELECT * INTO v_profile
  FROM public.melon_profiles
  WHERE student_id = v_target.student_id
    AND class_id = v_target.class_id
    AND academic_year = v_target.academic_year
  FOR UPDATE;

  v_profile := public.melon_recompute_profile(v_target.student_id, v_target.class_id, v_target.academic_year);

  IF v_target.event_type = 'harvest' THEN
    v_crops_to_void := v_target.harvest_delta;
    v_points_to_deduct := v_target.points_delta;
  ELSIF v_target.event_type = 'water' THEN
    v_new_total_drops := GREATEST(0, v_profile.total_drops - v_target.drops_delta);
    v_max_supported_harvest := v_new_total_drops / 20;
    IF v_profile.harvested_melons > v_max_supported_harvest THEN
      v_crops_to_void := v_profile.harvested_melons - v_max_supported_harvest;
      v_points_to_deduct := v_crops_to_void * 10;
    END IF;
  END IF;

  IF v_points_to_deduct > 0 AND NOT p_confirm_point_impact THEN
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

  IF v_crops_to_void > 0 THEN
    DELETE FROM public.melon_crops
    WHERE id IN (
      SELECT id FROM public.melon_crops
      WHERE student_id = v_target.student_id
        AND class_id = v_target.class_id
        AND academic_year = v_target.academic_year
      ORDER BY crop_number DESC
      LIMIT v_crops_to_void
    );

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
    'requires_confirmation', false,
    'crops_voided', v_crops_to_void,
    'points_deducted', v_points_to_deduct,
    'event', to_jsonb(v_undo_event),
    'profile', to_jsonb(v_profile)
  );
END;
$$;

-- ============================================================================
-- RPC 4: CHỐT BUỔI HỌC (KHÓA CHỈNH SỬA + GHI NHẬT KÝ TỔNG KẾT)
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
BEGIN
  PERFORM public.melon_assert_teacher_access(p_class_id);

  INSERT INTO public.melon_sessions (
    class_id, academic_year, session_code, session_date, session_slot, label,
    is_closed, closed_at, closed_by, teacher_note, created_by, updated_at
  )
  VALUES (
    p_class_id, p_academic_year, p_session_code, p_session_date,
    COALESCE(p_session_slot, 'S1'), COALESCE(p_session_label, 'Buổi chính'),
    true, now(), auth.uid(), p_teacher_note, auth.uid(), now()
  )
  ON CONFLICT (class_id, academic_year, session_code)
  DO UPDATE SET
    is_closed = true,
    closed_at = now(),
    closed_by = auth.uid(),
    teacher_note = COALESCE(EXCLUDED.teacher_note, melon_sessions.teacher_note),
    updated_at = now()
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

-- ============================================================================
-- RPC 5: MỞ LẠI BUỔI HỌC ĐÃ CHỐT (BẮT BUỘC QUYỀN GIÁO VIÊN + LÝ DO + AUDIT LOG)
-- ============================================================================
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

  UPDATE public.melon_sessions
  SET
    is_closed = false,
    reopened_at = now(),
    reopened_by = auth.uid(),
    reopen_reason = btrim(p_reason),
    updated_at = now()
  WHERE class_id = p_class_id
    AND academic_year = p_academic_year
    AND session_code = p_session_code
  RETURNING * INTO v_session;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Không tìm thấy buổi học (%) để mở lại.', p_session_code;
  END IF;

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
-- PHÂN QUYỀN THỰC THI RPC (CHỈ TÀI KHOẢN ĐÃ ĐĂNG NHẬP)
-- ============================================================================
REVOKE ALL ON FUNCTION public.melon_assert_teacher_access(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.melon_assert_session_open(UUID, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.melon_recompute_profile(UUID, UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.melon_record_activity(UUID, UUID, TEXT, TEXT, DATE, TEXT, TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.melon_harvest_melons(UUID, UUID, TEXT, TEXT, DATE, INTEGER, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.melon_undo_event(UUID, TEXT, BOOLEAN, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.melon_close_session(UUID, TEXT, TEXT, DATE, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.melon_reopen_session(UUID, TEXT, TEXT, TEXT) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.melon_record_activity(UUID, UUID, TEXT, TEXT, DATE, TEXT, TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.melon_harvest_melons(UUID, UUID, TEXT, TEXT, DATE, INTEGER, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.melon_undo_event(UUID, TEXT, BOOLEAN, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.melon_close_session(UUID, TEXT, TEXT, DATE, TEXT, TEXT, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.melon_reopen_session(UUID, TEXT, TEXT, TEXT) TO authenticated;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
ALTER TABLE public.melon_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.melon_session_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.melon_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.melon_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.melon_crops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.melon_point_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.melon_teacher_notes ENABLE ROW LEVEL SECURITY;

-- Policy cho melon_sessions
DROP POLICY IF EXISTS "Assigned teacher manages melon_sessions" ON public.melon_sessions;
CREATE POLICY "Assigned teacher manages melon_sessions"
  ON public.melon_sessions FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = melon_sessions.class_id
        AND (c.teacher_id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
    )
  )
  WITH CHECK (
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

-- Policy cho melon_session_audit_logs
DROP POLICY IF EXISTS "Assigned teacher reads/writes melon_session_audit_logs" ON public.melon_session_audit_logs;
CREATE POLICY "Assigned teacher reads/writes melon_session_audit_logs"
  ON public.melon_session_audit_logs FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = melon_session_audit_logs.class_id
        AND (c.teacher_id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = melon_session_audit_logs.class_id
        AND (c.teacher_id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
    )
  );

-- Policy cho melon_profiles
DROP POLICY IF EXISTS "Assigned teacher manages melon_profiles" ON public.melon_profiles;
CREATE POLICY "Assigned teacher manages melon_profiles"
  ON public.melon_profiles FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = melon_profiles.class_id
        AND (c.teacher_id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
    )
  )
  WITH CHECK (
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

-- Policy cho melon_events
DROP POLICY IF EXISTS "Assigned teacher manages melon_events" ON public.melon_events;
CREATE POLICY "Assigned teacher manages melon_events"
  ON public.melon_events FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = melon_events.class_id
        AND (c.teacher_id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
    )
  )
  WITH CHECK (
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

-- Policy cho melon_crops
DROP POLICY IF EXISTS "Assigned teacher manages melon_crops" ON public.melon_crops;
CREATE POLICY "Assigned teacher manages melon_crops"
  ON public.melon_crops FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = melon_crops.class_id
        AND (c.teacher_id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
    )
  )
  WITH CHECK (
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

-- Policy cho melon_point_transactions
DROP POLICY IF EXISTS "Assigned teacher manages melon_point_transactions" ON public.melon_point_transactions;
CREATE POLICY "Assigned teacher manages melon_point_transactions"
  ON public.melon_point_transactions FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = melon_point_transactions.class_id
        AND (c.teacher_id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
    )
  )
  WITH CHECK (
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

-- Policy cho melon_teacher_notes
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

DROP POLICY IF EXISTS "Students read own melon_teacher_notes" ON public.melon_teacher_notes;
CREATE POLICY "Students read own melon_teacher_notes"
  ON public.melon_teacher_notes FOR SELECT
  USING (student_id = auth.uid());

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
