import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { rubikAudio } from '../systems/rubikAudioEngine';

const CUBE_GAP = 0.06;

function supportsWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
  } catch {
    return false;
  }
}

/**
 * Vẽ sticker Rubik bo góc bằng Canvas 2D với font Be Vietnam Pro, tự động ngắt dòng không tràn ô.
 */
function createStickerTexture({ bgHex, textHex, label, isHighlight = false }) {
  const size = 384;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Nền nhựa đen viền ngoài
  ctx.fillStyle = '#0B1120';
  ctx.fillRect(0, 0, size, size);

  // Sticker bo góc
  const pad = 18;
  const r = 34;
  const w = size - pad * 2;
  ctx.beginPath();
  ctx.moveTo(pad + r, pad);
  ctx.lineTo(pad + w - r, pad);
  ctx.quadraticCurveTo(pad + w, pad, pad + w, pad + r);
  ctx.lineTo(pad + w, pad + w - r);
  ctx.quadraticCurveTo(pad + w, pad + w, pad + w - r, pad + w);
  ctx.lineTo(pad + r, pad + w);
  ctx.quadraticCurveTo(pad, pad + w, pad, pad + w - r);
  ctx.lineTo(pad, pad + r);
  ctx.quadraticCurveTo(pad, pad, pad + r, pad);
  ctx.closePath();

  const grad = ctx.createLinearGradient(pad, pad, pad + w, pad + w);
  grad.addColorStop(0, bgHex);
  grad.addColorStop(1, bgHex);
  ctx.fillStyle = grad;
  ctx.fill();

  // Ánh bóng nhẹ phía trên sticker
  const sheen = ctx.createLinearGradient(pad, pad, pad, pad + w * 0.45);
  sheen.addColorStop(0, 'rgba(255,255,255,0.28)');
  sheen.addColorStop(1, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = sheen;
  ctx.fill();

  if (isHighlight) {
    ctx.lineWidth = 16;
    ctx.strokeStyle = '#FEF08A';
    ctx.stroke();
  }

  // Tự động ngắt dòng tên tiếng Việt có dấu
  const text = String(label || '').trim();
  if (text) {
    const maxWidth = w - 34;
    const words = text.split(/\s+/).filter(Boolean);
    let fontSize = text.length <= 7 ? 68 : text.length <= 12 ? 54 : 44;
    let lines = [];

    for (let attempt = 0; attempt < 5; attempt++) {
      ctx.font = `800 ${fontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
      lines = [];
      let current = '';
      for (const word of words) {
        const test = current ? `${current} ${word}` : word;
        if (ctx.measureText(test).width <= maxWidth) {
          current = test;
        } else {
          if (current) lines.push(current);
          current = word;
        }
      }
      if (current) lines.push(current);

      const widest = Math.max(...lines.map((l) => ctx.measureText(l).width), 0);
      if (lines.length <= 3 && widest <= maxWidth) break;
      fontSize = Math.max(26, fontSize - 7);
    }

    if (lines.length > 3) {
      lines = [lines[0], lines[1], `${lines.slice(2).join(' ').slice(0, 12)}…`];
    }

    ctx.fillStyle = textHex;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lineHeight = fontSize * 1.18;
    const startY = size / 2 - ((lines.length - 1) * lineHeight) / 2;

    if (textHex === '#FFFFFF') {
      ctx.shadowColor = 'rgba(0,0,0,0.38)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 3;
    }

    lines.forEach((line, idx) => {
      ctx.fillText(line, size / 2, startY + idx * lineHeight, maxWidth);
    });
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Tính Quaternion để đưa vector pháp tuyến của mặt chứa học sinh về chính diện camera (+Z).
 */
function getTargetQuaternionForNormal(normalVec) {
  const from = normalVec.clone().normalize();
  const to = new THREE.Vector3(0, 0, 1);
  const q = new THREE.Quaternion();
  if (from.dot(to) < -0.999) {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
  } else {
    q.setFromUnitVectors(from, to);
  }
  // Nghiêng nhẹ góc nhìn 3D rất đẹp để vẫn thấy chiều sâu khối
  const slightTilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08, -0.08, 0));
  return slightTilt.multiply(q);
}

export const Rubik3DStage = ({
  matrix,
  spinRequest, // { id, winnerStudentId, durationMs } | null
  isSpinning,
  onQuickTapSpin,
  onPhaseChange,
  onSpinComplete,
}) => {
  const containerRef = useRef(null);
  const [webglOk] = useState(() => supportsWebGL());

  // Lưu các tham chiếu Three.js để không khởi tạo lại cảnh khi không cần
  const engineRef = useRef({
    scene: null,
    camera: null,
    renderer: null,
    rubikGroup: null,
    cubies: [],
    stickerMeshes: [],
    highlightMesh: null,
    disposables: [],
    rafId: null,
    animState: {
      mode: 'idle', // 'idle' | 'phase1' | 'phase2' | 'locked'
      spinId: null,
      startTime: 0,
      phase1Duration: 5800,
      phase2Start: 0,
      phase2Duration: 1350,
      winnerStudentId: null,
      targetMesh: null,
      targetQuat: new THREE.Quaternion(),
      startQuat: new THREE.Quaternion(),
      layerTurn: null,
      nextLayerTurnAt: 0,
    },
    pointer: {
      down: false,
      moved: false,
      startX: 0,
      startY: 0,
      lastX: 0,
      lastY: 0,
      downAt: 0,
    },
  });

  // Giữ callback mới nhất không gây rebuild WebGL
  const callbacksRef = useRef({ onQuickTapSpin, onPhaseChange, onSpinComplete });
  callbacksRef.current = { onQuickTapSpin, onPhaseChange, onSpinComplete };

  // Khởi tạo Scene + Camera + Renderer + Vòng lặp RAF (1 lần duy nhất)
  useEffect(() => {
    if (!webglOk || !containerRef.current) return undefined;
    const container = containerRef.current;
    const eng = engineRef.current;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      38,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      100
    );
    camera.position.set(0, 0.35, 7.6);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Ánh sáng studio sang trọng nổi bật 6 mặt màu & nhựa đen bóng
    const ambient = new THREE.AmbientLight(0xffffff, 0.92);
    scene.add(ambient);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
    keyLight.position.set(5, 8, 9);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.55);
    rimLight.position.set(-6, -4, 4);
    scene.add(rimLight);

    const rubikGroup = new THREE.Group();
    rubikGroup.rotation.set(0.42, -0.58, 0.08);
    scene.add(rubikGroup);

    eng.scene = scene;
    eng.camera = camera;
    eng.renderer = renderer;
    eng.rubikGroup = rubikGroup;

    // ResizeObserver thích ứng Laptop / Tivi 16:9 / Điện thoại
    const handleResize = () => {
      if (!container || !eng.renderer || !eng.camera) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      eng.camera.aspect = w / h;
      eng.camera.position.z = w < 480 ? 9.1 : w / h > 1.55 ? 7.1 : 7.8;
      eng.camera.updateProjectionMatrix();
      eng.renderer.setSize(w, h);
    };
    handleResize();
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    // Xử lý kéo xoay 360° & phân biệt chạm nhanh vs kéo
    const domEl = renderer.domElement;
    domEl.style.touchAction = 'none';
    domEl.style.cursor = 'grab';

    const onPointerDown = (e) => {
      if (eng.animState.mode === 'phase1' || eng.animState.mode === 'phase2') return;
      eng.pointer.down = true;
      eng.pointer.moved = false;
      eng.pointer.startX = e.clientX;
      eng.pointer.startY = e.clientY;
      eng.pointer.lastX = e.clientX;
      eng.pointer.lastY = e.clientY;
      eng.pointer.downAt = performance.now();
      domEl.style.cursor = 'grabbing';
      try {
        domEl.setPointerCapture(e.pointerId);
      } catch {}
    };

    const onPointerMove = (e) => {
      if (!eng.pointer.down || !eng.rubikGroup) return;
      const dx = e.clientX - eng.pointer.lastX;
      const dy = e.clientY - eng.pointer.lastY;
      const totalDist = Math.hypot(e.clientX - eng.pointer.startX, e.clientY - eng.pointer.startY);
      if (totalDist > 6) eng.pointer.moved = true;
      eng.pointer.lastX = e.clientX;
      eng.pointer.lastY = e.clientY;

      const rotY = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), dx * 0.008);
      const rotX = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), dy * 0.008);
      eng.rubikGroup.quaternion.premultiply(rotY).premultiply(rotX);
    };

    const onPointerUp = (e) => {
      if (!eng.pointer.down) return;
      eng.pointer.down = false;
      domEl.style.cursor = 'grab';
      try {
        domEl.releasePointerCapture(e.pointerId);
      } catch {}
      const elapsed = performance.now() - eng.pointer.downAt;
      if (!eng.pointer.moved && elapsed < 260) {
        callbacksRef.current.onQuickTapSpin?.();
      }
    };

    domEl.addEventListener('pointerdown', onPointerDown);
    domEl.addEventListener('pointermove', onPointerMove);
    domEl.addEventListener('pointerup', onPointerUp);
    domEl.addEventListener('pointercancel', onPointerUp);

    // Helper kết thúc xoay tầng 90° an toàn, làm tròn lưới cubie
    const finishActiveLayerTurn = () => {
      const lt = eng.animState.layerTurn;
      if (!lt || !eng.rubikGroup) return;
      lt.pivot.rotation[lt.axis] = lt.targetAngle;
      lt.pivot.updateMatrixWorld(true);
      lt.members.forEach((cubie) => {
        eng.rubikGroup.attach(cubie);
        cubie.position.set(
          Math.round(cubie.position.x / lt.step) * lt.step,
          Math.round(cubie.position.y / lt.step) * lt.step,
          Math.round(cubie.position.z / lt.step) * lt.step
        );
      });
      eng.rubikGroup.remove(lt.pivot);
      eng.animState.layerTurn = null;
    };

    // Khởi tạo 1 lượt xoay tầng 90° ngẫu nhiên
    const startRandomLayerTurn = (now) => {
      if (!eng.rubikGroup || eng.cubies.length === 0) return;
      const size = eng.rubikGroup.userData.cubeSize || 3;
      const step = eng.rubikGroup.userData.cubeStep || 1;
      const axes = ['x', 'y', 'z'];
      const axis = axes[Math.floor(Math.random() * 3)];
      const layerIndices = size === 2 ? [-0.5, 0.5] : [-1, 0, 1];
      const chosenCoord = layerIndices[Math.floor(Math.random() * layerIndices.length)] * step;
      const members = eng.cubies.filter((c) => Math.abs(c.position[axis] - chosenCoord) < step * 0.35);
      if (members.length === 0) return;

      const pivot = new THREE.Group();
      eng.rubikGroup.add(pivot);
      members.forEach((c) => pivot.attach(c));
      const dir = Math.random() > 0.5 ? 1 : -1;
      eng.animState.layerTurn = {
        pivot,
        members,
        axis,
        step,
        startTime: now,
        duration: 320,
        targetAngle: (Math.PI / 2) * dir,
      };
      rubikAudio.playLayerTurn();
    };

    // Tìm đúng sticker của winner hiện tại trong không gian thế giới & căn về chính diện
    const preparePhase2Lock = (now) => {
      const st = eng.animState;
      const matches = eng.stickerMeshes.filter(
        (m) => m.userData?.student && String(m.userData.student.id) === String(st.winnerStudentId)
      );
      const chosenMesh = matches.length > 0 ? matches[0] : eng.stickerMeshes[0] || null;
      st.targetMesh = chosenMesh;

      if (chosenMesh && eng.rubikGroup) {
        eng.rubikGroup.updateMatrixWorld(true);
        // Lấy vector pháp tuyến của sticker trong hệ trục cục bộ của rubikGroup
        const localNormal = new THREE.Vector3(0, 0, 1);
        const stickerWorldQuat = new THREE.Quaternion();
        chosenMesh.getWorldQuaternion(stickerWorldQuat);
        const groupWorldQuat = new THREE.Quaternion();
        eng.rubikGroup.getWorldQuaternion(groupWorldQuat);
        const relQuat = groupWorldQuat.clone().invert().multiply(stickerWorldQuat);
        localNormal.applyQuaternion(relQuat).normalize();

        st.startQuat.copy(eng.rubikGroup.quaternion);
        st.targetQuat.copy(getTargetQuaternionForNormal(localNormal));

        // Gắn khung viền phát sáng đúng lên sticker được chọn
        if (eng.highlightMesh) {
          chosenMesh.add(eng.highlightMesh);
          eng.highlightMesh.position.set(0, 0, 0.015);
          eng.highlightMesh.visible = true;
        }
      }
      st.mode = 'phase2';
      st.phase2Start = now;
      rubikAudio.playLock();
      callbacksRef.current.onPhaseChange?.('phase2');
    };

    let lastFrame = performance.now();
    const tick = (now) => {
      eng.rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - lastFrame) / 1000);
      lastFrame = now;
      const st = eng.animState;

      if (eng.rubikGroup) {
        if (st.mode === 'idle' && !eng.pointer.down) {
          eng.rubikGroup.rotation.y += dt * 0.24;
          eng.rubikGroup.rotation.x += Math.sin(now * 0.0007) * dt * 0.05;
        } else if (st.mode === 'phase1') {
          const elapsed = now - st.startTime;
          const speed = elapsed < st.phase1Duration * 0.78 ? 1 : Math.max(0.28, 1 - (elapsed - st.phase1Duration * 0.78) / (st.phase1Duration * 0.22));
          const qY = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), dt * 3.1 * speed);
          const qX = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0.25, 0).normalize(), dt * 2.1 * speed);
          eng.rubikGroup.quaternion.premultiply(qY).premultiply(qX);

          // Xoay tầng 90 độ liên tục trong giai đoạn 1
          if (st.layerTurn) {
            const lt = st.layerTurn;
            const p = Math.min(1, (now - lt.startTime) / lt.duration);
            const eased = 1 - Math.pow(1 - p, 3);
            lt.pivot.rotation[lt.axis] = lt.targetAngle * eased;
            if (p >= 1) {
              finishActiveLayerTurn();
              st.nextLayerTurnAt = now + 90;
            }
          } else if (elapsed < st.phase1Duration - 450 && now >= st.nextLayerTurnAt) {
            startRandomLayerTurn(now);
          }

          if (elapsed >= st.phase1Duration && !st.layerTurn) {
            preparePhase2Lock(now);
          }
        } else if (st.mode === 'phase2') {
          const p = Math.min(1, (now - st.phase2Start) / st.phase2Duration);
          const eased = 1 - Math.pow(1 - p, 3);
          eng.rubikGroup.quaternion.copy(st.startQuat).slerp(st.targetQuat, eased);

          if (eng.highlightMesh && eng.highlightMesh.visible) {
            const pulse = 1 + Math.sin(now * 0.018) * 0.06;
            eng.highlightMesh.scale.set(pulse, pulse, 1);
          }

          if (p >= 1) {
            st.mode = 'locked';
            callbacksRef.current.onPhaseChange?.('phase3');
            callbacksRef.current.onSpinComplete?.(st.targetMesh?.userData || null);
          }
        } else if (st.mode === 'locked' && eng.highlightMesh && eng.highlightMesh.visible) {
          const pulse = 1 + Math.sin(now * 0.012) * 0.05;
          eng.highlightMesh.scale.set(pulse, pulse, 1);
        }
      }

      renderer.render(scene, camera);
    };
    eng.rafId = requestAnimationFrame(tick);

    return () => {
      if (eng.rafId) cancelAnimationFrame(eng.rafId);
      ro.disconnect();
      domEl.removeEventListener('pointerdown', onPointerDown);
      domEl.removeEventListener('pointermove', onPointerMove);
      domEl.removeEventListener('pointerup', onPointerUp);
      domEl.removeEventListener('pointercancel', onPointerUp);
      eng.disposables.forEach((d) => d?.dispose?.());
      eng.disposables = [];
      renderer.dispose();
      if (container) container.innerHTML = '';
    };
  }, [webglOk]);

  // Xây dựng / tái dựng khối Rubik mỗi khi danh sách học sinh hoặc ma trận thay đổi
  useEffect(() => {
    const eng = engineRef.current;
    if (!webglOk || !eng.rubikGroup || !matrix) return;

    // Dọn dẹp geometry, material, texture cũ tránh rò rỉ bộ nhớ WebGL
    eng.disposables.forEach((d) => d?.dispose?.());
    eng.disposables = [];
    while (eng.rubikGroup.children.length > 0) {
      eng.rubikGroup.remove(eng.rubikGroup.children[0]);
    }
    eng.cubies = [];
    eng.stickerMeshes = [];
    eng.animState.layerTurn = null;

    const size = matrix.size; // 2 hoặc 3
    const totalCubeSpan = 3.15;
    const cubieSize = (totalCubeSpan - CUBE_GAP * (size - 1)) / size;
    const step = cubieSize + CUBE_GAP;
    const halfOffset = ((size - 1) * step) / 2;
    eng.rubikGroup.userData.cubeSize = size;
    eng.rubikGroup.userData.cubeStep = step;

    const bodyGeo = new THREE.BoxGeometry(cubieSize, cubieSize, cubieSize);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x0b1120,
      roughness: 0.22,
      metalness: 0.14,
    });
    const stickerGeo = new THREE.PlaneGeometry(cubieSize * 0.92, cubieSize * 0.92);
    eng.disposables.push(bodyGeo, bodyMat, stickerGeo);

    // Tạo sẵn khung viền phát sáng chọn học sinh
    const ringGeo = new THREE.RingGeometry(cubieSize * 0.48, cubieSize * 0.56, 4);
    ringGeo.rotateZ(Math.PI / 4);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
    });
    const highlightMesh = new THREE.Mesh(ringGeo, ringMat);
    highlightMesh.visible = false;
    eng.highlightMesh = highlightMesh;
    eng.disposables.push(ringGeo, ringMat);

    // Helper lấy slot sticker theo mặt & (row, col)
    const slotByFace = new Map();
    matrix.slots.forEach((sl) => {
      slotByFace.set(`${sl.face.key}_${sl.row}_${sl.col}`, sl);
    });

    const addSticker = (cubie, faceKey, row, col, pos, rot) => {
      const slot = slotByFace.get(`${faceKey}_${row}_${col}`);
      if (!slot) return;
      const tex = createStickerTexture({
        bgHex: slot.face.hex,
        textHex: slot.face.textHex,
        label: slot.student?.displayName || '',
      });
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.28,
        metalness: 0.04,
      });
      eng.disposables.push(tex, mat);
      const plane = new THREE.Mesh(stickerGeo, mat);
      plane.position.set(pos[0], pos[1], pos[2]);
      plane.rotation.set(rot[0], rot[1], rot[2]);
      plane.userData = slot;
      cubie.add(plane);
      eng.stickerMeshes.push(plane);
    };

    const eps = cubieSize / 2 + 0.008;
    for (let ix = 0; ix < size; ix++) {
      for (let iy = 0; iy < size; iy++) {
        for (let iz = 0; iz < size; iz++) {
          // Bỏ lõi giữa ở khối 3x3x3 để tối ưu hiệu năng
          if (size === 3 && ix === 1 && iy === 1 && iz === 1) continue;
          const cubie = new THREE.Mesh(bodyGeo, bodyMat);
          cubie.position.set(ix * step - halfOffset, iy * step - halfOffset, iz * step - halfOffset);

          if (iz === size - 1) addSticker(cubie, 'front', size - 1 - iy, ix, [0, 0, eps], [0, 0, 0]);
          if (iz === 0) addSticker(cubie, 'back', size - 1 - iy, size - 1 - ix, [0, 0, -eps], [0, Math.PI, 0]);
          if (ix === size - 1) addSticker(cubie, 'right', size - 1 - iy, size - 1 - iz, [eps, 0, 0], [0, Math.PI / 2, 0]);
          if (ix === 0) addSticker(cubie, 'left', size - 1 - iy, iz, [-eps, 0, 0], [0, -Math.PI / 2, 0]);
          if (iy === size - 1) addSticker(cubie, 'top', iz, ix, [0, eps, 0], [-Math.PI / 2, 0, 0]);
          if (iy === 0) addSticker(cubie, 'bottom', size - 1 - iz, ix, [0, -eps, 0], [Math.PI / 2, 0, 0]);

          eng.rubikGroup.add(cubie);
          eng.cubies.push(cubie);
        }
      }
    }
  }, [matrix, webglOk]);

  // Kích hoạt chuỗi quay 3 giai đoạn khi nhận `spinRequest` mới
  useEffect(() => {
    const eng = engineRef.current;
    if (!spinRequest || !spinRequest.id) {
      eng.animState.mode = 'idle';
      if (eng.highlightMesh) eng.highlightMesh.visible = false;
      return;
    }
    if (eng.animState.spinId === spinRequest.id) return;

    if (!webglOk) {
      // Fallback an toàn nếu máy không hỗ trợ WebGL
      callbacksRef.current.onPhaseChange?.('phase1');
      const t1 = setTimeout(() => callbacksRef.current.onPhaseChange?.('phase2'), 1800);
      const t2 = setTimeout(() => {
        callbacksRef.current.onPhaseChange?.('phase3');
        const slot = matrix?.slots?.find(
          (sl) => sl.student && String(sl.student.id) === String(spinRequest.winnerStudentId)
        );
        callbacksRef.current.onSpinComplete?.(slot || null);
      }, 2600);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }

    if (eng.highlightMesh) eng.highlightMesh.visible = false;
    eng.animState.spinId = spinRequest.id;
    eng.animState.winnerStudentId = spinRequest.winnerStudentId;
    eng.animState.phase1Duration = spinRequest.durationMs || 5800;
    eng.animState.startTime = performance.now();
    eng.animState.nextLayerTurnAt = performance.now() + 120;
    eng.animState.mode = 'phase1';
    callbacksRef.current.onPhaseChange?.('phase1');
  }, [spinRequest, webglOk, matrix]);

  if (!webglOk) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center text-center p-6 text-slate-200">
        <div className="text-5xl mb-3">🧊</div>
        <h3 className="text-lg font-black text-amber-300">Thiết bị hiện không bật tăng tốc đồ họa WebGL</h3>
        <p className="text-xs text-slate-300 max-w-md mt-1">
          Chế độ dự phòng tự động đã bật: Thầy vẫn có thể bấm nút Quay Rubik để gọi tên công bằng và cộng điểm bình thường.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      data-testid="rubik-3d-stage"
      aria-label={isSpinning ? 'Khối Rubik 3D đang quay chọn học sinh' : 'Khối Rubik 3D có thể kéo xoay 360 độ'}
      className="w-full h-full select-none relative"
    />
  );
};
