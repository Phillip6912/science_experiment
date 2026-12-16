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
const ropeTensionLinesEl = document.getElementById('ropeTensionLines');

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
        <!-- 捲曲立體尾巴 -->
        <path d="M 14 7 Q 25 9 27 -1 Q 28 -8 22 -10" fill="none" stroke="#f472b6" stroke-width="2.4" stroke-linecap="round" />
        <!-- 後耳與後蹬腿 -->
        <circle cx="-6" cy="-12" r="6.8" fill="#64748b" stroke="#475569" stroke-width="1" />
        <path d="M 5 11 L 12 18 L 16 18" fill="none" stroke="#64748b" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" />
        <!-- 圓胖立體身軀與高光 -->
        <ellipse cx="2" cy="5" rx="14" ry="9.5" fill="url(#mouseBodyGrad)" stroke="#475569" stroke-width="1.2" />
        <ellipse cx="1" cy="7.5" rx="8.5" ry="5" fill="#f8fafc" opacity="0.85" />
        <!-- 前傾頭吻部 -->
        <path d="M -2 -5 Q -17 -4 -23 3 Q -17 10 -2 10 Z" fill="url(#mouseBodyGrad)" stroke="#475569" stroke-width="1.2" />
        <!-- 前腳往前抵地 -->
        <path d="M -6 10 L -13 18 L -17 18" fill="none" stroke="#94a3b8" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" />
        <!-- 前耳雙層耳廓 -->
        <circle cx="-1" cy="-11" r="7.2" fill="#94a3b8" stroke="#475569" stroke-width="1.1" />
        <circle cx="-1.5" cy="-10.5" r="4.4" fill="#fbcfe8" />
        <circle cx="-1.8" cy="-10.2" r="2.2" fill="#f9a8d4" />
        <!-- 鼻眼鬍鬚（專注發力眼） -->
        <circle cx="-23" cy="3" r="2.3" fill="#ec4899" />
        <path d="M -15 0 Q -13 -2 -11 0" fill="none" stroke="#0f172a" stroke-width="1.7" stroke-linecap="round" />
        <circle cx="-13" cy="1.2" r="1.4" fill="#0f172a" />
        <circle cx="-13.4" cy="0.8" r="0.5" fill="#ffffff" />
        <path d="M -18 4.5 L -26 2.5 M -18 6 L -26 6.8" stroke="#475569" stroke-width="0.9" stroke-linecap="round" />
      `;
    case 'cat':
      return `
        <!-- 用力甩動的條紋尾巴 -->
        <path d="M 13 4 Q 25 2 24 -10 Q 23 -16 27 -17" fill="none" stroke="#c2410c" stroke-width="4.2" stroke-linecap="round" />
        <path d="M 17 -1 L 20 1 M 22 -7 L 25 -6" stroke="#7c2d12" stroke-width="1.4" stroke-linecap="round" />
        <!-- 後腿蹬地弓箭步 -->
        <path d="M 8 9 L 15 19 L 19 19" fill="none" stroke="#9a3412" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round" />
        <ellipse cx="18" cy="19.5" rx="3" ry="1.8" fill="#ffffff" />
        <!-- 後耳 -->
        <polygon points="-13,-9 -8,-21 -2,-11" fill="#c2410c" stroke="#9a3412" stroke-width="1" />
        <!-- 身體立體漸層與胸腹白毛 -->
        <ellipse cx="2" cy="6" rx="13.5" ry="9" fill="url(#catBodyGrad)" stroke="#9a3412" stroke-width="1.2" />
        <ellipse cx="-3" cy="9" rx="6.5" ry="5" fill="#fff7ed" />
        <!-- 虎斑條紋 -->
        <path d="M 0 -2 L 2 3 M 5 -2 L 7 3 M 10 0 L 11 4" stroke="#c2410c" stroke-width="1.8" stroke-linecap="round" />
        <!-- 前腳往前踩死煞車 -->
        <path d="M -6 10 L -13 19 L -17 19" fill="none" stroke="#fb923c" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round" />
        <ellipse cx="-16" cy="19.5" rx="3.2" ry="1.8" fill="#ffffff" stroke="#9a3412" stroke-width="0.8" />
        <!-- 頭部與前耳 -->
        <circle cx="-11" cy="-2" r="10" fill="url(#catBodyGrad)" stroke="#9a3412" stroke-width="1.2" />
        <polygon points="-7,-10 -1,-22 3,-9" fill="#fb923c" stroke="#9a3412" stroke-width="1.1" />
        <polygon points="-5,-11 -1,-18 1,-10" fill="#fbcfe8" />
        <!-- 專注瞇眼（> < 用力感）、嘴吻與鬍鬚 -->
        <ellipse cx="-16.5" cy="1.5" rx="4.8" ry="3.5" fill="#fff7ed" />
        <path d="M -17 -3 L -14 -1.5 L -17 0" fill="none" stroke="#0f172a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
        <polygon points="-21,0.5 -19,2.5 -22,2.5" fill="#f43f5e" />
        <path d="M -18 2.5 L -26 1.5 M -18 4 L -26 5" stroke="#7c2d12" stroke-width="0.9" stroke-linecap="round" />
      `;
    case 'dog':
      return `
        <!-- 緊繃翹尾 -->
        <path d="M 14 2 Q 24 -4 25 -11" fill="none" stroke="#78350f" stroke-width="4.2" stroke-linecap="round" />
        <!-- 後腿用力後蹬 -->
        <path d="M 8 9 L 15 19 L 19 19" fill="none" stroke="#78350f" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
        <!-- 身體肌肉漸層 -->
        <ellipse cx="2" cy="5.5" rx="14" ry="9.2" fill="url(#dogBodyGrad)" stroke="#78350f" stroke-width="1.2" />
        <ellipse cx="0" cy="8.5" rx="8.2" ry="4.8" fill="#fef3c7" />
        <!-- 前腿往前死抵地面 -->
        <path d="M -6 9 L -13 19 L -17 19" fill="none" stroke="#d97706" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
        <!-- 反光紅項圈與立體金鈴鐺 -->
        <path d="M -9 2 Q -4 7 1 3" fill="none" stroke="#dc2626" stroke-width="3.5" stroke-linecap="round" />
        <circle cx="-6" cy="7" r="2.5" fill="#facc15" stroke="#a16207" stroke-width="0.8" />
        <circle cx="-6.6" cy="6.4" r="0.7" fill="#ffffff" />
        <!-- 頭部、上揚嘴部與立體垂耳 -->
        <circle cx="-11" cy="-3.5" r="9.5" fill="url(#dogBodyGrad)" stroke="#78350f" stroke-width="1.2" />
        <ellipse cx="-18" cy="-0.5" rx="6.2" ry="4.4" fill="#fde68a" stroke="#78350f" stroke-width="1" />
        <ellipse cx="-4.5" cy="-1" rx="4.4" ry="7.8" transform="rotate(-16 -4.5 -1)" fill="#92400e" stroke="#78350f" stroke-width="1" />
        <!-- 皺眉發力眼神與鼻頭 -->
        <circle cx="-22.5" cy="-1.5" r="2.4" fill="#0f172a" />
        <circle cx="-23" cy="-2.2" r="0.7" fill="#ffffff" />
        <circle cx="-15" cy="-5.2" r="2" fill="#0f172a" />
        <circle cx="-15.5" cy="-5.8" r="0.7" fill="#ffffff" />
        <path d="M -18 -8 L -13 -6.8" stroke="#451a03" stroke-width="1.4" stroke-linecap="round" />
      `;
    case 'horse':
      return `
        <!-- 飛揚馬尾 -->
        <path d="M 15 0 Q 28 2 27 16 Q 22 12 18 15 Z" fill="#451a03" />
        <!-- 後腿弓步蹬地 -->
        <path d="M 9 8 L 16 19 L 19 20" fill="none" stroke="#78350f" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round" />
        <rect x="16" y="18.5" width="5.2" height="3" rx="1" fill="#1e293b" />
        <!-- 健壯馬身與肩肌 -->
        <ellipse cx="3" cy="3.5" rx="14.5" ry="9" fill="url(#horseBodyGrad)" stroke="#78350f" stroke-width="1.2" />
        <path d="M -5 4 L -13 -11 L -4 -14 L 4 1 Z" fill="url(#horseBodyGrad)" stroke="#78350f" stroke-width="1.1" />
        <!-- 分束鬃毛 -->
        <path d="M -4 -14 Q 3 -10 5 -2 L 1 0 Q -2 -7 -6 -11 Z" fill="#451a03" />
        <path d="M -2 -12 L 4 -9 M 0 -8 L 5 -5" stroke="#78350f" stroke-width="1" />
        <!-- 前腿煞車踏地 -->
        <path d="M -6 8 L -13 19 L -16 20" fill="none" stroke="#b45309" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round" />
        <rect x="-18.5" y="18.5" width="5.2" height="3" rx="1" fill="#1e293b" />
        <!-- 馬頭、耳朵與發力眉眼 -->
        <path d="M -6 -15 L -22.5 -9 Q -25 -5 -21 -1.5 L -7 -5.5 Z" fill="url(#horseBodyGrad)" stroke="#78350f" stroke-width="1.2" />
        <polygon points="-8,-14 -5,-22 -2,-13" fill="#b45309" stroke="#78350f" stroke-width="1" />
        <path d="M -16 -13.5 L -11 -12" stroke="#451a03" stroke-width="1.4" stroke-linecap="round" />
        <circle cx="-13" cy="-10.8" r="1.9" fill="#0f172a" />
        <circle cx="-13.5" cy="-11.4" r="0.7" fill="#ffffff" />
        <circle cx="-21.5" cy="-5" r="1.2" fill="#451a03" />
      `;
    case 'elephant':
      return `
        <!-- 翹起小尾巴 -->
        <path d="M 17 1 Q 25 2 26 9" fill="none" stroke="#475569" stroke-width="2.6" stroke-linecap="round" />
        <!-- 後腳粗壯往後蹬 -->
        <path d="M 8 8 L 13 20" fill="none" stroke="#475569" stroke-width="7.2" stroke-linecap="round" />
        <path d="M 12 20.5 A 1.6 1.6 0 0 1 15.5 20.5" stroke="#e2e8f0" stroke-width="1.6" stroke-linecap="round" />
        <!-- 厚實立體象身 -->
        <ellipse cx="4" cy="2.5" rx="16.5" ry="12" fill="url(#elephantBodyGrad)" stroke="#334155" stroke-width="1.3" />
        <!-- 前腳往前抵地 -->
        <path d="M -5 8 L -11 20" fill="none" stroke="#64748b" stroke-width="7.2" stroke-linecap="round" />
        <path d="M -13.5 20.5 A 1.6 1.6 0 0 1 -10 20.5" stroke="#e2e8f0" stroke-width="1.6" stroke-linecap="round" />
        <!-- 頭與象鼻根部皺摺 -->
        <circle cx="-11" cy="-3.5" r="10.5" fill="url(#elephantBodyGrad)" stroke="#334155" stroke-width="1.3" />
        <path d="M -19 -2 Q -27 2 -25 10 Q -23 14 -19 11" fill="none" stroke="#64748b" stroke-width="5.2" stroke-linecap="round" />
        <path d="M -23 2 L -20 3 M -24 6 L -21 6.5" stroke="#334155" stroke-width="1" stroke-linecap="round" />
        <!-- 光澤象牙 -->
        <path d="M -18 3 Q -25 5.5 -26 1" fill="none" stroke="url(#tuskGrad)" stroke-width="3" stroke-linecap="round" />
        <!-- 立體大扇耳（雙層摺紋） -->
        <ellipse cx="-3.5" cy="-3" rx="7.2" ry="10.2" fill="#94a3b8" stroke="#334155" stroke-width="1.1" />
        <ellipse cx="-2.5" cy="-2.5" rx="4.4" ry="6.6" fill="#cbd5e1" />
        <!-- 專注使勁眼神 -->
        <path d="M -18 -8.5 L -13.5 -7" stroke="#1e293b" stroke-width="1.5" stroke-linecap="round" />
        <circle cx="-15.5" cy="-5.8" r="1.9" fill="#0f172a" />
        <circle cx="-16" cy="-6.4" r="0.7" fill="#ffffff" />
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

