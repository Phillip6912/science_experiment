// ==========================================
// 頁籤切換
// ==========================================
const tabBtns = document.querySelectorAll('.tab-btn');
const panels = document.querySelectorAll('.experiment-panel');

tabBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
    panels.forEach((p) => p.classList.toggle('active', p.id === `tab-${target}`));
  });
});

// ==========================================
// 實驗一：彈簧伸長測試（含彈性疲乏）
// ==========================================
const SPRING_PRESETS = {
  soft: { name: '軟彈簧', baseLength: 10, k: 10, elasticLimit: 150 },   // 10 gw / cm (每 10g 伸長 1.0 cm)
  medium: { name: '標準彈簧', baseLength: 10, k: 25, elasticLimit: 250 }, // 25 gw / cm (每 10g 伸長 0.4 cm)
  hard: { name: '硬彈簧', baseLength: 10, k: 50, elasticLimit: 400 },   // 50 gw / cm (每 10g 伸長 0.2 cm)
};

const springState = {
  presetKey: 'medium',
  weights: [],            // 掛上的砝碼陣列 (gw)
  permanentDeform: 0,     // 永久變形量 (cm)
  currentDisplayLen: 10,  // 動畫用目前顯示長度 (cm)
  targetLen: 10,          // 目標長度 (cm)
  records: [],
};

const springPresetEl = document.getElementById('springPreset');
const springCoilsGroupEl = document.getElementById('springCoilsGroup');
const hookPathEl = document.getElementById('hookPath');
const weightsGroupEl = document.getElementById('weightsGroup');
const rulerGroupEl = document.getElementById('rulerGroup');
const pointerLineEl = document.getElementById('pointerLine');
const pointerTextEl = document.getElementById('pointerText');
const fatigueBannerEl = document.getElementById('fatigueBanner');

const currentMassEl = document.getElementById('currentMass');
const currentLengthEl = document.getElementById('currentLength');
const currentExtensionEl = document.getElementById('currentExtension');
const permanentDeformEl = document.getElementById('permanentDeform');
const springTableBodyEl = document.getElementById('springTableBody');
const springChartEl = document.getElementById('springChart');

// 繪製刻度尺（0 ~ 30 cm）
function initRuler() {
  const startY = 34; // 支架橫桿底端
  const pxPerCm = 10;
  let html = '<rect x="72" y="34" width="28" height="340" fill="#ffffff" stroke="#94a3b8" stroke-width="1" />';
  for (let cm = 0; cm <= 32; cm++) {
    const y = startY + cm * pxPerCm;
    const isMajor = cm % 5 === 0;
    const tickW = isMajor ? 14 : 7;
    html += `<line x1="100" y1="${y}" x2="${100 - tickW}" y2="${y}" stroke="#334155" stroke-width="${isMajor ? 1.5 : 1}" />`;
    if (isMajor) {
      html += `<text x="76" y="${y + 4}" font-size="10" fill="#334155">${cm}</text>`;
    }
  }
  rulerGroupEl.innerHTML = html;
}

function getTotalMass() {
  return springState.weights.reduce((sum, w) => sum + w, 0);
}

function updateSpringPhysics() {
  const preset = SPRING_PRESETS[springState.presetKey];
  const mass = getTotalMass();

  // 虎克定律計算彈性伸長
  let elasticExt = mass / preset.k;

  // 若超過彈性限度，產生額外塑性變形（彈性疲乏）
  if (mass > preset.elasticLimit) {
    const overload = mass - preset.elasticLimit;
    const plasticGain = (overload / preset.k) * 0.45;
    if (plasticGain > springState.permanentDeform) {
      springState.permanentDeform = Number(plasticGain.toFixed(2));
    }
    // 超過限度時伸長會比線性更大
    elasticExt += (overload / preset.k) * 0.35;
  }

  const totalLen = Math.min(32, preset.baseLength + springState.permanentDeform + elasticExt);
  springState.targetLen = totalLen;

  // 更新數據面板
  const totalExt = totalLen - preset.baseLength;
  currentMassEl.textContent = `${mass} gw`;
  currentLengthEl.textContent = `${totalLen.toFixed(1)} cm`;
  currentExtensionEl.textContent = `${totalExt.toFixed(1)} cm`;
  permanentDeformEl.textContent = `${springState.permanentDeform.toFixed(1)} cm`;

  // 更新狀態橫幅
  if (mass > preset.elasticLimit) {
    fatigueBannerEl.className = 'status-banner fatigue';
    fatigueBannerEl.textContent = `警告：已超過彈性限度 (${preset.elasticLimit} gw)！彈簧發生「彈性疲乏」，卸下砝碼後將無法恢復原長。`;
  } else if (springState.permanentDeform > 0) {
    fatigueBannerEl.className = 'status-banner warning';
    fatigueBannerEl.textContent = `彈簧已受損（彈性疲乏）：永久變形 +${springState.permanentDeform.toFixed(1)} cm，請點擊「更換新彈簧」復原。`;
  } else {
    fatigueBannerEl.className = 'status-banner normal';
    fatigueBannerEl.textContent = `彈簧狀態：正常（彈性限度 ${preset.elasticLimit} gw 以內，卸下砝碼可恢復原長）`;
  }
}

