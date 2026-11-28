// glyphs.js - 險境與掠奪艦的全息線條圖紋（本專案自繪，viewBox 0 0 100 100，線條顏色跟著 currentColor）

const HAZARD_GLYPHS = {
  // 勘查墜落點：隕石坑＋插旗
  '勘查墜落點': '<ellipse cx="50" cy="70" rx="36" ry="12"/><ellipse cx="50" cy="70" rx="18" ry="5" stroke-dasharray="4 4"/><path d="M58 66V22l20 8-20 8"/>',
  // 深入峽谷：兩側峭壁與深谷
  '深入峽谷': '<path d="M6 30h20l8 18 6 32h20l6-32 8-18h20"/><path d="M40 80l4-14 6 6 6-6 4 14" stroke-dasharray="3 4"/><path d="M50 14v12M44 20l6 6 6-6"/>',
  // 培養菌藻：穹頂培養艙中的嫩芽
  '培養菌藻': '<path d="M16 78a34 34 0 0 1 68 0z"/><path d="M50 78V48"/><path d="M50 58c-14 0-18-10-18-16 10 0 18 6 18 16zM50 52c12 0 16-9 16-14-9 0-16 5-16 14z"/>',
  // 冰層取水：冰晶與水滴
  '冰層取水': '<path d="M38 14v52M18 26l40 28M18 54l40-28"/><path d="M28 14l10 8 10-8M28 66l10-8 10 8"/><path d="M74 52c0 0-10 12-10 18a10 10 0 0 0 20 0c0-6-10-18-10-18z"/>',
  // 改裝工具：扳手與齒輪
  '改裝工具': '<circle cx="64" cy="38" r="14"/><path d="M64 18v6M64 52v6M44 38h6M78 38h6M50 24l4 4M74 48l4 4M78 24l-4 4M50 52l4-4"/><path d="M14 86l34-34M42 46a12 12 0 1 0 12 12l-8-2-2-8z"/>',
  // 架設庇護艙：圓頂居住艙
  '架設庇護艙': '<path d="M12 76h76"/><path d="M20 76a30 30 0 0 1 60 0"/><path d="M50 46v30M32 54l36 0M26 66h48" stroke-dasharray="3 4"/><rect x="44" y="62" width="12" height="14"/>',
  // 修復信標：碟形天線與訊號波
  '修復信標': '<path d="M20 58a26 26 0 0 0 36-36z"/><path d="M38 40l14-14M36 60l-8 22h28l-8-22"/><path d="M62 18a14 14 0 0 1 14 14M64 6a26 26 0 0 1 26 26"/>',
  // 異星掠食者：爪痕與獸瞳
  '異星掠食者': '<path d="M14 20c10 20 14 40 10 62M34 14c10 22 12 46 6 72M54 18c8 20 8 42 2 64" stroke-dasharray="0"/><path d="M60 50c8-10 24-10 32 0-8 10-24 10-32 0z"/><path d="M76 42v16"/>',
  // 失控機兵：故障的機器人頭
  '失控機兵': '<rect x="24" y="28" width="52" height="42" rx="6"/><path d="M50 28V14M44 14h12"/><circle cx="38" cy="46" r="6"/><path d="M58 40l10 12M68 40L58 52"/><path d="M34 60h8l4-4 4 8 4-4h12"/><path d="M24 50h-8M76 50h8"/>',
  // 殘骸墜落區：拖著尾巴的墜落物
  '殘骸墜落區': '<circle cx="66" cy="66" r="12"/><path d="M58 58L18 18M66 54L34 22M54 66L22 34"/><path d="M80 84l6 6M88 74l6-2M74 90l-2 6"/>',
  // 潛入墜艦：斷成兩截的船體
  '潛入墜艦': '<path d="M10 60l20-14h22l-6 10 8 4-6 10H22z"/><path d="M60 46l8-6h18l4 10-8 10H62l6-8z"/><path d="M34 82c6-4 12-4 18 0s12 4 18 0" stroke-dasharray="4 4"/>',
  // 磁暴區：同心擾動環
  '磁暴區': '<circle cx="50" cy="50" r="10"/><circle cx="50" cy="50" r="24" stroke-dasharray="6 6"/><circle cx="50" cy="50" r="38" stroke-dasharray="2 8"/><path d="M50 8v12M50 80v12M8 50h12M80 50h12"/>',
  // 破譯碑文：刻著符號的石板
  '破譯碑文': '<path d="M24 88V24a26 18 0 0 1 52 0v64z"/><path d="M36 34h10l-4 8h12M38 52l8-6 8 6 8-6M36 68h28M36 78h18"/>',
  // 模擬訓練：瞄準準星
  '模擬訓練': '<circle cx="50" cy="50" r="30"/><circle cx="50" cy="50" r="14"/><circle cx="50" cy="50" r="3"/><path d="M50 8v20M50 72v20M8 50h20M72 50h20"/>',
  // 攔截訊號：波形與天線
  '攔截訊號': '<path d="M8 50h12l6-18 8 36 8-28 6 20 6-10h6l6-14 6 22 6-8h10"/><path d="M50 84v-12M42 92h16"/>'
};

const RAIDER_GLYPH = '<path d="M50 10 L64 46 L90 58 L64 64 L58 88 L50 76 L42 88 L36 64 L10 58 L36 46 Z" stroke-linejoin="round"/><circle cx="50" cy="44" r="6"/><path d="M50 76v-10M30 58h10M60 58h10" stroke-dasharray="2 3"/>';

/**
 * 產生全息線條圖紋 SVG
 */
function glyphSvg(markup, className = 'glyph') {
  if (!markup) return '';
  return `<svg class="${className}" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${markup}</g></svg>`;
}

function hazardGlyph(name) {
  return glyphSvg(HAZARD_GLYPHS[name] || HAZARD_GLYPHS['磁暴區'], 'glyph hazard-glyph');
}

function raiderGlyph() {
  return glyphSvg(RAIDER_GLYPH, 'glyph raider-glyph');
}
