-- ============================================================================
-- MIGRATION 002: MR HAI LMS - GAME CENTER (GAME MODULE 02 - CHRISTMAS RACE)
-- Ghi chú: File migration TÙY CHỌN để lưu lịch sử đa thiết bị lên Supabase.
-- KHÔNG tự chạy lên production nếu Giáo viên chưa duyệt.
-- Các bảng học sinh/điểm hiện có (classes, students, point_history) KHÔNG bị thay đổi.
-- ============================================================================

-- 1. Bảng lưu phiên chơi trò chơi (dùng chung cho Game Center: army_march, christmas_race...)
CREATE TABLE IF NOT EXISTS public.game_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  class_id UUID REFERENCES public.classes(id) ON DELETE CASCADE,
  game_type TEXT NOT NULL DEFAULT 'christmas_race',
  game_mode TEXT NOT NULL DEFAULT 'random_picker',
  settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'active',
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Bảng lưu từng lượt chơi (UNIQUE(round_id) chống ghi trùng lịch sử & chống cộng điểm 2 lần)
CREATE TABLE IF NOT EXISTS public.game_rounds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID REFERENCES public.game_sessions(id) ON DELETE SET NULL,
  round_id TEXT NOT NULL UNIQUE,
  teacher_id UUID REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  class_id UUID REFERENCES public.classes(id) ON DELETE CASCADE,
  game_type TEXT NOT NULL DEFAULT 'christmas_race',
  game_mode TEXT NOT NULL DEFAULT 'random_picker',
  cycle_number INTEGER NOT NULL DEFAULT 1,
  duration_seconds INTEGER NOT NULL DEFAULT 10,
  participant_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  winner_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  ranking JSONB NOT NULL DEFAULT '[]'::jsonb,
  remove_winner BOOLEAN NOT NULL DEFAULT true,
  question_id TEXT,
  answer_result TEXT,
  points_awarded INTEGER NOT NULL DEFAULT 0,
  reward TEXT,
  status TEXT NOT NULL DEFAULT 'completed',
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Bảng lưu cấu hình gần nhất của từng giáo viên cho từng trò chơi
CREATE TABLE IF NOT EXISTS public.game_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  game_type TEXT NOT NULL,
  preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (teacher_id, game_type)
);

-- Chỉ mục truy vấn nhanh lịch sử theo lớp, ngày và loại trò chơi
CREATE INDEX IF NOT EXISTS idx_game_rounds_class_created
  ON public.game_rounds (class_id, completed_at DESC);
CREATE INDEX IF NOT EXISTS idx_game_rounds_game_type
  ON public.game_rounds (game_type, completed_at DESC);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS): Giáo viên chỉ truy cập được lớp mình quản lý
-- ============================================================================
ALTER TABLE public.game_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Teachers manage own game_sessions" ON public.game_sessions;
CREATE POLICY "Teachers manage own game_sessions"
  ON public.game_sessions
  FOR ALL
  USING (
    auth.uid() = teacher_id
    OR EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = game_sessions.class_id AND c.teacher_id = auth.uid()
    )
  )
  WITH CHECK (
    auth.uid() = teacher_id
    OR EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = game_sessions.class_id AND c.teacher_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Teachers manage own game_rounds" ON public.game_rounds;
CREATE POLICY "Teachers manage own game_rounds"
  ON public.game_rounds
  FOR ALL
  USING (
    auth.uid() = teacher_id
    OR EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = game_rounds.class_id AND c.teacher_id = auth.uid()
    )
  )
  WITH CHECK (
    auth.uid() = teacher_id
    OR EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = game_rounds.class_id AND c.teacher_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Teachers manage own game_preferences" ON public.game_preferences;
CREATE POLICY "Teachers manage own game_preferences"
  ON public.game_preferences
  FOR ALL
  USING (auth.uid() = teacher_id)
  WITH CHECK (auth.uid() = teacher_id);
