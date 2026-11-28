// fx.js - 動畫與互動回饋（只用 transform / opacity；尊重 prefers-reduced-motion）

const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- 遊戲速度：1×／2×／3×，所有動畫與等待都除以這個倍數 ---------- */
const SPEED_STORAGE_KEY = 'lonesignal.speed';
const SPEED_STEPS = [1, 2, 3];
let gameSpeed = 1;
try { gameSpeed = SPEED_STEPS.includes(Number(localStorage.getItem(SPEED_STORAGE_KEY))) ? Number(localStorage.getItem(SPEED_STORAGE_KEY)) : 1; } catch { /* 略過 */ }

function speedMs(ms) {
  return ms / gameSpeed;
}

function setGameSpeed(speed) {
  gameSpeed = SPEED_STEPS.includes(speed) ? speed : 1;
  document.documentElement.style.setProperty('--speed', gameSpeed);
  try { localStorage.setItem(SPEED_STORAGE_KEY, String(gameSpeed)); } catch { /* 略過 */ }
  return gameSpeed;
}

function cycleGameSpeed() {
  return setGameSpeed(SPEED_STEPS[(SPEED_STEPS.indexOf(gameSpeed) + 1) % SPEED_STEPS.length]);
}

function reducedMotion() {
  return motionQuery.matches;
}

/**
 * 重新觸發一次性動畫 class（移除→強制 reflow→加回）
 */
function pulseClass(el, className) {
  if (!el) return;
  el.classList.remove(className);
  void el.offsetWidth;
  el.classList.add(className);
  el.addEventListener('animationend', () => el.classList.remove(className), { once: true });
}

const tweens = new WeakMap();

/**
 * 數字滾動到目標值；format 可自訂顯示（例如加正負號）
 */
function setNumber(el, to, format = String) {
  if (!el) return;
  const target = Number(to);
  const shown = el.dataset.value !== undefined ? Number(el.dataset.value) : NaN;
  el.dataset.value = target;

  if (Number.isNaN(shown) || shown === target || reducedMotion()) {
    cancelAnimationFrame(tweens.get(el));
    el.textContent = format(target);
    return;
  }

  pulseClass(el, 'fx-bump');
  cancelAnimationFrame(tweens.get(el));
  const start = performance.now();
  const duration = speedMs(Math.min(500, 180 + Math.abs(target - shown) * 40));
  const step = now => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = format(Math.round(shown + (target - shown) * eased));
    if (t < 1) tweens.set(el, requestAnimationFrame(step));
  };
  tweens.set(el, requestAnimationFrame(step));
}

let bannerEl = null;
let bannerTimer = null;

/**
 * 畫面中央的短暫結果橫幅（約 1.2 秒，可點掉）
 * type: win | lose | phase | info
 */
function showBanner(title, subtitle = '', type = 'info') {
  if (!bannerEl) {
    bannerEl = document.createElement('div');
    bannerEl.className = 'fx-banner';
    bannerEl.setAttribute('role', 'status');
    bannerEl.setAttribute('aria-live', 'polite');
    bannerEl.addEventListener('click', hideBanner);
    document.body.appendChild(bannerEl);
  }
  bannerEl.innerHTML = `<strong>${title}</strong>${subtitle ? `<span>${subtitle}</span>` : ''}`;
  bannerEl.dataset.type = type;
  bannerEl.classList.remove('show');
  void bannerEl.offsetWidth;
  bannerEl.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(hideBanner, Math.max(700, speedMs(1300)));
}

function hideBanner() {
  bannerEl?.classList.remove('show');
}

/**
 * 依序幫新出現的元素加上進場 class，--i 用來錯開時間
 */
function dealIn(elements, className = 'fx-deal') {
  [...elements].forEach((el, i) => {
    el.style.setProperty('--i', i);
    el.classList.add(className);
    el.addEventListener('animationend', () => el.classList.remove(className), { once: true });
  });
}

/**
 * 等待一段動畫時間；減少動態時立即返回
 */
function wait(ms) {
  return reducedMotion() ? Promise.resolve() : new Promise(r => setTimeout(r, speedMs(ms)));
}

/**
 * 產生 inline SVG 圖示（路徑資料在 assets/icons.js，顏色跟著文字色）
 */
function iconSvg(name, className = 'icon') {
  const d = window.ICONS?.[name];
  if (!d) return '';
  return `<svg class="${className}" viewBox="0 0 512 512" aria-hidden="true" focusable="false"><path fill="currentColor" d="${d}"/></svg>`;
}

/**
 * 把頁面上 data-icon 的元素填入對應圖示
 */
function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach(el => {
    if (!el.querySelector('svg')) el.innerHTML = iconSvg(el.dataset.icon);
  });
}

/* ================= 動作演出（Web Animations API） ================= */

function rectCenter(el) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
}

/**
 * 卡牌從某個牌堆飛到目前位置，途中翻面
 */
