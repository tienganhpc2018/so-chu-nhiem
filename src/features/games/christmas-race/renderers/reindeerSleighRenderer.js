// Bộ vẽ Xe Trượt Tuyết Giáng Sinh (Đỏ viền Vàng) & 2 Chú Tuần Lộc Hoạt Hình
// Tuần lộc có đủ hoạt ảnh: chớp mắt, vẫy đuôi, lắc đầu, giậm chân, chạy kéo xe, nhảy vui mừng

const OUTLINE = '#1E293B';

function drawAnimatedReindeer(ctx, x, y, time, opts = {}) {
  const {
    isPulling = false,
    isCelebrating = false,
    isNight = false,
    seed = 0,
    hasRedNose = true,
  } = opts;

  const gallop = isPulling ? time * 12 + seed : 0;
  const bounceY = isPulling
    ? -Math.abs(Math.sin(gallop)) * 7
    : isCelebrating
    ? -Math.abs(Math.sin(time * 8 + seed)) * 10
    : 0;
  const hoofStomp = !isPulling && Math.sin(time * 3.2 + seed) > 0.72 ? -5 : 0;
  const headNod = Math.sin(time * (isPulling ? 8 : 2.6) + seed) * 0.08;
  const tailWag = Math.sin(time * (isPulling ? 14 : 6.5) + seed) * 0.45;
  const isBlink = Math.sin(time * 1.9 + seed * 2) > 0.96;

  ctx.save();
  ctx.translate(x, y + bounceY);

  // Bóng dưới tuyết
  ctx.fillStyle = 'rgba(18, 53, 91, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 2 - bounceY, 24, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // 4 chân tuần lộc (chạy phi nước đại hoặc giậm chân chờ)
  const legAngles = isPulling
    ? [Math.sin(gallop) * 0.65, -Math.sin(gallop) * 0.55, -Math.sin(gallop) * 0.65, Math.sin(gallop) * 0.55]
    : [0, 0.05, 0, hoofStomp * 0.06];
  const legXs = [-14, -8, 10, 16];

  legXs.forEach((lx, i) => {
    ctx.save();
    ctx.translate(lx, -18 + (i === 3 ? hoofStomp : 0));
    ctx.rotate(legAngles[i]);
    ctx.strokeStyle = i % 2 === 0 ? '#78350F' : '#92400E';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 17);
    ctx.stroke();
    // Móng guốc đen
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-3, 14.5, 6, 4);
    ctx.restore();
  });

  // Đuôi trắng nhỏ vẫy vui nhộn
  ctx.save();
  ctx.translate(-22, -26);
  ctx.rotate(-0.4 + tailWag);
  ctx.fillStyle = '#FEF3C7';
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(-4, 0, 6, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Thân tuần lộc nâu ấm áp
  ctx.fillStyle = '#A16207';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, -24, 22, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Bụng kem mềm
  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.ellipse(2, -20, 13, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Vòng cổ đỏ gắn chuông vàng lấp lánh
  ctx.strokeStyle = '#D62839';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(12, -32);
  ctx.lineTo(20, -22);
  ctx.stroke();
  ctx.fillStyle = '#FFD166';
  ctx.strokeStyle = '#92400E';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(19, -23, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cổ & Đầu tuần lộc lắc lư dễ thương
  ctx.save();
  ctx.translate(16, -32);
  ctx.rotate(headNod);

  // Cổ
  ctx.fillStyle = '#A16207';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-5, -14, 11, 18, 5);
  ctx.fill();
  ctx.stroke();

  // Sừng tuần lộc phân nhánh
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-2, -22);
  ctx.lineTo(-9, -35);
  ctx.moveTo(-5, -28);
  ctx.lineTo(-1, -33);
  ctx.moveTo(3, -22);
  ctx.lineTo(7, -36);
  ctx.moveTo(5, -29);
  ctx.lineTo(11, -32);
  ctx.stroke();

  // Tai tuần lộc
  ctx.fillStyle = '#92400E';
  ctx.beginPath();
  ctx.ellipse(-7, -18, 5.5, 3, -0.4, 0, Math.PI * 2);
  ctx.fill();

  // Đầu + Mõm
  ctx.fillStyle = '#B45309';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(4, -15, 11.5, 8.5, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Mắt chớp
  if (isBlink) {
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(3, -17);
    ctx.lineTo(8, -17);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(5.5, -17, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(6.2, -17.8, 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mũi đỏ Rudolph phát sáng lung linh
  if (hasRedNose) {
    if (isNight || isPulling) {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
      ctx.beginPath();
      ctx.arc(16, -13.5, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#EF4444';
    ctx.strokeStyle = '#991B1B';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(15.5, -13.5, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = '#451A03';
    ctx.beginPath();
    ctx.arc(15.5, -13.5, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  ctx.restore();
}

/**
 * Vẽ trọn bộ Xe Trượt Tuyết màu đỏ viền vàng + dây cương + 2 chú tuần lộc đứng chờ / kéo xe
 */
export function drawChristmasSleighAndReindeer(ctx, screenX, groundY, time, opts = {}) {
  const {
    bounce = 0,
    isPulling = false,
    isCelebrating = false,
    isNight = false,
  } = opts;

  const bounceOffset = Math.sin(bounce * Math.PI * 3) * bounce * 7;

  ctx.save();
  ctx.translate(screenX, groundY);

  // 1. Dây cương vàng nối từ xe tới 2 chú tuần lộc phía trước
  ctx.strokeStyle = '#FFD166';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(42, -24 + bounceOffset);
  ctx.quadraticCurveTo(82, -14, 118, -26);
  ctx.moveTo(42, -28 + bounceOffset);
  ctx.quadraticCurveTo(105, -22, 168, -28);
  ctx.stroke();

  // 2. Hai chú tuần lộc phía trước xe (chú dẫn đầu mũi đỏ Rudolph)
  drawAnimatedReindeer(ctx, 112, 4, time, {
    isPulling,
    isCelebrating,
    isNight,
    seed: 1.4,
    hasRedNose: false,
  });
  drawAnimatedReindeer(ctx, 166, 9, time, {
    isPulling,
    isCelebrating,
    isNight,
    seed: 0,
    hasRedNose: true,
  });

  // 3. Xe trượt tuyết Đỏ viền Vàng sang trọng
  ctx.save();
  ctx.translate(0, bounceOffset);

  // Bóng xe trên tuyết
  ctx.fillStyle = 'rgba(18, 53, 91, 0.28)';
  ctx.beginPath();
  ctx.ellipse(-6, 4 - bounceOffset, 62, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Thanh trượt cong màu vàng kim loại
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-62, -2);
  ctx.lineTo(44, -2);
  ctx.quadraticCurveTo(64, -2, 62, -20);
  ctx.quadraticCurveTo(60, -28, 50, -24);
  ctx.stroke();

  ctx.strokeStyle = '#FFD166';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Thanh chống nâng gầm xe
  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-38, -2);
  ctx.lineTo(-34, -18);
  ctx.moveTo(22, -2);
  ctx.lineTo(24, -18);
  ctx.stroke();

  // Hộp quà xếp phía sau thùng xe
  ctx.fillStyle = '#146B3A';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.fillRect(-52, -48, 22, 22);
  ctx.strokeRect(-52, -48, 22, 22);
  ctx.fillStyle = '#FFD166';
  ctx.fillRect(-43, -48, 4, 22);
  ctx.fillRect(-52, -39, 22, 4);

  ctx.fillStyle = '#2563EB';
  ctx.fillRect(-35, -42, 16, 16);
  ctx.strokeRect(-35, -42, 16, 16);
  ctx.fillStyle = '#F8FCFF';
  ctx.fillRect(-29, -42, 3.5, 16);

  // Thân xe trượt tuyết màu Đỏ Giáng Sinh viền Vàng
  const bodyGrad = ctx.createLinearGradient(0, -48, 0, -10);
  bodyGrad.addColorStop(0, '#EF4444');
  bodyGrad.addColorStop(0.55, '#D62839');
  bodyGrad.addColorStop(1, '#991B1B');

  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#FFD166';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-58, -36);
  ctx.quadraticCurveTo(-56, -12, -34, -12);
  ctx.lineTo(32, -12);
  ctx.quadraticCurveTo(50, -14, 52, -34);
  ctx.quadraticCurveTo(38, -34, 28, -24);
  ctx.lineTo(-24, -24);
  ctx.quadraticCurveTo(-40, -44, -58, -36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Họa tiết sao vàng trang trí bên hông xe
  ctx.fillStyle = '#FFD166';
  ctx.beginPath();
  ctx.arc(-8, -18, 3, 0, Math.PI * 2);
  ctx.arc(8, -18, 3, 0, Math.PI * 2);
  ctx.arc(24, -18, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}
