// fx.js - 動畫與互動回饋（只用 transform / opacity；尊重 prefers-reduced-motion）

const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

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
  const duration = Math.min(500, 180 + Math.abs(target - shown) * 40);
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
  bannerTimer = setTimeout(hideBanner, 1300);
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
  return reducedMotion() ? Promise.resolve() : new Promise(r => setTimeout(r, ms));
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
