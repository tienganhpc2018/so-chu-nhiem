// Service quản lý, Xuất/Nhập (.json/.txt), Chép sang lớp khác & Đồng bộ Supabase
// cho bộ câu hỏi ôn tập riêng của Thầy trong Mode 02 (Cuộc Đua Ông Già Noel)

import { parseQuickTeacherQuestions } from '../config/englishQuestionBank.js';

const LOCAL_KEY_PREFIX = 'christmas_race_custom_questions_v1_';

export function loadLocalTeacherQuestions(classId = 'default') {
  try {
    const raw = localStorage.getItem(`${LOCAL_KEY_PREFIX}${classId || 'default'}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

export function saveLocalTeacherQuestions(list = [], classId = 'default') {
  try {
    localStorage.setItem(`${LOCAL_KEY_PREFIX}${classId || 'default'}`, JSON.stringify(list));
  } catch (e) {}
}

function isUuid(val) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(val || ''));
}

/**
 * Tải câu hỏi của Thầy: ưu tiên hợp nhất giữa localStorage & bảng Supabase christmas_teacher_questions
 * Trả về { questions, syncedDb }
 */
export async function fetchTeacherQuestionsSynced(classId = 'default', supabaseClient = null) {
  const localList = loadLocalTeacherQuestions(classId);

  if (!supabaseClient || !isUuid(classId)) {
    return { questions: localList, syncedDb: false };
  }

  try {
    const { data, error } = await supabaseClient
      .from('christmas_teacher_questions')
      .select('*')
      .eq('class_id', classId)
      .order('created_at', { ascending: false });

    if (error || !Array.isArray(data)) {
      return { questions: localList, syncedDb: false };
    }

    const fromDb = data.map((row) => ({
      id: row.question_uid,
      grade: '⭐ Câu hỏi của Thầy',
      unit: row.unit || 'Ôn tập của Thầy',
      skill: row.skill || 'Grammar',
      type: row.image_url
        ? 'Picture Vocabulary'
        : Array.isArray(row.options) && row.options.length >= 2
        ? 'Multiple Choice'
        : 'Short Answer',
      level: 'Câu hỏi của Thầy',
      question: row.question_text,
      options: Array.isArray(row.options) ? row.options : [],
      correctIndex: Number(row.correct_index) || 0,
      explanation: row.explanation || '',
      imageUrl: row.image_url || '',
      isTeacherCustom: true,
      syncedDb: true,
    }));

    // Hợp nhất theo id (ưu tiên bản DB nếu trùng id, vẫn giữ các câu mới tạo offline)
    const map = new Map();
    fromDb.forEach((q) => map.set(q.id, q));
    localList.forEach((q) => {
      if (!map.has(q.id)) map.set(q.id, q);
    });

    const merged = Array.from(map.values());
    saveLocalTeacherQuestions(merged, classId);
    return { questions: merged, syncedDb: true };
  } catch (e) {
    return { questions: localList, syncedDb: false };
  }
}

/**
 * Lưu mới / cập nhật danh sách câu hỏi cục bộ + thử đồng bộ lên Supabase
 */
export async function saveTeacherQuestionsSynced(
  newQuestions = [],
  allQuestionsAfterAdd = [],
  classId = 'default',
  supabaseClient = null
) {
  saveLocalTeacherQuestions(allQuestionsAfterAdd, classId);

  if (!supabaseClient || !isUuid(classId) || newQuestions.length === 0) {
    return { syncedDb: false };
  }

  try {
    const rows = newQuestions.map((q) => ({
      question_uid: q.id,
      class_id: classId,
      unit: q.unit || 'Ôn tập của Thầy',
      skill: q.skill || 'Grammar',
      question_text: q.question || q.prompt || '',
      options: Array.isArray(q.options) ? q.options : [],
      correct_index: Number(q.correctIndex) || 0,
      explanation: q.explanation || '',
      image_url: q.imageUrl || '',
    }));

    const { error } = await supabaseClient
      .from('christmas_teacher_questions')
      .upsert(rows, { onConflict: 'class_id,question_uid' });

    return { syncedDb: !error };
  } catch (e) {
    return { syncedDb: false };
  }
}

export async function deleteTeacherQuestionSynced(
  questionId,
  remainingList = [],
  classId = 'default',
  supabaseClient = null
) {
  saveLocalTeacherQuestions(remainingList, classId);

  if (!supabaseClient || !isUuid(classId)) {
    return { syncedDb: false };
  }

  try {
    const { error } = await supabaseClient
      .from('christmas_teacher_questions')
      .delete()
      .eq('class_id', classId)
      .eq('question_uid', questionId);
    return { syncedDb: !error };
  } catch (e) {
    return { syncedDb: false };
  }
}

/**
 * Chép toàn bộ bộ câu hỏi hiện tại sang 1 lớp khác (cùng khối)
 */
export async function copyTeacherQuestionsToClass(
  questions = [],
  targetClassId,
  targetClassName = '',
  supabaseClient = null
) {
  if (!targetClassId || questions.length === 0) {
    return { copiedCount: 0, syncedDb: false };
  }

  const existing = loadLocalTeacherQuestions(targetClassId);
  const existingTexts = new Set(existing.map((q) => (q.question || '').trim().toLowerCase()));

  const clones = questions
    .filter((q) => !existingTexts.has((q.question || '').trim().toLowerCase()))
    .map((q, idx) => ({
      ...q,
      id: `teacher-copy-${Date.now()}-${idx}`,
      unit: targetClassName ? `Ôn tập lớp ${targetClassName}` : q.unit,
      isTeacherCustom: true,
    }));

  if (clones.length === 0) {
    return { copiedCount: 0, syncedDb: false };
  }

  const nextList = [...clones, ...existing];
  const { syncedDb } = await saveTeacherQuestionsSynced(
    clones,
    nextList,
    targetClassId,
    supabaseClient
  );
  return { copiedCount: clones.length, syncedDb };
}

/**
 * Trích chữ số khối từ tên lớp (VD: "7A6" -> "7", "Lớp 8B2" -> "8", "9/1" -> "9")
 */
export function extractGradePrefix(className = '') {
  const match = String(className || '').match(/\b(6|7|8|9|10|11|12)\b|(?:^|\D)(6|7|8|9|10|11|12)(?=[a-zA-Z/\s-]|$)/);
  if (!match) return null;
  return match[1] || match[2] || null;
}

/**
 * Chép đồng loạt bộ câu hỏi hiện tại sang TẤT CẢ các lớp khác cùng khối (VD: 7A6 -> 7A1, 7A2, 7A5...)
 */
export async function copyTeacherQuestionsToSameGradeClasses(
  questions = [],
  currentClass = null,
  allClasses = [],
  supabaseClient = null
) {
  const grade = extractGradePrefix(currentClass?.name || '');
  if (!grade || questions.length === 0) {
    return { grade, targetClassNames: [], totalCopied: 0, syncedClasses: 0 };
  }

  const sameGradeTargets = allClasses.filter(
    (c) =>
      String(c.id) !== String(currentClass?.id) &&
      extractGradePrefix(c.name || '') === grade
  );

  let totalCopied = 0;
  let syncedClasses = 0;
  const targetClassNames = [];

  for (const target of sameGradeTargets) {
    const res = await copyTeacherQuestionsToClass(
      questions,
      target.id,
      target.name || '',
      supabaseClient
    );
    targetClassNames.push(target.name || String(target.id));
    totalCopied += res.copiedCount;
    if (res.syncedDb) syncedClasses += 1;
  }

  return { grade, targetClassNames, totalCopied, syncedClasses };
}

/**
 * Xuất bộ câu hỏi sang chuỗi JSON hoặc TXT thân thiện để Thầy lưu trữ / chia sẻ
 */
export function buildTeacherQuestionsExport(questions = [], format = 'json') {
  if (format === 'txt') {
    const letters = ['A', 'B', 'C', 'D'];
    return questions
      .map((q) => {
        const opts = q.options || [];
        const cols = [
          q.question || '',
          opts[0] || '',
          opts[1] || '',
          opts[2] || '',
          opts[3] || '',
          letters[q.correctIndex] || 'A',
          q.explanation || '',
          q.imageUrl || '',
        ];
        return cols.join(' | ');
      })
      .join('\n');
  }
  return JSON.stringify(
    {
      format: 'mr-hai-christmas-questions-v1',
      exportedAt: new Date().toISOString(),
      questions: questions.map((q) => ({
        question: q.question,
        options: q.options || [],
        correctIndex: q.correctIndex || 0,
        explanation: q.explanation || '',
        imageUrl: q.imageUrl || '',
        skill: q.skill || 'Grammar',
        unit: q.unit || 'Ôn tập của Thầy',
      })),
    },
    null,
    2
  );
}

/**
 * Nhập bộ câu hỏi từ file .json hoặc .txt
 */
export function parseImportedTeacherQuestionsFile(rawText = '') {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      const arr = Array.isArray(parsed) ? parsed : parsed.questions;
      if (Array.isArray(arr)) {
        return arr
          .filter((item) => item && (item.question || item.prompt))
          .map((item, idx) => ({
            id: `teacher-imp-${Date.now()}-${idx}`,
            grade: '⭐ Câu hỏi của Thầy',
            unit: item.unit || 'Nhập từ file',
            skill: item.skill || 'Grammar',
            type: item.imageUrl
              ? 'Picture Vocabulary'
              : Array.isArray(item.options) && item.options.length >= 2
              ? 'Multiple Choice'
              : 'Short Answer',
            level: 'Câu hỏi của Thầy',
            question: String(item.question || item.prompt).trim(),
            options: Array.isArray(item.options) ? item.options.map(String) : [],
            correctIndex: Math.max(0, Number(item.correctIndex) || 0),
            explanation: String(item.explanation || '').trim(),
            imageUrl: String(item.imageUrl || '').trim(),
            isTeacherCustom: true,
          }));
      }
    } catch (e) {
      // Rơi xuống parser dạng .txt nếu không phải JSON chuẩn
    }
  }

  return parseQuickTeacherQuestions(trimmed);
}