function renderSpringSvg(lenCm) {
  const startY = 34;
  const pxPerCm = 10;
  const endY = startY + lenCm * pxPerCm;
  const centerX = 180;
  const coils = 12;
  const radiusX = 22;

  const topStem = 12;
  const bottomStem = 12;
  const coilStart = startY + topStem;
  const coilEnd = endY - bottomStem;
  const coilArea = Math.max(24, coilEnd - coilStart);
  const step = coilArea / coils;

  const isFatigued = springState.permanentDeform > 0;
  const frontStroke = isFatigued ? 'url(#fatigueFront)' : 'url(#silverFront)';
  const backStroke = isFatigued ? '#7f1d1d' : 'url(#silverBack)';

  // 1. 背面半圈（先畫，營造 3D 遮擋感）
  let backHtml = `<line x1="${centerX}" y1="${startY}" x2="${centerX}" y2="${coilStart}" stroke="#64748b" stroke-width="5" stroke-linecap="round" />`;
  for (let i = 0; i < coils; i++) {
    const yTop = coilStart + i * step;
    const yMid = yTop + step * 0.5;
    const xRight = centerX + radiusX;
    const xLeft = centerX - radiusX;
    if (i === 0) {
      // 頂端連接到第一圈右側
      backHtml += `<path d="M ${centerX} ${yTop} C ${centerX + radiusX * 0.8} ${yTop}, ${xRight} ${yTop + step * 0.15}, ${xRight} ${yTop + step * 0.25}" fill="none" stroke="${backStroke}" stroke-width="5" stroke-linecap="round" />`;
    }
    // 背面：從左側繞到右側（或從右側繞回左側）
    backHtml += `<path d="M ${xLeft} ${yMid} C ${xLeft} ${yMid + step * 0.18}, ${xRight} ${yMid + step * 0.32}, ${xRight} ${yTop + step}" fill="none" stroke="${backStroke}" stroke-width="4.5" stroke-linecap="round" />`;
  }

  // 2. 正面半圈（後畫，帶有銀色金屬高光）
  let frontHtml = '';
  for (let i = 0; i < coils; i++) {
    const yTop = coilStart + i * step;
    const yMid = yTop + step * 0.5;
    const xRight = centerX + radiusX;
    const xLeft = centerX - radiusX;
    const yStart = i === 0 ? yTop + step * 0.25 : yTop;
    frontHtml += `<path d="M ${xRight} ${yStart} C ${xRight} ${yStart + step * 0.15}, ${xLeft} ${yMid - step * 0.15}, ${xLeft} ${yMid}" fill="none" stroke="${frontStroke}" stroke-width="6" stroke-linecap="round" />`;
  }
  frontHtml += `<line x1="${centerX}" y1="${coilEnd}" x2="${centerX}" y2="${endY}" stroke="#94a3b8" stroke-width="5" stroke-linecap="round" />`;
  frontHtml += `<path d="M ${centerX + radiusX} ${coilEnd} C ${centerX + radiusX} ${coilEnd + 4}, ${centerX} ${coilEnd + 4}, ${centerX} ${coilEnd + 6}" fill="none" stroke="${frontStroke}" stroke-width="5" stroke-linecap="round" />`;

  springCoilsGroupEl.innerHTML = backHtml + frontHtml;

  // 繪製掛鉤
  hookPathEl.setAttribute('d', `M ${centerX} ${endY} L ${centerX} ${endY + 14} a 6 6 0 1 1 -8 6`);

  // 繪製砝碼（點擊可直接取下）
  let weightsHtml = '';
  let currentWeightY = endY + 22;
  springState.weights.forEach((w, idx) => {
    const h = w >= 100 ? 22 : w >= 50 ? 18 : 14;
    const width = w >= 100 ? 46 : w >= 50 ? 38 : 30;
    const color = w >= 100 ? '#1e293b' : w >= 50 ? '#475569' : '#64748b';
    weightsHtml += `
      <g class="placed-weight" data-index="${idx}">
        <title>點擊取下 ${w}g 砝碼</title>
        <rect x="${centerX - width / 2}" y="${currentWeightY}" width="${width}" height="${h}" rx="3" fill="${color}" stroke="#0f172a" stroke-width="1" />
        <text x="${centerX}" y="${currentWeightY + h / 2 + 4}" text-anchor="middle" font-size="10" fill="#ffffff" font-weight="700">${w}g</text>
      </g>
    `;
    currentWeightY += h + 2;
  });
  weightsGroupEl.innerHTML = weightsHtml;

  // 指標線
  pointerLineEl.setAttribute('y1', endY);
  pointerLineEl.setAttribute('y2', endY);
  pointerTextEl.setAttribute('y', endY + 4);
  pointerTextEl.textContent = `${lenCm.toFixed(1)} cm`;
}

