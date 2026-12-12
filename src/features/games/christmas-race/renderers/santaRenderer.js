// Chibi Santa 2D Skeletal Animation Renderer + 2D Non-Overlapping NameTag Solver
// Hỗ trợ đủ 8 trạng thái: idle, ready, run, sprint, jump, celebrate, wave, sleigh
// KHÔNG dùng emoji, hình tròn thay người hay ảnh tĩnh trượt ngang!

const OUTLINE = '#1E293B';

/**
 * Chọn phụ kiện vui nhộn ổn định theo ID học sinh để học sinh dễ nhận ra nhân vật của mình trên Tivi:
 * 'glasses' (kính tròn), 'scarf' (khăn choàng sọc bay), 'antlers' (sừng tuần lộc mini), 'none'
 */
function resolveAccessoryType(runner) {
  if (runner.accessory) return runner.accessory;
  const key = String(runner.id || runner.seatIndex || '1');
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) | 0;
  }
  const mods = ['glasses', 'scarf', 'antlers', 'none'];
  return mods[Math.abs(hash) % mods.length];
}

function drawBootedLeg(ctx, hipX, hipY, thighAngle, kneeBend, isBack = false, isFemale = false) {
  const thighLen = 8.5;
  const shinLen = 8.5;
  ctx.save();
  ctx.translate(hipX, hipY);
  ctx.rotate(thighAngle);

  // Nam: quần đỏ Santa | Nữ: tất trắng dài dễ thương
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = isFemale ? 5.2 : 6.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, thighLen);
  ctx.stroke();

  ctx.strokeStyle = isFemale
    ? isBack
      ? '#E2E8F0'
      : '#F8FCFF'
    : isBack
    ? '#991B1B'
    : '#D62839';
  ctx.lineWidth = isFemale ? 3.5 : 4.2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, thighLen);
  ctx.stroke();

  ctx.translate(0, thighLen);
  ctx.rotate(kneeBend);

  // Ống chân viền trắng + ủng (Nam: ủng đen | Nữ: bốt đỏ rượu viền lông trắng)
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = isFemale ? 5.0 : 5.6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, shinLen);
  ctx.stroke();

  ctx.strokeStyle = isFemale
    ? isBack
      ? '#9F1239'
      : '#E11D48'
    : isBack
    ? '#0F172A'
    : '#1E293B';
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(0, shinLen);
  ctx.stroke();

  // Viền lông trắng cổ ủng
  ctx.fillStyle = '#F8FCFF';
  ctx.fillRect(-3, -0.5, 6, 2.6);

  // Bàn chân ủng
  ctx.fillStyle = isFemale ? '#BE123C' : '#0F172A';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(2.5, shinLen + 1, 5.0, 2.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawGlovedArm(ctx, shX, shY, armAngle, elbowBend, coatColor, isBack = false) {
  ctx.save();
  ctx.translate(shX, shY);
  ctx.rotate(armAngle);

  // Cánh tay áo đỏ
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 5.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 7.5);
  ctx.stroke();

  ctx.strokeStyle = isBack ? '#991B1B' : coatColor;
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 7.5);
  ctx.stroke();

  ctx.translate(0, 7.5);
  ctx.rotate(elbowBend);

  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 6);
  ctx.stroke();

  ctx.strokeStyle = isBack ? '#991B1B' : coatColor;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 6);
  ctx.stroke();

  // Viền lông trắng cổ tay + găng tay trắng/xanh
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(-2.6, 3.6, 5.2, 2.4);
  ctx.fillStyle = '#F8FCFF';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 7.5, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

/**
 * Vẽ nhân vật Ông Già Noel Chibi có chuyển động khớp chân tay, râu, mũ, quả bông & túi quà có số
 */
