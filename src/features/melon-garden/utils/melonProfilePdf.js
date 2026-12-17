// Xuất PDF Hồ sơ thi đua cá nhân khổ A4 (chuẩn in tiếng Việt đầy đủ dấu)

import { MELON_ART_ASSETS, MELON_ART_CREDIT } from '../config/melonConfig';
import { formatVNDate } from './melonCalendar';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function printStudentProfilePdfA4({
  student,
  profile,
  className = '',
  academicYear = '2026-2027',
  teacherNotes = [],
}) {
  if (typeof window === 'undefined' || !student || !profile) return;

  const imgAbsUrl = `${window.location.origin}${MELON_ART_ASSETS.stages[profile.artIndex] || MELON_ART_ASSETS.stages[0]}`;
  const todayText = new Date().toLocaleDateString('vi-VN');

  const recentRows = profile.events
    .slice()
    .reverse()
    .slice(0, 25)
    .map(
      (ev, i) => `
      <tr>
        <td style="text-align:center">${i + 1}</td>
        <td>${escapeHtml(formatVNDate(ev.session_date))}</td>
        <td>${escapeHtml(ev.session_code || '')}</td>
        <td>${escapeHtml(ev.label || '')}</td>
        <td style="text-align:center">${ev.drops_delta ? (ev.drops_delta > 0 ? `+${ev.drops_delta}` : ev.drops_delta) : '—'}</td>
        <td style="text-align:center">${ev.points_delta ? (ev.points_delta > 0 ? `+${ev.points_delta}` : ev.points_delta) : '—'}</td>
      </tr>`
    )
    .join('');

  const notesHtml =
    teacherNotes.length > 0
      ? teacherNotes
          .map(
            (n) =>
              `<li><b>${new Date(n.created_at).toLocaleDateString('vi-VN')}:</b> ${escapeHtml(n.note)}</li>`
          )
          .join('')
      : '<li>Chưa có nhận xét bổ sung của giáo viên.</li>';

  const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Hồ sơ thi đua Vườn dưa - ${escapeHtml(student.fullName)}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; color: #184837; margin: 0; font-size: 12px; line-height: 1.45; }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #104735; padding-bottom: 10px; margin-bottom: 12px; }
    .brand { font-size: 11px; font-weight: bold; color: #187451; text-transform: uppercase; letter-spacing: .5px; }
    h1 { margin: 2px 0; font-size: 19px; color: #104735; }
    .hero { display: flex; gap: 14px; align-items: center; background: #f6f4df; border: 1px solid #d6dfcb; border-radius: 12px; padding: 12px; margin-bottom: 12px; }
    .hero img { width: 110px; height: 90px; object-fit: contain; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 12px; }
    .card { border: 1px solid #d6dfcb; border-radius: 8px; padding: 7px; text-align: center; background: #fffef9; }
    .card b { display: block; font-size: 15px; color: #104735; }
    .card span { font-size: 10.5px; color: #47685b; }
    h2 { font-size: 13px; color: #104735; margin: 12px 0 6px; border-left: 4px solid #187451; padding-left: 8px; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th, td { border: 1px solid #d6dfcb; padding: 5px 6px; }
    th { background: #e9f0e2; color: #104735; text-align: left; }
    ul { margin: 4px 0; padding-left: 18px; }
    .footer { margin-top: 18px; display: flex; justify-content: space-between; font-size: 11px; }
    .sign { text-align: center; width: 200px; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">MR HAI LMS · VƯỜN DƯA TRI THỨC</div>
      <h1>HỒ SƠ THI ĐUA CÁ NHÂN HỌC SINH</h1>
      <div>Lớp: <b>${escapeHtml(className)}</b> · Tổ ${student.teamGroup} · Năm học: <b>${escapeHtml(academicYear)}</b></div>
    </div>
    <div style="text-align:right;font-size:11px">
      <div>Ngày xuất: ${escapeHtml(todayText)}</div>
      <div>Mã HS: <b>${escapeHtml(student.code)}</b></div>
    </div>
  </div>

  <div class="hero">
    <img src="${imgAbsUrl}" alt="Cây dưa" />
    <div>
      <div style="font-size:17px;font-weight:bold;color:#104735">${escapeHtml(student.fullName)}</div>
      <div style="margin:3px 0">Giai đoạn sinh trưởng: <b>Giai đoạn ${profile.stageNumber}/10 · ${escapeHtml(profile.stageName)}</b></div>
      <div>Tổng tích lũy: <b>${profile.totalDrops} giọt</b> · Vụ hiện tại: <b>${profile.remainder}/20 giọt</b> (còn thiếu ${profile.dropsNeededToRipe} giọt để chín)</div>
      <div>Quả chờ hái: <b>${profile.pending}</b> · Đã thu hoạch: <b>${profile.harvested} quả</b> · Điểm thi đua: <b>★ ${profile.points} điểm</b></div>
    </div>
  </div>

  <div class="grid">
    <div class="card"><b>${profile.presentSessionCount}</b><span>Buổi có mặt</span></div>
    <div class="card"><b>${profile.activeSessionCount}</b><span>Buổi tham gia HĐ</span></div>
    <div class="card"><b>${profile.speakCount}</b><span>Lần phát biểu</span></div>
    <div class="card"><b>${profile.correctCount}</b><span>Lần trả lời đúng</span></div>
    <div class="card"><b>${profile.selfFixCount}</b><span>Lần tự sửa lỗi</span></div>
    <div class="card"><b>${profile.speakingCount}</b><span>Thực hành Speaking</span></div>
    <div class="card"><b>${profile.homeworkCount}</b><span>Hoàn thành bài tập</span></div>
    <div class="card"><b>${profile.presentActivityCount}</b><span>Thuyết trình</span></div>
  </div>

  <h2>Nhận xét của Giáo viên</h2>
  <ul>${notesHtml}</ul>

  <h2>Nhật ký hoạt động gần nhất</h2>
  <table>
    <thead>
      <tr>
        <th style="width:36px;text-align:center">STT</th>
        <th style="width:78px">Ngày</th>
        <th style="width:110px">Mã buổi</th>
        <th>Hoạt động</th>
        <th style="width:55px;text-align:center">Giọt</th>
        <th style="width:55px;text-align:center">Điểm</th>
      </tr>
    </thead>
    <tbody>
      ${recentRows || '<tr><td colspan="6" style="text-align:center">Chưa có lịch sử hoạt động.</td></tr>'}
    </tbody>
  </table>

  <div class="footer">
    <div style="color:#667d73">${escapeHtml(MELON_ART_CREDIT)}</div>
    <div class="sign">
      <div>Ngày ${escapeHtml(todayText)}</div>
      <b>Giáo viên chủ nhiệm / bộ môn</b>
      <div style="margin-top:38px">(Ký và ghi rõ họ tên)</div>
    </div>
  </div>
  <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 250); };</script>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=900,height=720');
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
}
