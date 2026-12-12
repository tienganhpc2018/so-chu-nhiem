// 6-Layer Christmas Parallax Scenery Renderer + 4K 2D Digital Painting Background Loader
// Hỗ trợ trọn vẹn 2 chủ đề với bộ tranh 2D Digital Painting sắc nét + dự phòng vector 6 lớp:
//   - THEME 01: CHRISTMAS DAY (/games/christmas-race/backgrounds/day-bg.jpg)
//   - THEME 02: CHRISTMAS NIGHT (/games/christmas-race/backgrounds/night-bg.jpg)

const bgImageCache = {
  day: { img: null, loaded: false, requested: false },
  night: { img: null, loaded: false, requested: false },
};

const BG_PATHS = {
  day: '/games/christmas-race/backgrounds/day-bg.jpg',
  night: '/games/christmas-race/backgrounds/night-bg.jpg',
};

function getThemePaintingImage(themeKey = 'day') {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return null;
  const key = themeKey === 'night' ? 'night' : 'day';
  const entry = bgImageCache[key];
  if (!entry.requested) {
    entry.requested = true;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      entry.loaded = true;
    };
    img.src = BG_PATHS[key];
    entry.img = img;
  }
  return entry.loaded && entry.img && entry.img.naturalWidth > 0 ? entry.img : null;
}

/**
 * Vẽ tranh 2D Digital Painting cuộn mượt liền mạch bằng kỹ thuật lặp gương đối xứng (mirrored seamless parallax)
 * đảm bảo không bao giờ lộ đường nối ngay cả với cuộc đua dài 300 giây!
 */
function drawMirroredPaintingBackdrop(ctx, img, w, h, cameraX, parallax = 0.36) {
  const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  const drawH = h;
  const drawW = Math.max(w, Math.round(drawH * aspect));
  const scrollX = cameraX * parallax;
  const startTile = Math.floor(scrollX / drawW) - 1;
  const endTile = Math.ceil((scrollX + w) / drawW) + 1;

  for (let tile = startTile; tile <= endTile; tile++) {
    const screenX = Math.floor(tile * drawW - scrollX);
    const isMirrored = Math.abs(tile) % 2 === 1;
    ctx.save();
    if (isMirrored) {
      ctx.translate(screenX + drawW, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0, drawW + 1, drawH);
    } else {
      ctx.drawImage(img, screenX, 0, drawW + 1, drawH);
    }
    ctx.restore();
  }
}

export function createSnowPool(count = 110, width = 1280, height = 720) {
  return Array.from({ length: count }, (_, i) => ({
    x: (i * 97) % width,
    y: (i * 53) % height,
    r: 1.4 + (i % 4) * 0.9,
    vy: 26 + (i % 5) * 12,
    vx: -10 - (i % 4) * 7,
    phase: i * 0.7,
    alpha: 0.45 + (i % 5) * 0.11,
  }));
}