function getEffortMotionSvg(isLeft, scale, groundRelY) {
  const dir = isLeft ? -1 : 1; // 拉扯方向（左側向左 -1，右側向右 +1）
  const fx = -dir * 14 * scale; // 前腳抵地揚起塵土的位置
  const bx = dir * 18 * scale;  // 後腳蹬地揚起摩擦線的位置
  const topY = -20 * scale;

  return `
    <!-- 腳底蹬地與煞車摩擦動態線 -->
    <g opacity="0.75">
      <line x1="${fx - dir * 4}" y1="${groundRelY - 1}" x2="${fx - dir * 13}" y2="${groundRelY - 1}" stroke="#94a3b8" stroke-width="1.6" stroke-linecap="round" />
      <circle cx="${fx - dir * 10}" cy="${groundRelY - 5}" r="2.2" fill="#cbd5e1" />
      <circle cx="${fx - dir * 14}" cy="${groundRelY - 3}" r="1.6" fill="#e2e8f0" />
      <path d="M ${bx} ${groundRelY - 3} Q ${bx + dir * 6} ${groundRelY - 6} ${bx + dir * 10} ${groundRelY - 2}" fill="none" stroke="#94a3b8" stroke-width="1.5" stroke-linecap="round" />
    </g>
    <!-- 頭頂與身後用力拉扯動態線與小汗滴 -->
    <g opacity="0.85">
      <path d="M ${dir * 12 * scale} ${topY} L ${dir * 17 * scale} ${topY - 5}" stroke="#f59e0b" stroke-width="1.8" stroke-linecap="round" />
      <path d="M ${dir * 16 * scale} ${topY + 4} L ${dir * 22 * scale} ${topY + 2}" stroke="#f59e0b" stroke-width="1.8" stroke-linecap="round" />
      <path d="M ${dir * 6 * scale} ${topY - 2} Q ${dir * 8 * scale} ${topY - 7} ${dir * 10 * scale} ${topY - 2} Q ${dir * 8 * scale} ${topY + 1} ${dir * 6 * scale} ${topY - 2} Z" fill="#38bdf8" />
    </g>
  `;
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
        ? `translate(0, ${animalY}) rotate(-10) scale(-${scale}, ${scale})`
        : `translate(0, ${animalY}) rotate(10) scale(${scale})`;

      bodyParts.push(`
        <g class="rope-animal" data-side="${side}" data-index="${idx}" transform="translate(${x}, 0)" style="cursor:pointer;">
          <title>點擊移除 ${item.name} (${item.weight} gw)</title>
          <ellipse cx="0" cy="${groundRelY}" rx="${16 * scale}" ry="4" fill="#0f172a" fill-opacity="0.22" />
          ${getEffortMotionSvg(isLeft, scale, groundRelY)}
          <g class="rope-animal-body" data-side="${side}" data-base-transform="${bodyTransform}" transform="${bodyTransform}" filter="url(#animal3dShadow)">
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

  // 麻繩緊繃拉扯動態張力線（兩側都有施力時在白布與麻繩周圍呈現張力）
  if (tugState.leftForce > 0 || tugState.rightForce > 0) {
    let tensionHtml = '';
    if (tugState.leftForce > 0) {
      tensionHtml += `
        <path d="M -22 -10 L -36 -14 M -24 10 L -38 14" stroke="#3b82f6" stroke-width="2" stroke-linecap="round" opacity="0.8" />
      `;
    }
    if (tugState.rightForce > 0) {
      tensionHtml += `
        <path d="M 22 -10 L 36 -14 M 24 10 L 38 14" stroke="#ef4444" stroke-width="2" stroke-linecap="round" opacity="0.8" />
      `;
    }
    if (tugState.leftForce > 0 && tugState.rightForce > 0) {
      tensionHtml += `
        <line x1="-18" y1="-8" x2="-46" y2="-8" stroke="#f59e0b" stroke-width="1.5" stroke-dasharray="4 4" opacity="0.7" />
        <line x1="18" y1="-8" x2="46" y2="-8" stroke="#f59e0b" stroke-width="1.5" stroke-dasharray="4 4" opacity="0.7" />
      `;
    }
    ropeTensionLinesEl.innerHTML = tensionHtml;
  } else {
    ropeTensionLinesEl.innerHTML = '';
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
function animate(now = 0) {
  // 實驗一平滑動畫
  const diff = springState.targetLen - springState.currentDisplayLen;
  if (Math.abs(diff) > 0.01) {
    springState.currentDisplayLen += diff * 0.18;
    renderSpringSvg(springState.currentDisplayLen);
  }

  // 實驗二拔河運動與發力微幅律動
  if (tugState.running) {
    const netForce = tugState.rightForce - tugState.leftForce;
    tugState.velocity = (tugState.velocity + netForce * 0.004) * 0.92;
    tugState.cartX = Math.max(120, Math.min(640, tugState.cartX + tugState.velocity));
    if (tugState.cartX === 120 || tugState.cartX === 640) {
      tugState.velocity = 0;
    }
    renderTugArrows();

    // 動物發力拉扯呼吸律動
    const pulse = Math.sin(now * 0.012);
    document.querySelectorAll('.rope-animal-body').forEach((bodyEl, idx) => {
      const base = bodyEl.dataset.baseTransform || '';
      const sideDir = bodyEl.dataset.side === 'left' ? -1 : 1;
      const shiftX = sideDir * (1.2 + Math.sin(now * 0.014 + idx) * 1.4);
      const tilt = sideDir * pulse * 2.5;
      bodyEl.setAttribute('transform', `translate(${shiftX.toFixed(2)}, 0) rotate(${tilt.toFixed(2)}) ${base}`);
    });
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