function renderChart() {
  const ctx = springChartEl.getContext('2d');
  const w = springChartEl.width;
  const h = springChartEl.height;
  ctx.clearRect(0, 0, w, h);

  const padL = 46;
  const padR = 20;
  const padT = 22;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const maxMass = Math.max(250, ...springState.records.map((r) => Math.ceil(r.mass / 50) * 50));
  const maxExt = Math.max(10, ...springState.records.map((r) => Math.ceil(r.ext / 2) * 2));

  // 背景格線與 Y 軸刻度（伸長量 cm）
  const ySteps = 5;
  ctx.font = '10px sans-serif';
  for (let i = 0; i <= ySteps; i++) {
    const val = (maxExt / ySteps) * i;
    const y = h - padB - (i / ySteps) * plotH;
    ctx.strokeStyle = i === 0 ? '#94a3b8' : '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(w - padR, y);
    ctx.stroke();

    // Y 軸刻度小線與數字
    ctx.strokeStyle = '#64748b';
    ctx.beginPath();
    ctx.moveTo(padL - 4, y);
    ctx.lineTo(padL, y);
    ctx.stroke();

    ctx.fillStyle = '#475569';
    ctx.textAlign = 'right';
    ctx.fillText(val.toFixed(1).replace(/\.0$/, ''), padL - 7, y + 3);
  }

  // X 軸刻度（掛重 gw）
  const xSteps = 5;
  for (let i = 0; i <= xSteps; i++) {
    const val = Math.round((maxMass / xSteps) * i);
    const x = padL + (i / xSteps) * plotW;
    ctx.strokeStyle = i === 0 ? '#94a3b8' : '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, padT);
    ctx.lineTo(x, h - padB);
    ctx.stroke();

    // X 軸刻度小線與數字
    ctx.strokeStyle = '#64748b';
    ctx.beginPath();
    ctx.moveTo(x, h - padB);
    ctx.lineTo(x, h - padB + 4);
    ctx.stroke();

    ctx.fillStyle = '#475569';
    ctx.textAlign = 'center';
    ctx.fillText(`${val}`, x, h - padB + 15);
  }

  // 主座標軸
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padL, padT);
  ctx.lineTo(padL, h - padB);
  ctx.lineTo(w - padR, h - padB);
  ctx.stroke();

  // 軸標題
  ctx.fillStyle = '#334155';
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('伸長量 (cm)', 6, padT - 8);
  ctx.textAlign = 'right';
  ctx.fillText('掛重 (gw)', w - 6, h - 5);

  if (springState.records.length === 0) return;

  const sorted = [...springState.records].sort((a, b) => a.mass - b.mass);

  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 2;
  ctx.beginPath();
  sorted.forEach((pt, idx) => {
    const x = padL + (pt.mass / maxMass) * plotW;
    const y = h - padB - (pt.ext / maxExt) * plotH;
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  sorted.forEach((pt) => {
    const x = padL + (pt.mass / maxMass) * plotW;
    const y = h - padB - (pt.ext / maxExt) * plotH;
    ctx.fillStyle = pt.fatigued ? '#dc2626' : '#2563eb';
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();

    // 在點旁邊標示數值
    ctx.fillStyle = '#1e293b';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${pt.ext.toFixed(1)}`, x, y - 7);
  });
}

function renderTable() {
  if (springState.records.length === 0) {
    springTableBodyEl.innerHTML = '<tr class="empty-row"><td colspan="5">尚無紀錄，請掛上砝碼後點擊「記錄目前數據」</td></tr>';
    return;
  }
  springTableBodyEl.innerHTML = springState.records
    .map(
      (r, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td>${r.mass}</td>
        <td>${r.length.toFixed(1)}</td>
        <td>${r.ext.toFixed(1)}</td>
        <td style="color:${r.fatigued ? '#dc2626' : '#16a34a'};font-weight:600">${r.fatigued ? '彈性疲乏' : '正常'}</td>
      </tr>`
    )
    .join('');
}

// 綁定實驗一：拖曳砝碼與點擊掛上
const springStageEl = document.querySelector('.spring-stage-wrapper');

function addWeightToSpring(weightValue) {
  if (springState.weights.length >= 8) return;
  springState.weights.push(weightValue);
  updateSpringPhysics();
}

// 點擊彈簧上已掛的砝碼直接取下
weightsGroupEl.addEventListener('click', (e) => {
  const target = e.target.closest('.placed-weight');
  if (!target) return;
  const idx = Number(target.dataset.index);
  if (!Number.isNaN(idx)) {
    springState.weights.splice(idx, 1);
    updateSpringPhysics();
  }
});

document.querySelectorAll('#weightTray .draggable-weight').forEach((el) => {
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const weightValue = Number(el.dataset.weight);
    const startX = e.clientX;
    const startY = e.clientY;
    let isDragging = false;
    let ghost = null;

    const onMove = (moveEvent) => {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;
      if (!isDragging && Math.hypot(dx, dy) > 6) {
        isDragging = true;
        ghost = el.cloneNode(true);
        ghost.classList.add('drag-ghost');
        document.body.appendChild(ghost);
      }
      if (isDragging && ghost) {
        ghost.style.left = `${moveEvent.clientX}px`;
        ghost.style.top = `${moveEvent.clientY}px`;

        const rect = springStageEl.getBoundingClientRect();
        const inside =
          moveEvent.clientX >= rect.left &&
          moveEvent.clientX <= rect.right &&
          moveEvent.clientY >= rect.top &&
          moveEvent.clientY <= rect.bottom;
        springStageEl.classList.toggle('drop-active', inside);
      }
    };

    const onUp = (upEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      springStageEl.classList.remove('drop-active');

      if (ghost) {
        ghost.remove();
        ghost = null;
      }

      if (!isDragging) {
        // 短按視為直接點擊掛上
        addWeightToSpring(weightValue);
      } else {
        const rect = springStageEl.getBoundingClientRect();
        const inside =
          upEvent.clientX >= rect.left &&
          upEvent.clientX <= rect.right &&
          upEvent.clientY >= rect.top &&
          upEvent.clientY <= rect.bottom;
        if (inside) {
          addWeightToSpring(weightValue);
        }
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  });
});

document.getElementById('removeLastWeight').addEventListener('click', () => {
  springState.weights.pop();
  updateSpringPhysics();
});

document.getElementById('clearWeights').addEventListener('click', () => {
  springState.weights = [];
  updateSpringPhysics();
});

document.getElementById('resetSpring').addEventListener('click', () => {
  springState.weights = [];
  springState.permanentDeform = 0;
  springState.records = [];
  updateSpringPhysics();
  renderTable();
  renderChart();
});

springPresetEl.addEventListener('change', (e) => {
  springState.presetKey = e.target.value;
  springState.weights = [];
  springState.permanentDeform = 0;
  springState.records = [];
  updateSpringPhysics();
  renderTable();
  renderChart();
});

document.getElementById('recordPointBtn').addEventListener('click', () => {
  const preset = SPRING_PRESETS[springState.presetKey];
  const mass = getTotalMass();
  const len = springState.targetLen;
  const ext = len - preset.baseLength;
  springState.records.push({
    mass,
    length: len,
    ext,
    fatigued: mass > preset.elasticLimit || springState.permanentDeform > 0,
  });
  renderTable();
  renderChart();
});

// ==========================================
// 實驗二：相反的力拔河實驗
// ==========================================
const tugState = {
  leftForce: 0,
  rightForce: 0,
  leftWeights: [],
  rightWeights: [],
  cartX: 380,       // 中心為 380，範圍 120 ~ 640
  velocity: 0,
  running: false,
};

const tugArenaEl = document.querySelector('.tug-arena');
const leftDropOverlayEl = document.getElementById('leftDropOverlay');
const rightDropOverlayEl = document.getElementById('rightDropOverlay');
const leftAnimalsSvgEl = document.getElementById('leftAnimalsSvg');
const rightAnimalsSvgEl = document.getElementById('rightAnimalsSvg');
const leftGripOverlayEl = document.getElementById('leftGripOverlay');
const rightGripOverlayEl = document.getElementById('rightGripOverlay');

const leftForceTextEl = document.getElementById('leftForceText');
const rightForceTextEl = document.getElementById('rightForceText');
const balancePromptEl = document.getElementById('balancePrompt');
const tugCartEl = document.getElementById('tugCart');
const leftArrowLineEl = document.getElementById('leftArrowLine');
const leftArrowHeadEl = document.getElementById('leftArrowHead');
const rightArrowLineEl = document.getElementById('rightArrowLine');
const rightArrowHeadEl = document.getElementById('rightArrowHead');
const tugStartBtn = document.getElementById('tugStartBtn');

function updateTugUI() {
  const { leftForce, rightForce } = tugState;
  leftForceTextEl.textContent = `${leftForce} gw`;
  rightForceTextEl.textContent = `${rightForce} gw`;

  const diff = Math.abs(leftForce - rightForce);
  if (diff === 0) {
    balancePromptEl.className = 'balance-prompt balanced';
    balancePromptEl.textContent = `兩力平衡！左側 (${leftForce} gw) = 右側 (${rightForce} gw)，合力為 0 gw，白布停在中心紅線上保持靜止。`;
  } else if (leftForce > rightForce) {
    balancePromptEl.className = 'balance-prompt unbalanced';
    balancePromptEl.textContent = `左側力量較大（合力向左 ${diff} gw）—— 右側還需要再加上 ${diff} gw 才會平衡！`;
  } else {
    balancePromptEl.className = 'balance-prompt unbalanced';
    balancePromptEl.textContent = `右側力量較大（合力向右 ${diff} gw）—— 左側還需要再加上 ${diff} gw 才會平衡！`;
  }

  renderTugArrows();
  renderTugBaskets();
}

const ANIMAL_SCALE = {
  mouse: 0.78,
  cat: 0.9,
  dog: 1.0,
  horse: 1.15,
  elephant: 1.26,
};

const ANIMAL_WIDTH = {
  mouse: 42,
  cat: 48,
  dog: 54,
  horse: 62,
  elephant: 70,
};

function getAnimalSvgContent(type) {
  switch (type) {
    case 'mouse':
      return `
        <!-- 尾巴 -->
        <path d="M 14 8 Q 26 6 24 -4 Q 22 -10 27 -12" fill="none" stroke="#f472b6" stroke-width="2.2" stroke-linecap="round" />
        <!-- 後耳與後腳 -->
        <circle cx="-6" cy="-11" r="6.5" fill="#94a3b8" />
        <ellipse cx="7" cy="15" rx="4" ry="2.5" fill="#64748b" />
        <ellipse cx="-7" cy="15" rx="4" ry="2.5" fill="#64748b" />
        <!-- 身體與頭部立體層次 -->
        <ellipse cx="3" cy="6" rx="14" ry="10" fill="#cbd5e1" stroke="#475569" stroke-width="1.2" />
        <ellipse cx="2" cy="8" rx="9" ry="5.5" fill="#f1f5f9" />
        <path d="M -3 -4 Q -17 -3 -22 4 Q -17 11 -3 11 Z" fill="#cbd5e1" stroke="#475569" stroke-width="1.2" />
        <!-- 前耳 -->
        <circle cx="-1" cy="-10" r="7" fill="#94a3b8" stroke="#475569" stroke-width="1.1" />
        <circle cx="-1.5" cy="-9.5" r="4.2" fill="#fbcfe8" />
        <!-- 鼻眼鬍鬚 -->
        <circle cx="-22" cy="4" r="2.2" fill="#f472b6" />
        <circle cx="-13" cy="1" r="2" fill="#0f172a" />
        <circle cx="-13.6" cy="0.3" r="0.7" fill="#ffffff" />
        <path d="M -18 5 L -26 3 M -18 6 L -26 7" stroke="#475569" stroke-width="0.9" stroke-linecap="round" />
      `;
    case 'cat':
      return `
        <!-- 翹尾巴 -->
        <path d="M 13 6 Q 25 2 22 -11 Q 20 -16 24 -17" fill="none" stroke="#ea580c" stroke-width="4" stroke-linecap="round" />
        <!-- 後腳與後耳 -->
        <rect x="6" y="10" width="5" height="9" rx="2.5" fill="#c2410c" />
        <rect x="-10" y="10" width="5" height="9" rx="2.5" fill="#c2410c" />
        <polygon points="-13,-8 -9,-20 -3,-11" fill="#c2410c" />
        <!-- 身體 -->
        <ellipse cx="3" cy="7" rx="13" ry="9" fill="#fb923c" stroke="#9a3412" stroke-width="1.2" />
        <ellipse cx="-2" cy="10" rx="6" ry="5" fill="#fff7ed" />
        <!-- 前腳 -->
        <rect x="9" y="11" width="5" height="9" rx="2.5" fill="#fb923c" stroke="#9a3412" stroke-width="1" />
        <rect x="-7" y="11" width="5" height="9" rx="2.5" fill="#fb923c" stroke="#9a3412" stroke-width="1" />
        <ellipse cx="-5.5" cy="19.5" rx="3" ry="1.8" fill="#ffffff" />
        <ellipse cx="10.5" cy="19.5" rx="3" ry="1.8" fill="#ffffff" />
        <!-- 頭部與條紋 -->
        <circle cx="-11" cy="-1" r="10" fill="#fb923c" stroke="#9a3412" stroke-width="1.2" />
        <polygon points="-8,-9 -2,-21 2,-9" fill="#fb923c" stroke="#9a3412" stroke-width="1.1" />
        <polygon points="-6,-10 -2,-17 0,-10" fill="#fbcfe8" />
        <path d="M 1 -1 L 3 3 M 6 -1 L 8 3" stroke="#c2410c" stroke-width="1.8" stroke-linecap="round" />
        <!-- 臉部 -->
        <ellipse cx="-16" cy="2" rx="4.5" ry="3.5" fill="#fff7ed" />
        <circle cx="-15" cy="-2" r="2" fill="#0f172a" />
        <circle cx="-15.6" cy="-2.7" r="0.7" fill="#ffffff" />
        <polygon points="-20,1 -18,3 -21,3" fill="#f43f5e" />
        <path d="M -17 3 L -25 2 M -17 4.5 L -25 5.5" stroke="#7c2d12" stroke-width="0.9" stroke-linecap="round" />
      `;
    case 'dog':
      return `
        <!-- 尾巴 -->
        <path d="M 14 4 Q 24 -2 23 -9" fill="none" stroke="#92400e" stroke-width="4.2" stroke-linecap="round" />
        <!-- 後腿 -->
        <rect x="7" y="10" width="5.5" height="10" rx="2.5" fill="#78350f" />
        <rect x="-9" y="10" width="5.5" height="10" rx="2.5" fill="#78350f" />
        <!-- 身體 -->
        <ellipse cx="3" cy="6" rx="14" ry="9.5" fill="#d97706" stroke="#78350f" stroke-width="1.2" />
        <ellipse cx="1" cy="9" rx="8" ry="5" fill="#fde68a" />
        <!-- 前腿 -->
        <rect x="10" y="10" width="5.5" height="11" rx="2.5" fill="#d97706" stroke="#78350f" stroke-width="1.1" />
        <rect x="-6" y="10" width="5.5" height="11" rx="2.5" fill="#d97706" stroke="#78350f" stroke-width="1.1" />
        <!-- 項圈與鈴鐺 -->
        <path d="M -9 3 Q -4 8 0 4" fill="none" stroke="#dc2626" stroke-width="3.2" stroke-linecap="round" />
        <circle cx="-6" cy="7.5" r="2.2" fill="#facc15" stroke="#ca8a04" stroke-width="0.7" />
        <!-- 頭部與嘴部 -->
        <circle cx="-11" cy="-3" r="9.5" fill="#d97706" stroke="#78350f" stroke-width="1.2" />
        <ellipse cx="-18" cy="0" rx="6" ry="4.5" fill="#fde68a" stroke="#78350f" stroke-width="1" />
        <!-- 垂耳 -->
        <ellipse cx="-5" cy="-1" rx="4.2" ry="7.5" transform="rotate(-12 -5 -1)" fill="#92400e" stroke="#78350f" stroke-width="1" />
        <!-- 眼鼻 -->
        <circle cx="-22" cy="-1" r="2.4" fill="#0f172a" />
        <circle cx="-15" cy="-5" r="2.1" fill="#0f172a" />
        <circle cx="-15.6" cy="-5.7" r="0.8" fill="#ffffff" />
      `;
    case 'horse':
      return `
        <!-- 馬尾 -->
        <path d="M 15 1 Q 27 3 25 16 Q 21 12 18 14 Z" fill="#451a03" />
        <!-- 後腿 -->
        <rect x="8" y="9" width="4.5" height="12" rx="2" fill="#7c2d12" />
        <rect x="-8" y="9" width="4.5" height="12" rx="2" fill="#7c2d12" />
        <!-- 身體與長頸 -->
        <ellipse cx="4" cy="4" rx="14.5" ry="9" fill="#b45309" stroke="#78350f" stroke-width="1.2" />
        <path d="M -5 4 L -12 -11 L -4 -14 L 3 1 Z" fill="#b45309" stroke="#78350f" stroke-width="1.1" />
        <!-- 鬃毛 -->
        <path d="M -4 -14 Q 3 -10 4 -2 L 0 0 Q -2 -7 -6 -11 Z" fill="#451a03" />
        <!-- 前腿與馬蹄 -->
        <rect x="11" y="9" width="4.8" height="12.5" rx="2" fill="#b45309" stroke="#78350f" stroke-width="1" />
        <rect x="-5" y="9" width="4.8" height="12.5" rx="2" fill="#b45309" stroke="#78350f" stroke-width="1" />
        <rect x="-5.5" y="19" width="5.5" height="3" rx="1" fill="#1e293b" />
        <rect x="10.5" y="19" width="5.5" height="3" rx="1" fill="#1e293b" />
        <!-- 頭部 -->
        <path d="M -6 -15 L -22 -9 Q -25 -5 -21 -2 L -7 -6 Z" fill="#b45309" stroke="#78350f" stroke-width="1.2" />
        <polygon points="-8,-14 -5,-22 -2,-13" fill="#b45309" stroke="#78350f" stroke-width="1" />
        <circle cx="-13" cy="-11" r="1.9" fill="#0f172a" />
        <circle cx="-13.5" cy="-11.6" r="0.7" fill="#ffffff" />
        <circle cx="-21.5" cy="-5.5" r="1.1" fill="#451a03" />
      `;
    case 'elephant':
      return `
        <!-- 尾巴 -->
        <path d="M 17 2 Q 24 5 23 12" fill="none" stroke="#475569" stroke-width="2.4" stroke-linecap="round" />
        <!-- 後腳 -->
        <rect x="7" y="8" width="7" height="13" rx="2.5" fill="#475569" />
        <rect x="-9" y="8" width="7" height="13" rx="2.5" fill="#475569" />
        <!-- 身體 -->
        <ellipse cx="4" cy="3" rx="16" ry="12" fill="#64748b" stroke="#334155" stroke-width="1.3" />
        <!-- 前腳與趾甲 -->
        <rect x="10" y="9" width="7.2" height="13" rx="2.5" fill="#64748b" stroke="#334155" stroke-width="1.1" />
        <rect x="-6" y="9" width="7.2" height="13" rx="2.5" fill="#64748b" stroke="#334155" stroke-width="1.1" />
        <path d="M -5 20.5 A 1.5 1.5 0 0 1 -2 20.5 M 11 20.5 A 1.5 1.5 0 0 1 14 20.5" stroke="#e2e8f0" stroke-width="1.6" stroke-linecap="round" />
        <!-- 頭與長鼻子 -->
        <circle cx="-11" cy="-3" r="10.5" fill="#64748b" stroke="#334155" stroke-width="1.3" />
        <path d="M -20 -1 Q -27 4 -24 12 Q -22 15 -18 12" fill="none" stroke="#64748b" stroke-width="5.2" stroke-linecap="round" />
        <path d="M -20 -1 Q -27 4 -24 12 Q -22 15 -18 12" fill="none" stroke="#94a3b8" stroke-width="2" stroke-linecap="round" />
        <!-- 象牙 -->
        <path d="M -18 3 Q -24 6 -25 2" fill="none" stroke="#fefce8" stroke-width="2.6" stroke-linecap="round" />
        <!-- 大耳朵（立體兩層） -->
        <ellipse cx="-4" cy="-3" rx="7" ry="10" fill="#94a3b8" stroke="#334155" stroke-width="1.1" />
        <ellipse cx="-3" cy="-2.5" rx="4.2" ry="6.5" fill="#cbd5e1" />
        <!-- 眼睛 -->
        <circle cx="-15.5" cy="-6" r="1.9" fill="#0f172a" />
        <circle cx="-16" cy="-6.6" r="0.7" fill="#ffffff" />
      `;
    default:
      return '';
  }
}

// 初始化選手區手繪動物圖示
document.querySelectorAll('[data-animal-icon]').forEach((svgEl) => {
  svgEl.innerHTML = getAnimalSvgContent(svgEl.dataset.animalIcon);
});

// 疊在麻繩上方的「抓握／咬住／捲住」立體細節（以面向左邊的右側動物為基準，左側自動水平翻轉）
function getAnimalGripSvg(type) {
  switch (type) {
    case 'mouse':
      // 小老鼠用兩隻前爪抓住麻繩並露出小白牙咬住
      return `
        <path d="M -8 5 Q -12 -1 -15 -2" fill="none" stroke="#cbd5e1" stroke-width="3.2" stroke-linecap="round" />
        <ellipse cx="-16" cy="-1" rx="3" ry="2.2" fill="#fbcfe8" stroke="#475569" stroke-width="0.9" />
        <ellipse cx="-11" cy="1" rx="2.8" ry="2" fill="#f1f5f9" stroke="#475569" stroke-width="0.9" />
        <rect x="-18" y="-3" width="2.4" height="3.2" rx="0.6" fill="#ffffff" stroke="#475569" stroke-width="0.6" />
      `;
    case 'cat':
      // 橘貓伸出兩隻白手套前爪緊緊抱抓麻繩
      return `
        <path d="M -6 8 Q -12 3 -15 -1" fill="none" stroke="#fb923c" stroke-width="4.5" stroke-linecap="round" />
        <ellipse cx="-16" cy="-1.5" rx="3.8" ry="2.8" fill="#ffffff" stroke="#9a3412" stroke-width="1" />
        <ellipse cx="-10" cy="1" rx="3.4" ry="2.6" fill="#ffffff" stroke="#9a3412" stroke-width="1" />
      `;
    case 'dog':
      // 小狗前爪踏住並露出白牙咬緊麻繩
      return `
        <path d="M -8 7 Q -13 2 -16 -1" fill="none" stroke="#d97706" stroke-width="4.5" stroke-linecap="round" />
        <ellipse cx="-16.5" cy="-1.5" rx="3.6" ry="2.6" fill="#fde68a" stroke="#78350f" stroke-width="1" />
        <!-- 咬住繩子的上下白牙 -->
        <polygon points="-22,-4 -19,-4 -20.5,-1" fill="#ffffff" stroke="#78350f" stroke-width="0.6" />
        <polygon points="-21,3 -18,3 -19.5,0.5" fill="#ffffff" stroke="#78350f" stroke-width="0.6" />
      `;
    case 'horse':
      // 駿馬伸出馬蹄勾拉並咬住麻繩
      return `
        <path d="M -19 -2 Q -22 1 -18 3" fill="none" stroke="#fde68a" stroke-width="2" stroke-linecap="round" />
        <path d="M -7 7 Q -13 3 -15 -1" fill="none" stroke="#b45309" stroke-width="4.5" stroke-linecap="round" />
        <rect x="-17.5" y="-3" width="4.5" height="3.5" rx="1.2" fill="#1e293b" />
      `;
    case 'elephant':
      // 大象用長鼻子直接繞著麻繩捲住一圈
      return `
        <path d="M -18 -5 Q -26 -3 -25 2 Q -23 6 -18 2 Q -16 -1 -20 -1" fill="none" stroke="#64748b" stroke-width="5.4" stroke-linecap="round" />
        <path d="M -18 -5 Q -26 -3 -25 2 Q -23 6 -18 2" fill="none" stroke="#94a3b8" stroke-width="2" stroke-linecap="round" />
      `;
    default:
      return '';
  }
}

function renderTugBaskets() {
  const groundRelY = 24; // tugCart 在 y=132，地面線在 y=156，相對距離為 24

  const buildSideHtml = (list, side) => {
    const isLeft = side === 'left';
    const labelColor = isLeft ? '#1d4ed8' : '#b91c1c';
    const borderColor = isLeft ? '#bfdbfe' : '#fecaca';
    let cursor = 34;

    const bodyParts = [];
    const gripParts = [];

    list.slice(0, 5).forEach((item, idx) => {
      const scale = ANIMAL_SCALE[item.type] || 1;
      const width = ANIMAL_WIDTH[item.type] || 52;
      const centerDist = cursor + width / 2;
      cursor += width + 10;

      const x = isLeft ? -centerDist : centerDist;
      const animalY = groundRelY - 22 * scale; // 腳底對齊地面線
      // 左側動物面向右（中心紅線）並向左後傾；右側動物面向左（中心紅線）並向右後傾
      const bodyTransform = isLeft
        ? `translate(0, ${animalY}) rotate(-8) scale(-${scale}, ${scale})`
        : `translate(0, ${animalY}) rotate(8) scale(${scale})`;

      bodyParts.push(`
        <g class="rope-animal" data-side="${side}" data-index="${idx}" transform="translate(${x}, 0)" style="cursor:pointer;">
          <title>點擊移除 ${item.name} (${item.weight} gw)</title>
          <ellipse cx="0" cy="${groundRelY}" rx="${16 * scale}" ry="4" fill="#0f172a" fill-opacity="0.22" />
          <g transform="${bodyTransform}" filter="url(#animal3dShadow)">
            ${getAnimalSvgContent(item.type)}
          </g>
          <rect x="-22" y="${groundRelY + 8}" width="44" height="18" rx="9" fill="#ffffff" stroke="${borderColor}" stroke-width="1.2" />
          <text x="0" y="${groundRelY + 21}" text-anchor="middle" font-size="11" font-weight="700" fill="${labelColor}">${item.weight}gw</text>
        </g>
      `);

      // 抓握／咬住／捲住麻繩的部件，精準落在 y=0 麻繩上方
      const gripTransform = isLeft
        ? `translate(${x}, 0) scale(-${scale}, ${scale})`
        : `translate(${x}, 0) scale(${scale})`;
      gripParts.push(`
        <g class="rope-animal" data-side="${side}" data-index="${idx}" transform="${gripTransform}" style="cursor:pointer;">
          ${getAnimalGripSvg(item.type)}
        </g>
      `);
    });

    return { bodyHtml: bodyParts.join(''), gripHtml: gripParts.join('') };
  };

  const leftData = buildSideHtml(tugState.leftWeights, 'left');
  const rightData = buildSideHtml(tugState.rightWeights, 'right');

  leftAnimalsSvgEl.innerHTML = leftData.bodyHtml;
  rightAnimalsSvgEl.innerHTML = rightData.bodyHtml;
  leftGripOverlayEl.innerHTML = leftData.gripHtml;
  rightGripOverlayEl.innerHTML = rightData.gripHtml;
}

function addTugWeight(side, animal) {
  if (side === 'left') {
    if (tugState.leftWeights.length >= 5 || tugState.leftForce + animal.weight > 500) return;
    tugState.leftWeights.push(animal);
    tugState.leftForce = Math.min(500, tugState.leftForce + animal.weight);
  } else {
    if (tugState.rightWeights.length >= 5 || tugState.rightForce + animal.weight > 500) return;
    tugState.rightWeights.push(animal);
    tugState.rightForce = Math.min(500, tugState.rightForce + animal.weight);
  }
  updateTugUI();
}

// 點擊拔河繩上的動物直接移除
[leftAnimalsSvgEl, rightAnimalsSvgEl, leftGripOverlayEl, rightGripOverlayEl].forEach((groupEl) => {
  groupEl.addEventListener('click', (e) => {
    const target = e.target.closest('.rope-animal');
    if (!target) return;
    const side = target.dataset.side;
    const idx = Number(target.dataset.index);
    if (side === 'left') {
      const removed = tugState.leftWeights.splice(idx, 1)[0];
      tugState.leftForce = Math.max(0, tugState.leftForce - (removed ? removed.weight : 0));
    } else {
      const removed = tugState.rightWeights.splice(idx, 1)[0];
      tugState.rightForce = Math.max(0, tugState.rightForce - (removed ? removed.weight : 0));
    }
    updateTugUI();
  });
});

// 拔河動物選手區直接拖曳到拔河繩左/右半邊
document.querySelectorAll('.tug-draggable').forEach((el) => {
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const animal = {
      weight: Number(el.dataset.weight),
      type: el.dataset.type || 'mouse',
      name: el.dataset.name || '動物',
    };
    const ghost = el.cloneNode(true);
    ghost.classList.add('drag-ghost');
    ghost.style.left = `${e.clientX}px`;
    ghost.style.top = `${e.clientY}px`;
    document.body.appendChild(ghost);

    const getDropSide = (x, y) => {
      const r = tugArenaEl.getBoundingClientRect();
      if (x < r.left || x > r.right || y < r.top || y > r.bottom) return null;
      return x < r.left + r.width / 2 ? 'left' : 'right';
    };

    const onMove = (moveEvent) => {
      ghost.style.left = `${moveEvent.clientX}px`;
      ghost.style.top = `${moveEvent.clientY}px`;
      const side = getDropSide(moveEvent.clientX, moveEvent.clientY);
      leftDropOverlayEl.setAttribute('fill-opacity', side === 'left' ? '0.12' : '0');
      rightDropOverlayEl.setAttribute('fill-opacity', side === 'right' ? '0.12' : '0');
    };

    const onUp = (upEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      leftDropOverlayEl.setAttribute('fill-opacity', '0');
      rightDropOverlayEl.setAttribute('fill-opacity', '0');
      ghost.remove();

      const side = getDropSide(upEvent.clientX, upEvent.clientY);
      if (side) {
        addTugWeight(side, animal);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  });
});

function renderTugArrows() {
  const cx = tugState.cartX;
  const arrowY = 62; // 明確位於麻繩上方，不被繩子擋住
  const leftLen = tugState.leftForce > 0 ? Math.max(24, Math.min(150, (tugState.leftForce / 500) * 150)) : 0;
  const rightLen = tugState.rightForce > 0 ? Math.max(24, Math.min(150, (tugState.rightForce / 500) * 150)) : 0;

  if (leftLen > 0) {
    const x1 = cx - 32;
    const x2 = x1 - leftLen;
    leftArrowLineEl.setAttribute('x1', x1);
    leftArrowLineEl.setAttribute('y1', arrowY);
    leftArrowLineEl.setAttribute('x2', x2);
    leftArrowLineEl.setAttribute('y2', arrowY);
    leftArrowHeadEl.setAttribute('points', `${x2},${arrowY - 10} ${x2 - 16},${arrowY} ${x2},${arrowY + 10}`);
    leftArrowLineEl.style.display = 'inline';
    leftArrowHeadEl.style.display = 'inline';
  } else {
    leftArrowLineEl.style.display = 'none';
    leftArrowHeadEl.style.display = 'none';
  }

  if (rightLen > 0) {
    const x1 = cx + 32;
    const x2 = x1 + rightLen;
    rightArrowLineEl.setAttribute('x1', x1);
    rightArrowLineEl.setAttribute('y1', arrowY);
    rightArrowLineEl.setAttribute('x2', x2);
    rightArrowLineEl.setAttribute('y2', arrowY);
    rightArrowHeadEl.setAttribute('points', `${x2},${arrowY - 10} ${x2 + 16},${arrowY} ${x2},${arrowY + 10}`);
    rightArrowLineEl.style.display = 'inline';
    rightArrowHeadEl.style.display = 'inline';
  } else {
    rightArrowLineEl.style.display = 'none';
    rightArrowHeadEl.style.display = 'none';
  }

  tugCartEl.setAttribute('transform', `translate(${cx}, 132)`);
}

tugStartBtn.addEventListener('click', () => {
  tugState.running = !tugState.running;
  tugStartBtn.textContent = tugState.running ? '暫停拔河' : '開始拔河（釋放）';
});

document.getElementById('tugResetBtn').addEventListener('click', () => {
  tugState.running = false;
  tugState.cartX = 380;
  tugState.velocity = 0;
  tugState.leftForce = 0;
  tugState.rightForce = 0;
  tugState.leftWeights = [];
  tugState.rightWeights = [];
  tugStartBtn.textContent = '開始拔河（釋放）';
  updateTugUI();
});

// ==========================================
// 動畫迴圈
// ==========================================
function animate() {
  // 實驗一平滑動畫
  const diff = springState.targetLen - springState.currentDisplayLen;
  if (Math.abs(diff) > 0.01) {
    springState.currentDisplayLen += diff * 0.18;
    renderSpringSvg(springState.currentDisplayLen);
  }

  // 實驗二拔河運動
  if (tugState.running) {
    const netForce = tugState.rightForce - tugState.leftForce;
    tugState.velocity = (tugState.velocity + netForce * 0.004) * 0.92;
    tugState.cartX = Math.max(120, Math.min(640, tugState.cartX + tugState.velocity));
    if (tugState.cartX === 120 || tugState.cartX === 640) {
      tugState.velocity = 0;
    }
    renderTugArrows();
  }

  requestAnimationFrame(animate);
}

// 初始化
initRuler();
updateSpringPhysics();
renderSpringSvg(springState.currentDisplayLen);
renderChart();
updateTugUI();
requestAnimationFrame(animate);
