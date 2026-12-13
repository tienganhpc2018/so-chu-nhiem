-- ============================================================================
-- MIGRATION 004: VƯỜN DƯA TRI THỨC MR HAI (KNOWLEDGE MELON GARDEN)
-- Mục đích: Sổ sự kiện bất biến, quản lý buổi học, hồ sơ cây dưa, vụ thu hoạch
--           và giao dịch điểm thi đua có khóa chống ghi trùng / thu hoạch kép.
-- Khóa chính nghiệp vụ: (student_id, class_id, academic_year).
-- LƯU Ý: KHÔNG tự chạy lên Production khi Giáo viên chưa duyệt.
--        KHÔNG thay đổi học phí, điểm kiểm tra hay bảng học sinh hiện có.
-- ============================================================================

-- 1. Bảng buổi học theo ngày (dùng session_id để tách nhiều buổi trong cùng 1 ngày)
CREATE TABLE IF NOT EXISTS public.melon_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  academic_year TEXT NOT NULL DEFAULT '2026-2027',
  session_code TEXT NOT NULL,
  session_date DATE NOT NULL,
  session_slot TEXT NOT NULL DEFAULT 'S1',
  label TEXT NOT NULL DEFAULT 'Buổi chính',
  is_closed BOOLEAN NOT NULL DEFAULT false,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (class_id, academic_year, session_code)
);

-- 2. Bảng hồ sơ cây dưa theo ghi danh + năm học (dùng khóa hàng SELECT ... FOR UPDATE)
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

-- 3. Bảng sổ sự kiện bất biến (chống ghi lặp bằng UNIQUE source_event_id & reversed_event_id)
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

-- 4. Bảng vụ quả đã thu hoạch (UNIQUE theo mã vụ -> mỗi vụ CHỈ được thưởng 1 lần duy nhất)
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

-- 5. Bảng sổ giao dịch điểm thi đua riêng của Vườn dưa
CREATE TABLE IF NOT EXISTS public.melon_point_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  academic_year TEXT NOT NULL DEFAULT '2026-2027',
  melon_event_id UUID NOT NULL REFERENCES public.melon_events(id) ON DELETE CASCADE,
  points_delta INTEGER NOT NULL,
  reason TEXT NOT NULL,
  recorded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Chỉ mục tăng tốc truy vấn theo lớp, học sinh, buổi và ngày
CREATE INDEX IF NOT EXISTS idx_melon_sessions_class_date
  ON public.melon_sessions (class_id, academic_year, session_date);
