// Quản lý phiên gọi tên, lịch sử buổi học, chống cộng trùng và nhập/xuất Excel dự phòng cho Rubik 3D

function getTodayVN() {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function getRubikSessionKey({ teacherId = 'teacher', classId = 'default', dateStr = getTodayVN(), sessionSlot = 'T1' }) {
  return `mrhai_rubik_session_v1_${String(teacherId)}_${String(classId)}_${String(dateStr)}_${String(sessionSlot)}`;
}

export function createEmptyRubikSession({ teacherId = 'teacher', classId = 'default', className = '', dateStr = getTodayVN(), sessionSlot = 'T1' }) {
  return {
    version: 1,
    teacherId: String(teacherId),
    classId: String(classId),
    className: String(className || ''),
    dateStr,
    sessionSlot,
    roundNumber: 1,
    calledIds: [],
    absentIds: [],
    excludedIds: [],
    spokenLogs: [], // { id, studentId, studentName, roundNumber, createdAt }
    pointLogs: [], // { txId, studentId, studentName, points, reason, createdAt, undone }
    processedTxIds: [],
    updatedAt: new Date().toISOString(),
  };
}

export function loadRubikSession(params) {
  const key = getRubikSessionKey(params);
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return createEmptyRubikSession(params);
    const parsed = JSON.parse(raw);
    if (!parsed || String(parsed.classId) !== String(params.classId)) {
      return createEmptyRubikSession(params);
    }
    return { ...createEmptyRubikSession(params), ...parsed };
  } catch {
    return createEmptyRubikSession(params);
  }
}

export function saveRubikSession(session) {
  if (!session?.classId) return false;
  const key = getRubikSessionKey(session);
  try {
    localStorage.setItem(key, JSON.stringify({ ...session, updatedAt: new Date().toISOString() }));
    return true;
  } catch {
    return false;
  }
}

export function parseManualOrCsvStudentList(text = '', classId = 'fallback') {
  const lines = String(text || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const out = [];
  lines.forEach((line, idx) => {
    // Bỏ qua dòng tiêu đề phổ biến
    if (idx === 0 && /^(stt|họ và tên|ho va ten|tên học sinh|full_name)/i.test(line)) return;
    const cols = line.split(/[,\t;]/).map((c) => c.trim().replace(/^"|"$/g, ''));
    let fullName = cols[0] || '';
    let teamGroup = null;
    if (/^\d+$/.test(fullName) && cols[1]) {
      fullName = cols[1];
      if (cols[2] && /^\d+$/.test(cols[2])) teamGroup = Number(cols[2]);
    } else if (cols[1] && /^\d+$/.test(cols[1])) {
      teamGroup = Number(cols[1]);
    }
    fullName = fullName.replace(/^\d+[\.\)\-\s]+/, '').trim();
    if (!fullName) return;
    out.push({
      id: `rubik-fallback-${classId}-${idx + 1}`,
      full_name: fullName,
      team_group: teamGroup || ((out.length % 4) + 1),
      attendance_status: 'present',
    });
  });
  return out;
}

export async function parseExcelStudentFile(file, classId = 'fallback') {
  const name = String(file?.name || '').toLowerCase();
  if (name.endsWith('.csv') || name.endsWith('.txt')) {
    const text = await file.text();
    return parseManualOrCsvStudentList(text, classId);
  }
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  const buf = await file.arrayBuffer();
  await wb.xlsx.load(buf);
  const ws = wb.worksheets[0];
  if (!ws) return [];
  const rows = [];
  ws.eachRow((row, rowNumber) => {
    const vals = row.values.slice(1).map((v) => String(v ?? '').trim());
    if (rowNumber === 1 && vals.some((v) => /^(stt|họ và tên|ho va ten|tên)/i.test(v))) return;
    const fullName = /^\d+$/.test(vals[0] || '') ? (vals[1] || '') : (vals[0] || '');
    const teamRaw = /^\d+$/.test(vals[0] || '') ? vals[2] : vals[1];
    if (!fullName) return;
    rows.push({
      id: `rubik-xlsx-${classId}-${rowNumber}`,
      full_name: fullName,
      team_group: /^\d+$/.test(String(teamRaw || '')) ? Number(teamRaw) : ((rows.length % 4) + 1),
      attendance_status: 'present',
    });
  });
  return rows;
}

export async function downloadRubikExcelTemplate() {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('DanhSachHocSinh');
  ws.columns = [
    { header: 'STT', key: 'stt', width: 8 },
    { header: 'Họ và tên', key: 'name', width: 32 },
    { header: 'Tổ', key: 'team', width: 10 },
  ];
  ws.getRow(1).font = { bold: true };
  [
    { stt: 1, name: 'Nguyễn Minh Anh', team: 1 },
    { stt: 2, name: 'Trần Bảo Nam', team: 2 },
    { stt: 3, name: 'Lê Thảo Nguyên', team: 3 },
  ].forEach((r) => ws.addRow(r));
  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'MR-HAI-Rubik-Danh-Sach-Mau.xlsx';
  a.click();
  URL.revokeObjectURL(url);
}