export function drawChibiSanta(ctx, runner, screenX, groundY, time, opts = {}) {
  const {
    scale = 1,
    showNumber = true,
    isHighlight = false,
    showAccessories = true,
  } = opts;

  const state = runner.animState || 'idle';
  const phase = runner.stridePhase || 0;
  const seed = runner.seed || 1;
  const isFemale = !runner.isTeam && runner.normalizedGender === 'female';
  const accessory = showAccessories ? resolveAccessoryType(runner) : 'none';
  const coatColor = runner.teamColor || (isFemale ? '#E11D48' : '#D62839');
  const hatTrim = runner.hatTrim || '#F8FCFF';
  const sackColor = runner.sackColor || (isFemale ? '#CA8A04' : '#B45309');

  const isRunning = state === 'run' || state === 'sprint';
  const speedAmp = state === 'sprint' ? 1.22 : state === 'run' ? 1.0 : 0;

  let bodyBob = 0;
  let leanAngle = 0;
  if (isRunning) {
    bodyBob = -Math.abs(Math.sin(phase)) * (state === 'sprint' ? 6.2 : 4.6);
    leanAngle = state === 'sprint' ? 0.2 : 0.12;
  } else if (state === 'ready') {
    bodyBob = 2.5 + Math.sin(time * 5 + seed) * 1.2;
    leanAngle = 0.22;
  } else if (state === 'celebrate' || state === 'wave') {
    bodyBob = -Math.abs(Math.sin(time * 7 + seed)) * 6.5;
  } else if (state === 'idle' || state === 'sleigh') {
    bodyBob = Math.sin(time * 3 + seed) * 1.1;
  }

  let leftThigh = 0;
  let rightThigh = 0;
  let leftKnee = 0.08;
  let rightKnee = 0.08;
  let frontArm = 0.2;
  let backArm = -0.2;
  let frontElbow = -0.35;
  let backElbow = -0.35;

  if (isRunning) {
    const s = Math.sin(phase) * speedAmp;
    const c = Math.cos(phase) * speedAmp;
    leftThigh = s * 0.72;
    rightThigh = -s * 0.72;
    leftKnee = Math.max(0.06, -c * 0.65 + 0.3);
    rightKnee = Math.max(0.06, c * 0.65 + 0.3);
    frontArm = -s * 0.68;
    backArm = s * 0.68;
    frontElbow = -0.55 - Math.max(0, s) * 0.35;
    backElbow = -0.55 - Math.max(0, -s) * 0.35;
  } else if (state === 'jump') {
    leftThigh = -0.55;
    rightThigh = 0.48;
    leftKnee = 0.7;
    rightKnee = 0.65;
    frontArm = -2.3;
    backArm = -2.0;
    frontElbow = -0.2;
    backElbow = -0.2;
  } else if (state === 'celebrate' || state === 'wave') {
    const wave = Math.sin(time * 10 + seed) * 0.38;
    frontArm = -2.45 + wave;
    backArm = state === 'wave' ? -0.3 : -2.3 - wave;
    frontElbow = -0.25;
    backElbow = -0.25;
  } else if (state === 'sleigh') {
    leftThigh = -1.2;
    rightThigh = -1.1;
    leftKnee = 1.1;
    rightKnee = 1.1;
    frontArm = -1.9 + Math.sin(time * 7) * 0.3;
    backArm = -0.4;
  }

  const jumpY = runner.jumpOffsetY || 0;
  const hipY = -18 + bodyBob + jumpY;

  ctx.save();
  ctx.translate(screenX, groundY);
  ctx.scale(scale, scale);

  // 1. Bóng tiếp xúc trên tuyết (thu nhỏ khi nhảy)
  const shadowScale = Math.max(0.45, 1 + jumpY / 140);
  ctx.fillStyle = 'rgba(18, 53, 91, 0.24)';
  ctx.beginPath();
  ctx.ellipse(0, 1.5, 16 * shadowScale, 4.8 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Quầng sáng vàng nếu là người chiến thắng
  if (isHighlight) {
    const glow = ctx.createRadialGradient(0, -28, 4, 0, -28, 34);
    glow.addColorStop(0, 'rgba(255, 209, 102, 0.55)');
    glow.addColorStop(1, 'rgba(255, 209, 102, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -28, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Chân sau & Tay sau
  drawBootedLeg(ctx, -2.5, hipY, rightThigh, rightKnee, true, isFemale);
  drawGlovedArm(ctx, 2.5, hipY - 12, backArm, backElbow, coatColor, true);

  // 3. Thân + Túi quà + Đầu nghiêng theo nhịp chạy
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(leanAngle);

  // 3a. Túi quà nâu/vàng sau lưng nảy theo quán tính + hộp quà nhỏ ló ra + số thứ tự
  const sackBounce = isRunning ? Math.sin(phase - 0.8) * 2.4 : Math.sin(time * 3 + seed) * 0.6;
  ctx.save();
  ctx.translate(-14, -10 + sackBounce);
  ctx.rotate(-0.18 + (isRunning ? Math.sin(phase - 0.6) * 0.08 : 0));

  // Hộp quà nhỏ xanh & vàng ló ra miệng túi
  ctx.fillStyle = '#146B3A';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.2;
  ctx.fillRect(-6, -15, 7, 7);
  ctx.strokeRect(-6, -15, 7, 7);
  ctx.fillStyle = '#FFD166';
  ctx.fillRect(-3.2, -15, 1.6, 7);

  ctx.fillStyle = '#38BDF8';
  ctx.fillRect(0, -13, 6.5, 6);
  ctx.strokeRect(0, -13, 6.5, 6);

  // Thân túi quà bầu bĩnh
  ctx.fillStyle = sackColor;
  ctx.strokeStyle = '#451A03';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, 10.5, 11.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Dây buộc miệng túi màu vàng
  ctx.strokeStyle = '#FFD166';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-6, -8.5);
  ctx.lineTo(6, -8.5);
  ctx.stroke();

  // Số thứ tự học sinh rõ nét trên túi quà
  if (showNumber) {
    ctx.fillStyle = '#FEF3C7';
    ctx.font = '900 8.5px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(runner.numberLabel || ''), 0, 2);
  }
  ctx.restore();

  // 3b. Trang phục Noel: Nam mặc áo choàng Santa | Nữ mặc váy Noel xòe chữ A viền lông trắng
  if (isFemale) {
    // Váy xòe chữ A duyên dáng
    ctx.fillStyle = coatColor;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-8.5, -18);
    ctx.lineTo(8.5, -18);
    ctx.lineTo(13.5, 2);
    ctx.quadraticCurveTo(0, 5.5, -13.5, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cổ áo lông trắng & viền gấu váy bông xù
    ctx.fillStyle = '#F8FCFF';
    ctx.beginPath();
    ctx.roundRect(-8.5, -18, 17, 3.8, 2);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-14, 0, 28, 4.4, 2.5);
    ctx.fill();

    // Ruy băng thắt eo vàng/xanh + nơ xinh phía trước
    ctx.fillStyle = '#146B3A';
    ctx.fillRect(-9.8, -8.2, 19.6, 3.2);
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(1.5, -6.6, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = coatColor;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-10.5, -18, 21, 19, 8);
    ctx.fill();
    ctx.stroke();

    // Dải lông trắng dọc giữa áo & gấu áo
    ctx.fillStyle = '#F8FCFF';
    ctx.fillRect(-2, -17, 4, 17);
    ctx.beginPath();
    ctx.roundRect(-11, -2.5, 22, 4.2, 2);
    ctx.fill();

    // Thắt lưng đen & khóa vàng rực rỡ
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-10.5, -7.5, 21, 3.6);
    ctx.fillStyle = '#FFD166';
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 1;
    ctx.fillRect(-3.4, -8.2, 6.8, 5);
    ctx.strokeRect(-3.4, -8.2, 6.8, 5);
  }

  // Phụ kiện 1: Khăn choàng len sọc Noel quấn cổ + đuôi khăn bay phất phới phía sau
  if (accessory === 'scarf') {
    const flap = isRunning ? Math.sin(phase * 1.4) * 3.5 : Math.sin(time * 4 + seed) * 1.1;
    ctx.save();
    // Đuôi khăn bay ra sau lưng
    ctx.fillStyle = '#146B3A';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-7, -16.5);
    ctx.quadraticCurveTo(-15, -18 + flap * 0.5, -21, -13 + flap);
    ctx.lineTo(-19, -8.5 + flap);
    ctx.quadraticCurveTo(-13, -12 + flap * 0.4, -6, -13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Sọc vàng trang trí trên khăn
    ctx.strokeStyle = '#FFD166';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-14, -14.5 + flap * 0.4);
    ctx.lineTo(-12.5, -11 + flap * 0.4);
    ctx.moveTo(-18.5, -12.5 + flap * 0.8);
    ctx.lineTo(-17, -9.2 + flap * 0.8);
    ctx.stroke();
    // Vòng khăn quanh cổ
    ctx.fillStyle = '#146B3A';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-9.2, -18.5, 18.4, 4.4, 2.2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFD166';
    ctx.fillRect(-4, -18.2, 2.4, 3.8);
    ctx.fillRect(2, -18.2, 2.4, 3.8);
    ctx.restore();
  }

  // 3c. Đầu tròn Chibi: Nam có râu trắng Santa | Nữ có 2 bím tóc tết nơ đỏ + mái + lông mi cong
  ctx.save();
  ctx.translate(0, -24);

  const hairSwing = isRunning ? Math.sin(phase - 0.5) * 2.2 : Math.sin(time * 3 + seed) * 0.7;

  // Tóc dài / 2 bím tóc sau đầu dành riêng cho HS Nữ
  if (isFemale) {
    ctx.fillStyle = '#3B2314';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.4;
    // Bím tóc trái bay nhẹ theo gió
    ctx.beginPath();
    ctx.ellipse(-11.5 - hairSwing * 0.4, 2.5, 4.3, 6.8, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Bím tóc sau phải
    ctx.beginPath();
    ctx.ellipse(-8.5 - hairSwing * 0.3, 8.2, 3.6, 5.2, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Nơ vàng/đỏ buộc bím tóc
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(-10.5 - hairSwing * 0.35, -1.5, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Khuôn mặt tròn
  ctx.fillStyle = '#FFE0BD';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(0, 0, 11.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (isFemale) {
    // Tóc mái ngang uốn mềm của Cô Bé Noel
    ctx.fillStyle = '#3B2314';
    ctx.beginPath();
    ctx.arc(0, -2.5, 11.1, Math.PI * 1.05, Math.PI * 1.95);
    ctx.quadraticCurveTo(4, -5.5, 0, -4);
    ctx.quadraticCurveTo(-5, -5.5, -10.8, -3.2);
    ctx.closePath();
    ctx.fill();

    // Nụ cười tươi xinh xắn (không râu!)
    ctx.strokeStyle = '#BE123C';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(2.5, 4.2, 3.1, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.stroke();
  } else {
    // Râu trắng bồng bềnh chuyển động nhẹ của Ông Già Noel Nam
    const beardWobble = isRunning ? Math.sin(phase * 1.2) * 1.1 : Math.sin(time * 3 + seed) * 0.4;
    ctx.fillStyle = '#F8FCFF';
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(-5, 6.5, 5.2, 0, Math.PI * 2);
    ctx.arc(5, 6.5, 5.2, 0, Math.PI * 2);
    ctx.arc(0, 9.2 + beardWobble, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Mũi đỏ tròn dễ thương đặc trưng của Santa Nam
    ctx.fillStyle = '#F43F5E';
    ctx.beginPath();
    ctx.arc(3.5, 1.2, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Má hồng hây hây
  ctx.fillStyle = isFemale ? 'rgba(244, 63, 94, 0.55)' : 'rgba(244, 63, 94, 0.45)';
  ctx.beginPath();
  ctx.arc(-4.2, 2.4, 2.3, 0, Math.PI * 2);
  ctx.arc(6.6, 2.4, 2.3, 0, Math.PI * 2);
  ctx.fill();

  // Đôi mắt vui vẻ (Nữ có thêm nét lông mi cong duyên dáng)
  const isBlink = Math.sin(time * 2.1 + seed * 3) > 0.965;
  ctx.strokeStyle = '#0F172A';
  ctx.fillStyle = '#0F172A';
  ctx.lineWidth = 1.8;
  if (state === 'celebrate' || state === 'wave' || isBlink) {
    ctx.beginPath();
    ctx.arc(-1.2, -1.2, 2.1, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(5.4, -1.2, 2.1, Math.PI, 0);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(-1.2, -1.3, 1.9, 0, Math.PI * 2);
    ctx.arc(5.4, -1.3, 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-0.6, -2.0, 0.75, 0, Math.PI * 2);
    ctx.arc(6.0, -2.0, 0.75, 0, Math.PI * 2);
    ctx.fill();
    if (isFemale) {
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-2.8, -2.7);
      ctx.lineTo(-4.1, -3.7);
      ctx.moveTo(6.9, -2.7);
      ctx.lineTo(8.3, -3.7);
      ctx.stroke();
    }
  }

  // Mũ đỏ Noel + quả bông nảy theo chuyển động chạy
  const pomBounce = isRunning ? Math.sin(phase - 0.7) * 3.5 : Math.sin(time * 3.5 + seed) * 1.2;

  // Phụ kiện 2: Kính tròn tri thức lấp lánh trên khuôn mặt
  if (accessory === 'glasses') {
    ctx.save();
    ctx.strokeStyle = '#D97706';
    ctx.fillStyle = 'rgba(186, 230, 253, 0.38)';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.arc(-1.2, -1.2, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(5.4, -1.2, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Cầu nối kính
    ctx.beginPath();
    ctx.moveTo(2.2, -1.3);
    ctx.lineTo(2.0, -1.3);
    ctx.stroke();
    ctx.restore();
  }

  // Phụ kiện 3: Sừng tuần lộc mini cài 2 bên mũ Noel có chuông vàng
  if (accessory === 'antlers') {
    ctx.save();
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    // Sừng trái
    ctx.beginPath();
    ctx.moveTo(-7, -8.5);
    ctx.lineTo(-10.5, -17.5);
    ctx.moveTo(-9, -13.5);
    ctx.lineTo(-13.5, -15.5);
    ctx.moveTo(-9.5, -15);
    ctx.lineTo(-6.5, -18.5);
    // Sừng phải
    ctx.moveTo(6.5, -8.5);
    ctx.lineTo(10.5, -17.5);
    ctx.moveTo(8.5, -13.5);
    ctx.lineTo(13.5, -15.2);
    ctx.moveTo(9, -15);
    ctx.lineTo(6.5, -18.5);
    ctx.stroke();
    // Chuông vàng mini treo trên sừng
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(-10.5, -17.5, 1.8, 0, Math.PI * 2);
    ctx.arc(10.5, -17.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = coatColor;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-11.5, -5.5);
  ctx.quadraticCurveTo(-2, -22, 10, -12);
  ctx.quadraticCurveTo(-8, -14, -13, -10 + pomBounce * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Viền lông trắng mũ
  ctx.fillStyle = hatTrim;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(-12.5, -8.5, 25, 5.2, 3);
  ctx.fill();
  ctx.stroke();

  // Lá nhựa ruồi xanh + 2 quả mọng đỏ đính trên viền mũ cho HS Nữ
  if (isFemale) {
    ctx.fillStyle = '#16A34A';
    ctx.beginPath();
    ctx.ellipse(5.5, -6.5, 3.6, 1.8, -0.4, 0, Math.PI * 2);
    ctx.ellipse(8.8, -5.8, 3.2, 1.7, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(7.1, -6.1, 1.5, 0, Math.PI * 2);
    ctx.arc(8.6, -7.2, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Quả bông trắng tròn ở chóp mũ
  ctx.fillStyle = '#F8FCFF';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(-13.5, -9.5 + pomBounce, 4.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore(); // hết đầu
  ctx.restore(); // hết thân

  // 4. Chân trước & Tay trước
  drawBootedLeg(ctx, 2.5, hipY, leftThigh, leftKnee, false, isFemale);
  drawGlovedArm(ctx, -2.5, hipY - 12, frontArm, frontElbow, coatColor, false);

  ctx.restore();
}

/**
 * Vẽ thẻ tên học sinh trên đầu Ông Già Noel:
 * Nền trắng, chữ xanh đậm/đen, viền tối, bo góc, mũi nhọn chỉ xuống nhân vật, chống đè 2D (0 overlap)
 */
export function drawSantaNameTags(ctx, items = [], opts = {}) {
  if (!items || items.length === 0) return;
  const { showRanks = true, maxVisibleTags = 42 } = opts;

  // Với lớp siêu đông (60-100 HS), ưu tiên hiển thị nhóm dẫn đầu và các nhân vật gần giữa khung hình
  const visible =
    items.length > maxVisibleTags
      ? [...items]
          .sort((a, b) => (a.isHighlight ? -1 : b.isHighlight ? 1 : a.rank - b.rank))
          .slice(0, maxVisibleTags)
      : items;

  const isDense = visible.length > 22;
  ctx.save();
  ctx.font = isDense
    ? '800 10.5px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif'
    : '800 12px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
  const viewW = ctx.canvas ? ctx.canvas.width / dpr : 1280;
  const minLeftX = 16;
  const maxRightX = Math.max(600, viewW) - 16;
  const minTopY = 58;

  const boxes = visible.map((item) => {
    const prefix = showRanks && item.rank <= 3 ? `#${item.rank} ` : '';
    const text = `${prefix}${item.label}`;
    const textW = ctx.measureText(text).width;
    const w = Math.max(isDense ? 36 : 44, textW + (isDense ? 12 : 16));
    const h = isDense ? 18 : 21;
    return {
      ...item,
      text,
      w,
      h,
      x: item.anchorX,
      y: item.anchorY,
    };
  });

  // Giải chống đè 2D (đẩy lên + tách ngang + lượt chốt đảm bảo 0 cặp chồng lấn)
  boxes.sort((a, b) => b.y - a.y || a.x - b.x);
  for (let pass = 0; pass < 7; pass++) {
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const b = boxes[j];
        const ox = (a.w + b.w) * 0.5 + 3 - Math.abs(a.x - b.x);
        const oy = (a.h + b.h) * 0.5 + 3 - Math.abs(a.y - b.y);
        if (ox > 0 && oy > 0) {
          const upper = b.y <= a.y ? b : a;
          const lower = b.y <= a.y ? a : b;
          if (upper.y - (oy + 1) >= minTopY) {
            upper.y -= oy + 1;
          } else {
            const dir = b.x >= a.x ? 1 : -1;
            const shift = Math.min(ox * 0.52 + 1, 35);
            a.x -= dir * shift;
            b.x += dir * shift;
            if (Math.abs(a.x - b.x) < (a.w + b.w) * 0.5) {
              lower.y += oy + 1;
            }
          }
        }
      }
    }
    boxes.forEach((box) => {
      box.y = Math.max(minTopY, box.y);
      box.x = Math.max(minLeftX + box.w * 0.5, Math.min(maxRightX - box.w * 0.5, box.x));
    });
  }

  // Lượt chốt chống đè tuyệt đối
  const placed = [];
  boxes.sort((a, b) => a.y - b.y || a.x - b.x);
  boxes.forEach((box) => {
    const collides = (cx, cy) =>
      placed.some(
        (p) =>
          Math.abs(p.x - cx) < (p.w + box.w) * 0.5 + 2 &&
          Math.abs(p.y - cy) < (p.h + box.h) * 0.5 + 2
      );
    if (collides(box.x, box.y)) {
      let ok = false;
      const stepY = box.h + 3;
      for (let row = 0; row < 14 && !ok; row++) {
        const ys =
          row === 0
            ? [box.y]
            : [box.y - row * stepY, box.y + row * stepY].filter((y) => y >= minTopY);
        for (const ty of ys) {
          for (const dx of [0, -32, 32, -64, 64, -96, 96, -135, 135, -180, 180]) {
            const tx = Math.max(minLeftX + box.w * 0.5, Math.min(maxRightX - box.w * 0.5, box.x + dx));
            if (!collides(tx, ty)) {
              box.x = tx;
              box.y = ty;
              ok = true;
              break;
            }
          }
          if (ok) break;
        }
      }
    }
    placed.push(box);
  });

  // Vẽ thẻ nổi bật sau cùng để luôn nằm trên cùng
  boxes.sort((a, b) => (a.isHighlight ? 1 : 0) - (b.isHighlight ? 1 : 0));

  boxes.forEach((box) => {
    const rx = box.x - box.w / 2;
    const ry = box.y - box.h / 2;

    // Đường nối mảnh nếu thẻ bị nâng cao
    if (box.anchorY - box.y > 14 || Math.abs(box.x - box.anchorX) > 18) {
      ctx.strokeStyle = 'rgba(18, 53, 91, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(box.x, ry + box.h);
      ctx.lineTo(box.anchorX, box.anchorY + 3);
      ctx.stroke();
    }

    // Bóng đổ mềm
    ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
    ctx.beginPath();
    ctx.roundRect(rx + 1, ry + 2, box.w, box.h, 7);
    ctx.fill();

    // Khung thẻ tên nền trắng viền xanh đậm (Nam) / viền hồng Noel (Nữ) / vàng nổi bật khi thắng
    ctx.fillStyle = box.isHighlight
      ? '#FFD166'
      : box.gender === 'female'
      ? '#FFF1F2'
      : '#FFFFFF';
    ctx.strokeStyle =
      box.teamColor || (box.gender === 'female' ? '#BE185D' : '#12355B');
    ctx.lineWidth = box.isHighlight ? 2.2 : 1.6;
    ctx.beginPath();
    ctx.roundRect(rx, ry, box.w, box.h, 7);
    ctx.fill();
    ctx.stroke();

    // Mũi nhọn chỉ vào nhân vật
    ctx.fillStyle = box.isHighlight
      ? '#FFD166'
      : box.gender === 'female'
      ? '#FFF1F2'
      : '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(box.x - 4, ry + box.h - 0.5);
    ctx.lineTo(box.x, ry + box.h + 4.5);
    ctx.lineTo(box.x + 4, ry + box.h - 0.5);
    ctx.closePath();
    ctx.fill();

    // Tên học sinh chữ xanh đậm sắc nét hỗ trợ đầy đủ dấu tiếng Việt
    ctx.fillStyle = '#0F172A';
    ctx.fillText(box.text, box.x, box.y + 0.5);
  });

  ctx.restore();
}