CREATE INDEX IF NOT EXISTS idx_melon_events_class_session
  ON public.melon_events (class_id, academic_year, session_code, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_melon_events_student_year
  ON public.melon_events (student_id, academic_year, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_melon_crops_student_year
  ON public.melon_crops (student_id, academic_year, crop_number);
CREATE INDEX IF NOT EXISTS idx_melon_points_student_year
  ON public.melon_point_transactions (student_id, academic_year, created_at DESC);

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
-- RPC 1: GHI HOẠT ĐỘNG TƯỚI NƯỚC (CHỐNG TRÙNG THEO source_event_id, KHÓA HS VẮNG)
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

  -- Bổ sung buổi cũ bắt buộc có lý do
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

  -- Kiểm tra trạng thái điểm danh của buổi đang xem: khóa tưới nếu học sinh vắng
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

  -- Đảm bảo bản ghi buổi học tồn tại
  INSERT INTO public.melon_sessions (class_id, academic_year, session_code, session_date, session_slot, label, created_by)
  VALUES (p_class_id, p_academic_year, p_session_code, p_session_date, COALESCE(p_session_slot, 'S1'), COALESCE(p_session_label, 'Buổi chính'), auth.uid())
  ON CONFLICT (class_id, academic_year, session_code)
  DO UPDATE SET updated_at = now()
  RETURNING id INTO v_session_id;

  -- Ghi sổ sự kiện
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
-- RPC 2: THU HOẠCH DƯA TRONG 1 GIAO DỊCH (KHÓA HỒ SƠ + UNIQUE MÃ VỤ)
-- Đảm bảo nhấn kép hoặc 2 máy thu cùng lúc KHÔNG BAO GIỜ thưởng điểm 2 lần!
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

  -- Idempotency replay khi mạng chập chờn gửi lại cùng mã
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

  -- Khóa hồ sơ học sinh chống 2 máy thu hoạch đồng thời
  INSERT INTO public.melon_profiles (student_id, class_id, academic_year)
  VALUES (p_student_id, p_class_id, p_academic_year)
  ON CONFLICT (student_id, class_id, academic_year) DO NOTHING;

  SELECT * INTO v_profile
  FROM public.melon_profiles
  WHERE student_id = p_student_id AND class_id = p_class_id AND academic_year = p_academic_year
  FOR UPDATE;

  -- Kiểm tra điểm danh: khóa thu hoạch nếu vắng trong buổi đang xem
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

  -- Tính lại số quả chờ ngay trên server dưới khóa giao dịch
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

  -- Ghi sự kiện thu hoạch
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

  -- Đăng ký từng mã vụ (UNIQUE student_id + class_id + academic_year + crop_number)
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

  -- Ghi sổ điểm Vườn dưa & đồng bộ point_history (trigger tự cập nhật total_stars)
  INSERT INTO public.melon_point_transactions (
    class_id, student_id, academic_year, melon_event_id, points_delta, reason, recorded_by
  )
  VALUES (
    p_class_id, p_student_id, p_academic_year, v_event.id, v_points,
    format('Vườn dưa tri thức: Thu hoạch %s quả (vụ #%s..#%s)', v_harvest_qty, v_start_crop + 1, v_start_crop + v_harvest_qty),
    auth.uid()
  );

  INSERT INTO public.point_history (student_id, class_id, points_changed, reason, action_type)
  VALUES (
    p_student_id, p_class_id, v_points,
    format('Vườn dưa tri thức: Thu hoạch %s quả (+%s điểm thi đua)', v_harvest_qty, v_points),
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
-- RPC 3: HOÀN TÁC BẰNG GIAO DỊCH ĐẢO (XEM TRƯỚC & XÁC NHẬN NẾU ẢNH HƯỞNG ĐIỂM)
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

  IF v_target.event_type = 'undo' THEN
    RAISE EXCEPTION 'Không thể hoàn tác một giao dịch đảo.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.melon_events WHERE reversed_event_id = p_event_id) THEN
    RAISE EXCEPTION 'Sự kiện này đã được hoàn tác trước đó.';
  END IF;

  -- Khóa hồ sơ học sinh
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

  -- Nếu ảnh hưởng điểm đã nhận và chưa xác nhận -> trả về bản xem trước
  IF v_points_to_deduct > 0 AND NOT p_confirm_point_impact THEN
    RETURN jsonb_build_object(
      'requires_confirmation', true,
      'crops_to_void', v_crops_to_void,
      'points_to_deduct', v_points_to_deduct,
      'target_event', to_jsonb(v_target)
    );
  END IF;

  -- Thực thi giao dịch đảo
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

  -- Thu hồi các mã vụ cao nhất nếu ảnh hưởng vụ đã thu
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
      class_id, student_id, academic_year, melon_event_id, points_delta, reason, recorded_by
    )
    VALUES (
      v_target.class_id, v_target.student_id, v_target.academic_year,
      v_undo_event.id, -v_points_to_deduct,
      format('Hoàn tác Vườn dưa (-%s điểm, thu hồi %s quả)', v_points_to_deduct, v_crops_to_void),
      auth.uid()
    );

    INSERT INTO public.point_history (student_id, class_id, points_changed, reason, action_type)
    VALUES (
      v_target.student_id, v_target.class_id, v_points_to_deduct,
      format('Hoàn tác Vườn dưa tri thức (-%s điểm)', v_points_to_deduct),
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
-- ROW LEVEL SECURITY (RLS)
-- Chỉ giáo viên được phân công lớp (hoặc admin) được ghi; học sinh chỉ đọc của mình.
-- ============================================================================
ALTER TABLE public.melon_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.melon_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.melon_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.melon_crops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.melon_point_transactions ENABLE ROW LEVEL SECURITY;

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

-- ============================================================================
-- HƯỚNG DẪN ROLLBACK AN TOÀN (CHỈ CHẠY KHI MUỐN GỠ BỎ HOÀN TOÀN MIGRATION 004)
-- ============================================================================
-- DROP FUNCTION IF EXISTS public.melon_undo_event(UUID, TEXT, BOOLEAN, TEXT);
-- DROP FUNCTION IF EXISTS public.melon_harvest_melons(UUID, UUID, TEXT, TEXT, DATE, INTEGER, TEXT, TEXT);
-- DROP FUNCTION IF EXISTS public.melon_record_activity(UUID, UUID, TEXT, TEXT, DATE, TEXT, TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT);
-- DROP FUNCTION IF EXISTS public.melon_recompute_profile(UUID, UUID, TEXT);
-- DROP FUNCTION IF EXISTS public.melon_assert_teacher_access(UUID);
-- DROP TABLE IF EXISTS public.melon_point_transactions;
-- DROP TABLE IF EXISTS public.melon_crops;
-- DROP TABLE IF EXISTS public.melon_events;
-- DROP TABLE IF EXISTS public.melon_profiles;
-- DROP TABLE IF EXISTS public.melon_sessions;