function flyFrom(sourceEl, cards) {
  const src = sourceEl ? rectCenter(sourceEl) : null;
  if (!src || src.w === 0 || reducedMotion()) { dealIn(cards); return; }
  [...cards].forEach((card, i) => {
    const dst = rectCenter(card);
    const dx = src.x - dst.x;
    const dy = src.y - dst.y;
    card.animate([
      { transform: `translate(${dx}px, ${dy}px) rotate(-14deg) rotateY(180deg) scale(0.75)`, opacity: 0.4, offset: 0 },
      { transform: `translate(${dx * 0.35}px, ${dy * 0.35 - 40}px) rotate(-4deg) rotateY(90deg) scale(1.08)`, opacity: 1, offset: 0.55 },
      { transform: 'translate(0, 0) rotate(0) rotateY(0) scale(1)', opacity: 1 }
    ], { duration: speedMs(560), delay: speedMs(i * 110), easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' });
  });
}

/**
 * 在元素上方飄出文字（傷害、回血、戰力）
 */
function floatText(anchorEl, text, type = 'info') {
  if (!anchorEl) return;
  const c = rectCenter(anchorEl);
  if (c.w === 0) return;
  const el = document.createElement('div');
  el.className = `fx-float fx-float-${type}`;
  el.textContent = text;
  el.style.left = `${c.x}px`;
  el.style.top = `${c.y}px`;
  document.body.appendChild(el);
  const rise = reducedMotion() ? 0 : 56;
  el.animate([
    { transform: 'translate(-50%, -50%) scale(0.6)', opacity: 0 },
    { transform: 'translate(-50%, -80%) scale(1.25)', opacity: 1, offset: 0.2 },
    { transform: `translate(-50%, calc(-50% - ${rise}px)) scale(1)`, opacity: 0 }
  ], { duration: speedMs(1100), easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }).onfinish = () => el.remove();
}

/**
 * 複製一張卡，飛到目標（例如棄牌堆）後消失；用在元素即將被重畫時
 */
function ghostFly(fromEl, toEl, { delay = 0 } = {}) {
  if (!fromEl || !toEl || reducedMotion()) return;
  const from = fromEl.getBoundingClientRect();
  const to = rectCenter(toEl);
  if (from.width === 0) return;
  const ghost = fromEl.cloneNode(true);
  ghost.removeAttribute('id');
  ghost.classList.add('fx-ghost');
  Object.assign(ghost.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
  document.body.appendChild(ghost);
  const dx = to.x - (from.left + from.width / 2);
  const dy = to.y - (from.top + from.height / 2);
  ghost.animate([
    { transform: 'translate(0, 0) scale(1) rotate(0)', opacity: 1 },
    { transform: `translate(${dx * 0.2}px, ${dy * 0.2 - 30}px) scale(1.12) rotate(-6deg)`, opacity: 1, offset: 0.3 },
    { transform: `translate(${dx}px, ${dy}px) scale(0.35) rotate(12deg)`, opacity: 0.2 }
  ], { duration: speedMs(700), delay: speedMs(delay), easing: 'cubic-bezier(0.55, 0, 0.45, 1)', fill: 'both' }).onfinish = () => ghost.remove();
}

/**
 * 畫面震動＋紅色暈影（受傷）
 */
function screenHit(strength = 1) {
  const vignette = document.querySelector('.fx-vignette') || Object.assign(document.body.appendChild(document.createElement('div')), { className: 'fx-vignette' });
  vignette.animate([{ opacity: 0 }, { opacity: Math.min(1, 0.55 + strength * 0.1) }, { opacity: 0 }], { duration: speedMs(650), easing: 'ease-out' });
  if (reducedMotion()) return;
  const amp = Math.min(10, 3 + strength * 1.5);
  document.getElementById('game-container')?.animate([
    { transform: 'translate(0, 0)' },
    { transform: `translate(${-amp}px, ${amp / 2}px)` },
    { transform: `translate(${amp}px, ${-amp / 2}px)` },
    { transform: `translate(${-amp / 2}px, 0)` },
    { transform: 'translate(0, 0)' }
  ], { duration: speedMs(380), easing: 'ease-out' });
}

/**
 * 從元素中心噴出火花（勝利）
 */
function sparks(anchorEl, count = 18, colors = ['#3ddc84', '#3ad1ff', '#ffc84a']) {
  if (!anchorEl || reducedMotion()) return;
  const c = rectCenter(anchorEl);
  for (let i = 0; i < count; i++) {
    const p = document.createElement('span');
    p.className = 'fx-spark';
    p.style.left = `${c.x}px`;
    p.style.top = `${c.y}px`;
    p.style.background = colors[i % colors.length];
    document.body.appendChild(p);
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const dist = 70 + Math.random() * 90;
    p.animate([
      { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(angle) * dist}px), calc(-50% + ${Math.sin(angle) * dist + 30}px)) scale(0.2)`, opacity: 0 }
    ], { duration: speedMs(700 + Math.random() * 400), easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }).onfinish = () => p.remove();
  }
}