function drawPineTree(ctx, x, baseY, scale, isNight, seed = 0) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(scale, scale);

  // Thân cây nâu
  ctx.fillStyle = '#5C3A21';
  ctx.fillRect(-5, -16, 10, 18);

  // 3 tầng tán lá thông xanh phủ tuyết trắng
  const tiers = [
    { y: -14, w: 34, h: 28 },
    { y: -34, w: 27, h: 26 },
    { y: -52, w: 19, h: 24 },
  ];

  tiers.forEach((tier) => {
    ctx.fillStyle = isNight ? '#0E4F2B' : '#146B3A';
    ctx.beginPath();
    ctx.moveTo(0, tier.y - tier.h);
    ctx.lineTo(-tier.w, tier.y);
    ctx.lineTo(tier.w, tier.y);
    ctx.closePath();
    ctx.fill();

    // Lớp tuyết đọng trên đầu tán
    ctx.fillStyle = '#F8FCFF';
    ctx.beginPath();
    ctx.moveTo(0, tier.y - tier.h);
    ctx.lineTo(-tier.w * 0.42, tier.y - tier.h * 0.55);
    ctx.quadraticCurveTo(0, tier.y - tier.h * 0.45, tier.w * 0.42, tier.y - tier.h * 0.55);
    ctx.closePath();
    ctx.fill();
  });

  // Đèn Giáng sinh lấp lánh trên cây thông vào ban đêm
  if (isNight) {
    const lightColors = ['#FFD166', '#EF4444', '#38BDF8', '#4ADE80'];
    const lights = [
      [-12, -20], [10, -22], [0, -32], [-9, -40], [8, -44], [0, -58],
    ];
    lights.forEach(([lx, ly], i) => {
      ctx.fillStyle = lightColors[(i + seed) % lightColors.length];
      ctx.beginPath();
      ctx.arc(lx, ly, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  ctx.restore();
}

function drawWoodenChalet(ctx, x, baseY, isNight, time, seed = 0) {
  ctx.save();
  ctx.translate(x, baseY);

  // Ống khói + khói trắng bay nhẹ
  ctx.fillStyle = '#7C2D12';
  ctx.fillRect(22, -84, 14, 28);
  for (let i = 0; i < 3; i++) {
    const p = (time * 0.45 + i * 0.33 + seed * 0.2) % 1;
    ctx.fillStyle = `rgba(248, 252, 255, ${(1 - p) * 0.55})`;
    ctx.beginPath();
    ctx.arc(29 + p * 18, -88 - p * 34, 5 + p * 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Thân nhà gỗ ấm áp
  ctx.fillStyle = isNight ? '#5C341E' : '#9A5B32';
  ctx.strokeStyle = '#3B1F0E';
  ctx.lineWidth = 2;
  ctx.fillRect(-46, -52, 92, 52);
  ctx.strokeRect(-46, -52, 92, 52);

  // Mái dốc phủ tuyết dày
  ctx.fillStyle = '#B91C1C';
  ctx.beginPath();
  ctx.moveTo(-56, -50);
  ctx.lineTo(0, -90);
  ctx.lineTo(56, -50);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F8FCFF';
  ctx.beginPath();
  ctx.moveTo(-58, -49);
  ctx.lineTo(0, -92);
  ctx.lineTo(58, -49);
  ctx.lineTo(50, -44);
  ctx.lineTo(0, -80);
  ctx.lineTo(-50, -44);
  ctx.closePath();
  ctx.fill();

  // Cửa gỗ & vòng nguyệt quế Giáng sinh
  ctx.fillStyle = '#451A03';
  ctx.beginPath();
  ctx.roundRect(-10, -32, 20, 32, [6, 6, 0, 0]);
  ctx.fill();
  ctx.strokeStyle = '#146B3A';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -20, 5, 0, Math.PI * 2);
  ctx.stroke();

  // Cửa sổ phát sáng vàng ấm áp
  const winGlow = isNight ? '#FDE047' : '#FEF3C7';
  [-32, 18].forEach((wx) => {
    if (isNight) {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.22)';
      ctx.beginPath();
      ctx.arc(wx + 8, -28, 18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = winGlow;
    ctx.strokeStyle = '#451A03';
    ctx.lineWidth = 1.6;
    ctx.fillRect(wx, -36, 16, 16);
    ctx.strokeRect(wx, -36, 16, 16);
    ctx.beginPath();
    ctx.moveTo(wx + 8, -36);
    ctx.lineTo(wx + 8, -20);
    ctx.moveTo(wx, -28);
    ctx.lineTo(wx + 16, -28);
    ctx.stroke();
  });

  ctx.restore();
}

function drawSnowman(ctx, x, baseY, scale = 1) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(scale, scale);

  ctx.fillStyle = '#F8FCFF';
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, -12, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -31, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Khăn quàng đỏ & mũi cà rốt
  ctx.fillStyle = '#D62839';
  ctx.fillRect(-10, -24, 20, 4.5);
  ctx.fillRect(4, -22, 4.5, 11);

  ctx.fillStyle = '#F97316';
  ctx.beginPath();
  ctx.moveTo(2, -31);
  ctx.lineTo(12, -29);
  ctx.lineTo(2, -28);
  ctx.closePath();
  ctx.fill();

  // Mắt & mũ chóp đen
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(-3, -34, 1.5, 0, Math.PI * 2);
  ctx.arc(3, -34, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-9, -41, 18, 3);
  ctx.fillRect(-6, -50, 12, 10);

  ctx.restore();
}

function drawCandyCane(ctx, x, baseY, scale = 1) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(scale, scale);

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -34);
  ctx.arc(8, -34, 8, Math.PI, 0, false);
  ctx.stroke();

  ctx.strokeStyle = '#D62839';
  ctx.lineWidth = 7.6;
  ctx.setLineDash([6, 6]);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.restore();
}

function drawStreetLamp(ctx, x, baseY, isNight) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(-2.5, -62, 5, 62);
  ctx.fillRect(-7, -64, 14, 4);

  if (isNight) {
    const glow = ctx.createRadialGradient(0, -68, 3, 0, -68, 42);
    glow.addColorStop(0, 'rgba(255, 209, 102, 0.72)');
    glow.addColorStop(1, 'rgba(255, 209, 102, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -68, 42, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = isNight ? '#FEF08A' : '#E2E8F0';
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-6, -76, 12, 13, 4);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/**
 * Vẽ 5 lớp nền Parallax (Layer 1..5) phía sau nhân vật + vạch xuất phát & vạch đích
 */
export function renderChristmasBackground(ctx, w, h, cameraX, time, opts = {}) {
  const {
    theme = 'day',
    startX = 240,
    finishX = 2400,
  } = opts;
  const isNight = theme === 'night';
  const trackTopY = h * 0.62;
  const trackBottomY = h * 0.94;

  // Ưu tiên vẽ bộ tranh minh họa 2D Digital Painting 4K (Ban ngày / Đêm Giáng sinh)
  const painting = getThemePaintingImage(theme);
  if (painting) {
    drawMirroredPaintingBackdrop(ctx, painting, w, h, cameraX, 0.36);

    // Lớp phủ mờ nhẹ mặt đường tuyết để thẻ tên và nhân vật nổi bật rõ nét trên TV lớp học
    const sheen = ctx.createLinearGradient(0, trackTopY - 12, 0, h);
    if (isNight) {
      sheen.addColorStop(0, 'rgba(226, 232, 240, 0.05)');
      sheen.addColorStop(0.22, 'rgba(226, 232, 240, 0.22)');
      sheen.addColorStop(1, 'rgba(148, 163, 184, 0.28)');
    } else {
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.05)');
      sheen.addColorStop(0.22, 'rgba(255, 255, 255, 0.24)');
      sheen.addColorStop(1, 'rgba(219, 234, 254, 0.26)');
    }
    ctx.fillStyle = sheen;
    ctx.fillRect(0, trackTopY - 12, w, h - trackTopY + 12);

    // Đường kẻ nhẹ đánh dấu làn đường chạy
    ctx.strokeStyle = isNight ? 'rgba(255, 255, 255, 0.26)' : 'rgba(59, 130, 246, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, trackTopY + 2);
    ctx.lineTo(w, trackTopY + 2);
    ctx.stroke();

    // Vạch xuất phát caro đen trắng (Start Line)
    const startScreenX = startX - cameraX;
    if (startScreenX > -60 && startScreenX < w + 60) {
      drawCheckerLine(ctx, startScreenX + 26, trackTopY + 6, trackBottomY - trackTopY - 8, 'START');
    }

    // Vạch đích caro đen trắng + Cổng Kẹo Gậy Giáng Sinh (Finish Line)
    const finishScreenX = finishX - cameraX;
    if (finishScreenX > -120 && finishScreenX < w + 120) {
      drawCheckerLine(ctx, finishScreenX, trackTopY + 6, trackBottomY - trackTopY - 8, 'FINISH');
      drawCandyCane(ctx, finishScreenX - 6, trackTopY + 10, 1.35);
      drawCandyCane(ctx, finishScreenX - 6, trackBottomY - 6, 1.25);
    }
    return;
  }

  // ===== DỰ PHÒNG VECTOR 6 LỚP KHI ẢNH ĐANG TẢI =====
  // ===== LAYER 1: SKY (0.05x) =====
  const skyGrad = ctx.createLinearGradient(0, 0, 0, trackTopY);
  if (isNight) {
    skyGrad.addColorStop(0, '#091B33');
    skyGrad.addColorStop(0.55, '#12355B');
    skyGrad.addColorStop(1, '#1E4E79');
  } else {
    skyGrad.addColorStop(0, '#7DD3FC');
    skyGrad.addColorStop(0.6, '#BDEBFF');
    skyGrad.addColorStop(1, '#E0F7FF');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, trackTopY + 12);

  if (isNight) {
    // Cực quang xanh ngọc dịu nhẹ
    ctx.save();
    const auroraGrad = ctx.createLinearGradient(0, 20, w, trackTopY * 0.65);
    auroraGrad.addColorStop(0, 'rgba(52, 211, 153, 0.04)');
    auroraGrad.addColorStop(0.45, 'rgba(56, 189, 248, 0.16)');
    auroraGrad.addColorStop(0.8, 'rgba(16, 185, 129, 0.12)');
    auroraGrad.addColorStop(1, 'rgba(52, 211, 153, 0.02)');
    ctx.fillStyle = auroraGrad;
    ctx.beginPath();
    ctx.moveTo(0, 50);
    for (let x = 0; x <= w; x += 60) {
      const y = 78 + Math.sin(x * 0.008 + time * 0.7) * 24;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, trackTopY * 0.52);
    ctx.lineTo(0, trackTopY * 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Mặt trăng sáng & sao lấp lánh
    ctx.fillStyle = '#FEF9C3';
    ctx.beginPath();
    ctx.arc(w * 0.84, h * 0.14, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(254, 249, 195, 0.22)';
    ctx.beginPath();
    ctx.arc(w * 0.84, h * 0.14, 46, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 42; i++) {
      const sx = ((i * 173 - cameraX * 0.03) % w + w) % w;
      const sy = 18 + ((i * 59) % Math.max(80, Math.floor(trackTopY * 0.68)));
      const tw = 0.4 + Math.abs(Math.sin(time * 2.2 + i)) * 0.6;
      ctx.fillStyle = `rgba(255, 255, 255, ${tw})`;
      ctx.beginPath();
      ctx.arc(sx, sy, (i % 3 === 0 ? 2 : 1.2), 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Mặt trời ấm áp + mây trắng bồng bềnh ban ngày
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(w * 0.84, h * 0.14, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 209, 102, 0.28)';
    ctx.beginPath();
    ctx.arc(w * 0.84, h * 0.14, 54, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 6; i++) {
      const cx = (((i * 290 - cameraX * 0.05 - time * 8) % (w + 260)) + (w + 260)) % (w + 260) - 130;
      const cy = 54 + (i % 3) * 34;
      ctx.fillStyle = 'rgba(248, 252, 255, 0.88)';
      ctx.beginPath();
      ctx.arc(cx, cy, 24, 0, Math.PI * 2);
      ctx.arc(cx + 22, cy - 8, 28, 0, Math.PI * 2);
      ctx.arc(cx + 48, cy, 22, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ===== LAYER 2: SNOW MOUNTAINS (0.18x) =====
  const mPeriod = 520;
  const mOffset = ((cameraX * 0.18) % mPeriod + mPeriod) % mPeriod;
  for (let mx = -mPeriod; mx <= w + mPeriod; mx += mPeriod) {
    const x = mx - mOffset;
    ctx.fillStyle = isNight ? '#1E3A5F' : '#93C5FD';
    ctx.beginPath();
    ctx.moveTo(x, trackTopY);
    ctx.lineTo(x + 170, trackTopY - 175);
    ctx.lineTo(x + 340, trackTopY);
    ctx.closePath();
    ctx.fill();

    // Đỉnh tuyết trắng
    ctx.fillStyle = isNight ? '#CBD5E1' : '#F8FCFF';
    ctx.beginPath();
    ctx.moveTo(x + 170, trackTopY - 175);
    ctx.lineTo(x + 122, trackTopY - 125);
    ctx.lineTo(x + 150, trackTopY - 115);
    ctx.lineTo(x + 172, trackTopY - 130);
    ctx.lineTo(x + 216, trackTopY - 124);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = isNight ? '#162D4C' : '#BFDBFE';
    ctx.beginPath();
    ctx.moveTo(x + 220, trackTopY);
    ctx.lineTo(x + 390, trackTopY - 135);
    ctx.lineTo(x + 560, trackTopY);
    ctx.closePath();
    ctx.fill();
  }

  // ===== LAYER 3: PINE FOREST (0.38x) =====
  const fPeriod = 140;
  const fOffset = ((cameraX * 0.38) % fPeriod + fPeriod) % fPeriod;
  for (let idx = -1; idx <= Math.ceil(w / fPeriod) + 2; idx++) {
    const fx = idx * fPeriod - fOffset;
    const worldTile = Math.floor((cameraX * 0.38 + fx) / fPeriod);
    const scale = 0.72 + (Math.abs(worldTile) % 3) * 0.18;
    drawPineTree(ctx, fx, trackTopY + 4, scale, isNight, Math.abs(worldTile));
  }

  // ===== LAYER 4: CHRISTMAS VILLAGE (0.65x) =====
  const vPeriod = 360;
  const vOffset = ((cameraX * 0.65) % vPeriod + vPeriod) % vPeriod;
  for (let idx = -1; idx <= Math.ceil(w / vPeriod) + 2; idx++) {
    const vx = idx * vPeriod - vOffset;
    const worldTile = Math.floor((cameraX * 0.65 + vx) / vPeriod);
    drawWoodenChalet(ctx, vx + 90, trackTopY + 8, isNight, time, Math.abs(worldTile));
    drawStreetLamp(ctx, vx + 195, trackTopY + 8, isNight);
    if (Math.abs(worldTile) % 2 === 0) {
      drawSnowman(ctx, vx + 255, trackTopY + 12, 0.85);
    } else {
      drawCandyCane(ctx, vx + 255, trackTopY + 12, 0.9);
    }
  }

  // ===== LAYER 5: WIDE BRIGHT SNOW TRACK (1.00x) =====
  const trackGrad = ctx.createLinearGradient(0, trackTopY, 0, h);
  if (isNight) {
    trackGrad.addColorStop(0, '#CBD5E1');
    trackGrad.addColorStop(0.25, '#E2E8F0');
    trackGrad.addColorStop(1, '#94A3B8');
  } else {
    trackGrad.addColorStop(0, '#FFFFFF');
    trackGrad.addColorStop(0.35, '#F8FCFF');
    trackGrad.addColorStop(1, '#DBEAFE');
  }
  ctx.fillStyle = trackGrad;
  ctx.fillRect(0, trackTopY, w, h - trackTopY);

  // Rào gỗ / vạch kẻ làn nhẹ giúp nhận diện chiều sâu đường đua
  ctx.strokeStyle = isNight ? 'rgba(18, 53, 91, 0.25)' : 'rgba(59, 130, 246, 0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, trackTopY + 2);
  ctx.lineTo(w, trackTopY + 2);
  ctx.stroke();

  // Vạch xuất phát caro đen trắng (Start Line)
  const startScreenX = startX - cameraX;
  if (startScreenX > -60 && startScreenX < w + 60) {
    drawCheckerLine(ctx, startScreenX + 26, trackTopY + 6, trackBottomY - trackTopY - 8, 'START');
  }

  // Vạch đích caro đen trắng + Cổng Kẹo Gậy Giáng Sinh (Finish Line)
  const finishScreenX = finishX - cameraX;
  if (finishScreenX > -120 && finishScreenX < w + 120) {
    drawCheckerLine(ctx, finishScreenX, trackTopY + 6, trackBottomY - trackTopY - 8, 'FINISH');
    drawCandyCane(ctx, finishScreenX - 6, trackTopY + 10, 1.35);
    drawCandyCane(ctx, finishScreenX - 6, trackBottomY - 6, 1.25);
  }
}

function drawCheckerLine(ctx, x, topY, height, label) {
  const cell = 11;
  const rows = Math.ceil(height / cell);
  ctx.save();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < 2; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#0F172A' : '#FFFFFF';
      ctx.fillRect(x + c * cell, topY + r * cell, cell, Math.min(cell, height - r * cell));
    }
  }
  // Cờ banner nhỏ phía trên vạch
  ctx.fillStyle = label === 'FINISH' ? '#D62839' : '#146B3A';
  ctx.strokeStyle = '#FFD166';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - 24, topY - 28, 70, 22, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 11, topY - 17);
  ctx.restore();
}

/**
 * LAYER 6: Foreground Decorations (1.22x) + Snow Particles + Confetti + Sparkles
 */
export function renderChristmasForeground(ctx, w, h, cameraX, dt, time, opts = {}) {
  const {
    snowPool = [],
    snowEnabled = true,
    reducedMotion = false,
    snowPuffs = [],
    sparkles = [],
    confetti = [],
    trackTopY = h * 0.56,
    trackBottomY = h * 0.94,
  } = opts;

  // Bụi tuyết nhỏ bắn dưới chân Santa
  snowPuffs.forEach((p) => {
    const px = p.x - cameraX;
    if (px < -20 || px > w + 20) return;
    const py = trackTopY + 28 + p.laneNorm * (trackBottomY - trackTopY - 46);
    ctx.fillStyle = `rgba(248, 252, 255, ${Math.max(0, p.alpha)})`;
    ctx.beginPath();
    ctx.arc(px, py, p.size, 0, Math.PI * 2);
    ctx.fill();
  });

  // Hộp quà & Cây kẹo tiền cảnh mép dưới màn hình (1.22x Parallax)
  const fgPeriod = 460;
  const fgOffset = ((cameraX * 1.22) % fgPeriod + fgPeriod) % fgPeriod;
  for (let idx = -1; idx <= Math.ceil(w / fgPeriod) + 1; idx++) {
    const fx = idx * fgPeriod - fgOffset;
    const tile = Math.abs(Math.floor((cameraX * 1.22 + fx) / fgPeriod));
    if (tile % 2 === 0) {
      drawCandyCane(ctx, fx + 40, h - 4, 0.9);
    } else {
      ctx.save();
      ctx.fillStyle = '#D62839';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 1.6;
      ctx.fillRect(fx + 30, h - 26, 24, 22);
      ctx.strokeRect(fx + 30, h - 26, 24, 22);
      ctx.fillStyle = '#FFD166';
      ctx.fillRect(fx + 40, h - 26, 4, 22);
      ctx.fillRect(fx + 30, h - 17, 24, 4);
      ctx.restore();
    }
  }

  // Hạt ánh sáng sao lấp lánh quanh xe tuần lộc
  sparkles.forEach((sp) => {
    const sx = sp.x - cameraX;
    ctx.fillStyle = sp.color;
    ctx.globalAlpha = Math.max(0, sp.alpha);
    ctx.beginPath();
    ctx.arc(sx, sp.y, sp.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  });

  // Tuyết rơi (Object Pool tái sử dụng, tự giảm mật độ khi low-spec / reducedMotion)
  if (snowEnabled && !reducedMotion && snowPool.length > 0) {
    ctx.fillStyle = '#FFFFFF';
    snowPool.forEach((flake) => {
      flake.x += (flake.vx + Math.sin(time * 1.6 + flake.phase) * 14) * dt;
      flake.y += flake.vy * dt;
      if (flake.y > h + 8) {
        flake.y = -8;
        flake.x = Math.random() * w;
      }
      if (flake.x < -10) flake.x = w + 8;
      if (flake.x > w + 10) flake.x = -8;

      ctx.globalAlpha = flake.alpha;
      ctx.beginPath();
      ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  // Pháo giấy Giáng sinh khi chiến thắng
  confetti.forEach((c) => {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  });
}
