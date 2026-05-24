/* ---- Utility ---- */
const $ = id => document.getElementById(id);

function fmtMs(ms) {
  const h  = Math.floor(ms / 3_600_000);
  const m  = Math.floor((ms % 3_600_000) / 60_000);
  const s  = Math.floor((ms % 60_000) / 1_000);
  const cs = Math.floor((ms % 1_000) / 10);
  if (h > 0) return `${pad(h)}:${pad(m)}:${pad(s)}`;
  return `${pad(m)}:${pad(s)}.${pad(cs)}`;
}
const pad = n => String(n).padStart(2, '0');

/* ---- Tab switching ---- */
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    const mode = tab.dataset.mode;
    $('stopwatch-panel').classList.toggle('hidden', mode !== 'stopwatch');
    $('countdown-panel').classList.toggle('hidden', mode !== 'countdown');
  });
});

/* ================================================================
   STOPWATCH
================================================================ */
let swRunning = false, swStart = 0, swElapsed = 0, swRaf = null, swLapCount = 0;

const swDisplay = $('sw-display');
const swBtn     = $('sw-start');
const swReset   = $('sw-reset');
const swLaps    = $('sw-laps');

function swTick() {
  swDisplay.textContent = fmtMs(swElapsed + (performance.now() - swStart));
  swRaf = requestAnimationFrame(swTick);
}

swBtn.addEventListener('click', () => {
  if (!swRunning) {
    swRunning = true;
    swStart = performance.now();
    swBtn.textContent = 'ラップ / 停止';
    swBtn.classList.add('running');
    swRaf = requestAnimationFrame(swTick);
  } else {
    const now = performance.now();
    swElapsed += now - swStart;
    swStart = now;
    // add lap
    swLapCount++;
    const li = document.createElement('li');
    li.innerHTML = `<span>Lap ${swLapCount}</span><span>${fmtMs(swElapsed)}</span>`;
    swLaps.prepend(li);
    // double-click to stop: single click = lap, keep running
    // Actually: first click after start = lap (keep running), btn stays "ラップ / 停止"
    // We'll implement: click once → lap & keep going, hold or second mode → stop
    // Simpler UX: click = lap+keep; long-press = stop
    // Keeping it simple: one click = lap + reset lap timer but keep total
    swStart = performance.now(); // reset lap start
  }
});

// Long-press to stop
let swPressTimer = null;
swBtn.addEventListener('mousedown', () => {
  if (!swRunning) return;
  swPressTimer = setTimeout(() => {
    swRunning = false;
    cancelAnimationFrame(swRaf);
    swElapsed += performance.now() - swStart;
    swDisplay.textContent = fmtMs(swElapsed);
    swBtn.textContent = 'スタート';
    swBtn.classList.remove('running');
  }, 600);
});
swBtn.addEventListener('mouseup',   () => clearTimeout(swPressTimer));
swBtn.addEventListener('mouseleave',() => clearTimeout(swPressTimer));

swReset.addEventListener('click', () => {
  swRunning = false;
  cancelAnimationFrame(swRaf);
  swElapsed = 0; swLapCount = 0;
  swDisplay.textContent = '00:00.00';
  swBtn.textContent = 'スタート';
  swBtn.classList.remove('running');
  swLaps.innerHTML = '';
});

/* ================================================================
   COUNTDOWN
================================================================ */
const CIRCUMFERENCE = 2 * Math.PI * 88; // r=88

const cdInputRow  = $('cd-input-row');
const cdDisplay   = $('cd-display');
const cdRing      = $('cd-ring');
const cdRingFg    = $('cd-ring-fg');
const cdBtn       = $('cd-start');
const cdReset     = $('cd-reset');
const cdFinished  = $('cd-finished');

cdRingFg.style.strokeDasharray  = CIRCUMFERENCE;
cdRingFg.style.strokeDashoffset = 0;

let cdRunning = false, cdRaf = null, cdStart = 0, cdRemaining = 0, cdTotal = 0;

function cdTotalMs() {
  const h = parseInt($('cd-hours').value)   || 0;
  const m = parseInt($('cd-minutes').value) || 0;
  const s = parseInt($('cd-seconds').value) || 0;
  return (h * 3600 + m * 60 + s) * 1000;
}

function cdSetRing(ratio) {
  cdRingFg.style.strokeDashoffset = CIRCUMFERENCE * (1 - Math.max(0, ratio));
}

function cdTick() {
  const elapsed = performance.now() - cdStart;
  const left = Math.max(0, cdRemaining - elapsed);
  cdDisplay.textContent = fmtMs(left);
  cdSetRing(left / cdTotal);

  if (left <= 0) {
    cdRunning = false;
    cdBtn.textContent = 'スタート';
    cdBtn.classList.remove('running');
    cdFinished.classList.remove('hidden');
    // beep
    try {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(.6, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + 1);
      osc.start(); osc.stop(ctx.currentTime + 1);
    } catch(_) {}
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
    cdInputRow.classList.add('hidden');
    cdDisplay.classList.remove('hidden');
    cdRing.classList.remove('hidden');
    cdRaf = requestAnimationFrame(cdTick);
  } else {
    // pause
    cdRunning = false;
    cancelAnimationFrame(cdRaf);
    cdRemaining -= performance.now() - cdStart;
    cdBtn.textContent = '再開';
    cdBtn.classList.remove('running');
  }
});

cdReset.addEventListener('click', () => {
  cdRunning = false;
  cancelAnimationFrame(cdRaf);
  cdRemaining = 0; cdTotal = 0;
  cdDisplay.classList.add('hidden');
  cdRing.classList.add('hidden');
  cdInputRow.classList.remove('hidden');
  cdDisplay.textContent = '00:00.00';
  cdSetRing(1);
  cdBtn.textContent = 'スタート';
  cdBtn.classList.remove('running');
  cdFinished.classList.add('hidden');
});
