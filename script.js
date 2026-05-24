/* ── SVG gradient definition ── */
document.body.insertAdjacentHTML('afterbegin', `
<svg class="defs-svg" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#a78bfa"/>
      <stop offset="100%" stop-color="#60a5fa"/>
    </linearGradient>
  </defs>
</svg>`);

const CIRC = 2 * Math.PI * 96;
const $  = id => document.getElementById(id);
const pad = n => String(n).padStart(2,'0');

function fmtMs(ms) {
  const h  = Math.floor(ms / 3_600_000);
  const m  = Math.floor((ms % 3_600_000) / 60_000);
  const s  = Math.floor((ms % 60_000) / 1_000);
  const cs = Math.floor((ms % 1_000) / 10);
  return h > 0
    ? `${pad(h)}:${pad(m)}:${pad(s)}`
    : `${pad(m)}:${pad(s)}.${pad(cs)}`;
}

function setRingOffset(el, ratio) {
  el.style.strokeDasharray  = CIRC;
  el.style.strokeDashoffset = CIRC * (1 - Math.max(0, Math.min(1, ratio)));
}

/* ── Tab switching ── */
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    const mode = tab.dataset.mode;
    $('stopwatch-panel').classList.toggle('hidden', mode !== 'stopwatch');
    $('countdown-panel').classList.toggle('hidden', mode !== 'countdown');
  });
});

/* ════════════════════════════════════════
   STOPWATCH
════════════════════════════════════════ */
let swRunning = false, swStart = 0, swElapsed = 0, swRaf = null;
let swLapCount = 0, swLapStart = 0;

const swDisplay  = $('sw-display');
const swStatus   = $('sw-status');
const swRingFill = $('sw-ring-fill');
const swBtn      = $('sw-start');
const swResetBtn = $('sw-reset');
const swLapBtn   = $('sw-lap');
const swLapsList = $('sw-laps');

setRingOffset(swRingFill, 1);

function swTick() {
  const now = performance.now();
  const total = swElapsed + (now - swStart);
  swDisplay.textContent = fmtMs(total);
  const cycle = 60_000;
  setRingOffset(swRingFill, 1 - (total % cycle) / cycle);
  swRaf = requestAnimationFrame(swTick);
}

swBtn.addEventListener('click', () => {
  if (!swRunning) {
    swRunning = true;
    swStart = performance.now();
    swLapStart = swStart;
    swBtn.textContent = '停止';
    swBtn.classList.add('running');
    swStatus.textContent = '計測中';
    swLapBtn.disabled = false;
    swRaf = requestAnimationFrame(swTick);
  } else {
    swRunning = false;
    cancelAnimationFrame(swRaf);
    swElapsed += performance.now() - swStart;
    swBtn.textContent = '再開';
    swBtn.classList.remove('running');
    swBtn.classList.add('paused');
    swStatus.textContent = '一時停止';
    swLapBtn.disabled = true;
  }
});

swLapBtn.addEventListener('click', () => {
  if (!swRunning) return;
  const now = performance.now();
  const total = swElapsed + (now - swStart);
  const lapTime = now - swLapStart;
  swLapStart = now;
  swLapCount++;

  const li = document.createElement('li');
  li.innerHTML = `
    <span class="lap-num">Lap ${swLapCount}</span>
    <span class="lap-delta">+${fmtMs(lapTime)}</span>
    <span class="lap-total">${fmtMs(total)}</span>`;
  swLapsList.prepend(li);
});

swResetBtn.addEventListener('click', () => {
  swRunning = false;
  cancelAnimationFrame(swRaf);
  swElapsed = 0; swLapCount = 0;
  swDisplay.textContent = '00:00.00';
  swStatus.textContent  = '準備完了';
  swBtn.textContent = 'スタート';
  swBtn.classList.remove('running','paused');
  swLapBtn.disabled = true;
  swLapsList.innerHTML = '';
  setRingOffset(swRingFill, 1);
});

/* ════════════════════════════════════════
   COUNTDOWN
════════════════════════════════════════ */
const cdDisplay  = $('cd-display');
const cdStatus   = $('cd-status');
const cdRingFill = $('cd-ring-fill');
const cdBtn      = $('cd-start');
const cdResetBtn = $('cd-reset');
const cdFinished = $('cd-finished');
const cdInputRow = $('cd-input-row');

setRingOffset(cdRingFill, 1);

let cdRunning = false, cdRaf = null, cdStart = 0, cdRemaining = 0, cdTotal = 0;

function cdTotalMs() {
  const h = parseInt($('cd-hours').value)   || 0;
  const m = parseInt($('cd-minutes').value) || 0;
  const s = parseInt($('cd-seconds').value) || 0;
  return (h * 3600 + m * 60 + s) * 1000;
}

function cdTick() {
  const left = Math.max(0, cdRemaining - (performance.now() - cdStart));
  cdDisplay.textContent = fmtMs(left);
  setRingOffset(cdRingFill, left / cdTotal);

  if (left <= 0) {
    cdRunning = false;
    cdBtn.textContent = 'スタート';
    cdBtn.classList.remove('running','paused');
    cdStatus.textContent = '完了！';
    cdFinished.classList.remove('hidden');
    beep();
    return;
  }
  cdRaf = requestAnimationFrame(cdTick);
}

cdBtn.addEventListener('click', () => {
  cdFinished.classList.add('hidden');

  if (!cdRunning) {
    if (!cdRemaining) {
      cdTotal = cdTotalMs();
      if (!cdTotal) return;
      cdRemaining = cdTotal;
    }
    cdRunning = true;
    cdStart = performance.now();
    cdBtn.textContent = '一時停止';
    cdBtn.classList.add('running');
    cdBtn.classList.remove('paused');
    cdStatus.textContent = '計測中';
    cdInputRow.classList.add('hidden');
    cdDisplay.classList.remove('hidden');
    cdRaf = requestAnimationFrame(cdTick);
  } else {
    cdRunning = false;
    cancelAnimationFrame(cdRaf);
    cdRemaining -= performance.now() - cdStart;
    cdBtn.textContent = '再開';
    cdBtn.classList.remove('running');
    cdBtn.classList.add('paused');
    cdStatus.textContent = '一時停止';
  }
});

cdResetBtn.addEventListener('click', () => {
  cdRunning = false;
  cancelAnimationFrame(cdRaf);
  cdRemaining = 0; cdTotal = 0;
  cdDisplay.classList.add('hidden');
  cdInputRow.classList.remove('hidden');
  cdDisplay.textContent = '00:00.00';
  cdStatus.textContent  = '時間を設定';
  setRingOffset(cdRingFill, 1);
  cdBtn.textContent = 'スタート';
  cdBtn.classList.remove('running','paused');
  cdFinished.classList.add('hidden');
});

/* ── num-btn (▲▼) ── */
document.querySelectorAll('.num-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const input = $(btn.dataset.target);
    const max   = parseInt(input.max);
    const min   = parseInt(input.min);
    let val = parseInt(input.value) || 0;
    val = btn.dataset.dir === 'up' ? Math.min(max, val + 1) : Math.max(min, val - 1);
    input.value = pad(val);
  });
});

/* ── Beep ── */
function beep() {
  try {
    const ctx  = new AudioContext();
    const gain = ctx.createGain();
    gain.connect(ctx.destination);
    [0, .3, .6].forEach((delay, i) => {
      const osc = ctx.createOscillator();
      osc.connect(gain);
      osc.frequency.value = [880, 1100, 1320][i];
      gain.gain.setValueAtTime(.5, ctx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + delay + .25);
      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + .25);
    });
  } catch(_) {}
}
