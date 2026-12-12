-- ============================================================================
-- MIGRATION 003: ĐỒNG BỘ BỘ CÂU HỎI RIÊNG CỦA THẦY CHO CUỘC ĐUA ÔNG GIÀ NOEL
-- Giáo viên soạn câu hỏi ở nhà -> mở máy tại lớp tự động đồng bộ theo lớp học!
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.christmas_teacher_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  question_uid TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'Ôn tập của Thầy',
  skill TEXT NOT NULL DEFAULT 'Grammar',
  question_text TEXT NOT NULL,
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  correct_index INTEGER NOT NULL DEFAULT 0,
  explanation TEXT DEFAULT '',
  image_url TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (class_id, question_uid)
);

-- Bổ sung cột image_url an toàn nếu bảng đã được tạo từ phiên bản V1.2
ALTER TABLE public.christmas_teacher_questions
  ADD COLUMN IF NOT EXISTS image_url TEXT DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_xmas_teacher_questions_class
  ON public.christmas_teacher_questions (class_id, created_at DESC);

ALTER TABLE public.christmas_teacher_questions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Teachers manage own christmas_teacher_questions" ON public.christmas_teacher_questions;
CREATE POLICY "Teachers manage own christmas_teacher_questions"
  ON public.christmas_teacher_questions
  FOR ALL
  USING (
    auth.uid() = teacher_id
    OR EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = christmas_teacher_questions.class_id AND c.teacher_id = auth.uid()
    )
  )
  WITH CHECK (
    auth.uid() = teacher_id
    OR EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = christmas_teacher_questions.class_id AND c.teacher_id = auth.uid()
    )
  );
