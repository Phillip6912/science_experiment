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

const leftDropZoneEl = document.getElementById('leftDropZone');
const rightDropZoneEl = document.getElementById('rightDropZone');
const leftBasketEl = document.getElementById('leftBasket');
const rightBasketEl = document.getElementById('rightBasket');
const leftAnimalsSvgEl = document.getElementById('leftAnimalsSvg');
const rightAnimalsSvgEl = document.getElementById('rightAnimalsSvg');

const leftForceTextEl = document.getElementById('leftForceText');
const rightForceTextEl = document.getElementById('rightForceText');
const leftForceBadgeEl = document.getElementById('leftForceBadge');
const rightForceBadgeEl = document.getElementById('rightForceBadge');
const leftForceSliderEl = document.getElementById('leftForceSlider');
const rightForceSliderEl = document.getElementById('rightForceSlider');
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
  leftForceBadgeEl.textContent = `${leftForce} gw`;
  rightForceBadgeEl.textContent = `${rightForce} gw`;
  leftForceSliderEl.value = leftForce;
  rightForceSliderEl.value = rightForce;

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

function renderTugBaskets() {
  const renderList = (list, side) => {
    if (list.length === 0) {
      return '<span class="basket-placeholder">把動物拖到這裡</span>';
    }
    return list
      .map(
        (item, idx) =>
          `<span class="basket-chip" data-side="${side}" data-index="${idx}" title="點擊拿掉 ${item.name}">${item.emoji} ${item.weight}g ✕</span>`
      )
      .join('');
  };
  leftBasketEl.innerHTML = renderList(tugState.leftWeights, 'left');
  rightBasketEl.innerHTML = renderList(tugState.rightWeights, 'right');

  // 在拔河繩兩側繪製動物圖示
  leftAnimalsSvgEl.innerHTML = tugState.leftWeights
    .slice(0, 6)
    .map((item, idx) => `<text x="${-70 - idx * 34}" y="-12" text-anchor="middle" font-size="24">${item.emoji}</text>`)
    .join('');
  rightAnimalsSvgEl.innerHTML = tugState.rightWeights
    .slice(0, 6)
    .map((item, idx) => `<text x="${70 + idx * 34}" y="-12" text-anchor="middle" font-size="24">${item.emoji}</text>`)
    .join('');
}

function addTugWeight(side, animal) {
  if (side === 'left') {
    if (tugState.leftForce + animal.weight > 500) return;
    tugState.leftWeights.push(animal);
    tugState.leftForce = Math.min(500, tugState.leftForce + animal.weight);
  } else {
    if (tugState.rightForce + animal.weight > 500) return;
    tugState.rightWeights.push(animal);
    tugState.rightForce = Math.min(500, tugState.rightForce + animal.weight);
  }
  updateTugUI();
}

// 點擊籃子裡的動物直接拿掉
[leftBasketEl, rightBasketEl].forEach((basket) => {
  basket.addEventListener('click', (e) => {
    const chip = e.target.closest('.basket-chip');
    if (!chip) return;
    const side = chip.dataset.side;
    const idx = Number(chip.dataset.index);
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

// 拔河動物選手區拖曳到左/右隊伍
document.querySelectorAll('.tug-draggable').forEach((el) => {
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const animal = {
      weight: Number(el.dataset.weight),
      emoji: el.dataset.emoji || '🐾',
      name: el.dataset.name || '動物',
    };
    const ghost = el.cloneNode(true);
    ghost.classList.add('drag-ghost');
    ghost.style.left = `${e.clientX}px`;
    ghost.style.top = `${e.clientY}px`;
    document.body.appendChild(ghost);

    const checkZone = (x, y, zoneEl) => {
      const r = zoneEl.getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    };

    const onMove = (moveEvent) => {
      ghost.style.left = `${moveEvent.clientX}px`;
      ghost.style.top = `${moveEvent.clientY}px`;
      leftDropZoneEl.classList.toggle('drop-active', checkZone(moveEvent.clientX, moveEvent.clientY, leftDropZoneEl));
      rightDropZoneEl.classList.toggle('drop-active', checkZone(moveEvent.clientX, moveEvent.clientY, rightDropZoneEl));
    };

    const onUp = (upEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      leftDropZoneEl.classList.remove('drop-active');
      rightDropZoneEl.classList.remove('drop-active');
      ghost.remove();

      if (checkZone(upEvent.clientX, upEvent.clientY, leftDropZoneEl)) {
        addTugWeight('left', animal);
      } else if (checkZone(upEvent.clientX, upEvent.clientY, rightDropZoneEl)) {
        addTugWeight('right', animal);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  });
});

function renderTugArrows() {
  const cx = tugState.cartX;
  const leftLen = Math.min(140, (tugState.leftForce / 500) * 140);
  const rightLen = Math.min(140, (tugState.rightForce / 500) * 140);

  if (leftLen > 0) {
    const x1 = cx - 45;
    const x2 = x1 - leftLen;
    leftArrowLineEl.setAttribute('x1', x1);
    leftArrowLineEl.setAttribute('x2', x2);
    leftArrowHeadEl.setAttribute('points', `${x2},95 ${x2 - 16},105 ${x2},115`);
    leftArrowLineEl.style.display = 'inline';
    leftArrowHeadEl.style.display = 'inline';
  } else {
    leftArrowLineEl.style.display = 'none';
    leftArrowHeadEl.style.display = 'none';
  }

  if (rightLen > 0) {
    const x1 = cx + 45;
    const x2 = x1 + rightLen;
    rightArrowLineEl.setAttribute('x1', x1);
    rightArrowLineEl.setAttribute('x2', x2);
    rightArrowHeadEl.setAttribute('points', `${x2},95 ${x2 + 16},105 ${x2},115`);
    rightArrowLineEl.style.display = 'inline';
    rightArrowHeadEl.style.display = 'inline';
  } else {
    rightArrowLineEl.style.display = 'none';
    rightArrowHeadEl.style.display = 'none';
  }

  tugCartEl.setAttribute('transform', `translate(${cx}, 105)`);
}

document.querySelectorAll('[data-side]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const side = btn.dataset.side;
    const delta = Number(btn.dataset.delta);
    if (side === 'left') {
      tugState.leftForce = Math.max(0, Math.min(500, tugState.leftForce + delta));
    } else {
      tugState.rightForce = Math.max(0, Math.min(500, tugState.rightForce + delta));
    }
    updateTugUI();
  });
});

leftForceSliderEl.addEventListener('input', (e) => {
  tugState.leftForce = Number(e.target.value);
  updateTugUI();
});

rightForceSliderEl.addEventListener('input', (e) => {
  tugState.rightForce = Number(e.target.value);
  updateTugUI();
});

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
