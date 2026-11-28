// cards.js - 牌堆操作函數

/**
 * 洗牌（Fisher-Yates 演算法）
 * @param {Array} deck - 要洗的牌堆
 * @returns {Array} - 洗好的牌堆
 */
function shuffle(deck) {
  const shuffled = [...deck];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/**
 * 從牌堆抽一張牌
 * @param {Array} deck - 牌堆
 * @returns {Object|null} - 抽出的牌，如果牌堆空則返回 null
 */
function drawCard(deck) {
  if (deck.length === 0) return null;
  return deck.pop();
}

/**
 * 從牌堆抽多張牌
 * @param {Array} deck - 牌堆
 * @param {number} count - 要抽的張數
 * @returns {Array} - 抽出的牌
 */
function drawCards(deck, count) {
  const cards = [];
  for (let i = 0; i < count && deck.length > 0; i++) {
    cards.push(deck.pop());
  }
  return cards;
}

/**
 * 將卡牌放入棄牌堆
 * @param {Array} discard - 棄牌堆
 * @param {Object|Array} cards - 單張卡或卡牌陣列
 */
function discardCards(discard, cards) {
  if (Array.isArray(cards)) {
    discard.push(...cards);
  } else {
    discard.push(cards);
  }
}

/**
 * 將棄牌堆洗入牌堆
 * @param {Array} deck - 牌堆
 * @param {Array} discard - 棄牌堆
 * @returns {Array} - 新的牌堆
 */
function reshuffleDiscard(deck, discard) {
  const combined = [...deck, ...discard];
  discard.length = 0; // 清空棄牌堆
  return shuffle(combined);
}

/**
 * 創建戰鬥卡副本（用於遊戲中追蹤）
 * @param {Object} cardData - 卡牌原始資料
 * @param {string} instanceId - 實例 ID
 * @returns {Object} - 卡牌實例
 */
function createCardInstance(cardData, instanceId) {
  return {
    ...cardData,
    instanceId: instanceId || `${cardData.id}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    isAging: cardData.isSevere !== undefined,
    isDestroyed: false,
    abilityUsed: false,
    isDoubled: false
  };
}

/**
 * 從險境卡創建戰鬥卡獎勵
 * @param {Object} hazardCard - 險境卡
 * @returns {Object} - 戰鬥卡
 */
function createRewardCard(hazardCard) {
  const reward = hazardCard.reward;
  return {
    id: `${hazardCard.id}_reward`,
    instanceId: `${hazardCard.id}_reward_${Date.now()}`,
    name: reward.name,
    fightingValue: reward.fightingValue,
    ability: reward.ability,
    abilityCount: reward.abilityCount || 1,
    destroyCost: reward.destroyCost || 1,
    isAging: false,
    isDestroyed: false,
    abilityUsed: false,
    isDoubled: false,
    fromHazard: hazardCard.name
  };
}

/**
 * 計算戰鬥卡的戰鬥值（考慮加倍、銷毀等狀態）
 * @param {Object} card - 戰鬥卡
 * @returns {number} - 戰鬥值
 */
function getCardFightingValue(card) {
  if (card.isDestroyed) return 0;
  let value = card.fightingValue;
  if (card.isDoubled) value *= 2;
  return value;
}

/**
 * 計算所有已出卡牌的總戰鬥值
 * @param {Array} cards - 已出的卡牌
 * @returns {number} - 總戰鬥值
 */
function calculateTotalFightingValue(cards) {
  return cards.reduce((total, card) => total + getCardFightingValue(card), 0);
}

/**
 * 獲取能力顯示文字
 * @param {string} ability - 能力代碼
 * @param {number} count - 能力次數
 * @returns {string} - 顯示文字
 */
function getAbilityText(ability, count = 1) {
  if (!ability) return '';

  const abilityMap = {
    'card+1': '+1 卡牌',
    'card+2': '+2 卡牌',
    'life+1': '+1 生命',
    'life+2': '+2 生命',
    'life-1': '-1 生命',
    'life-2': '-2 生命',
    'destroy': '銷毀',
    'double': '加倍',
    'copy': '複製',
    'step-1': '階段 -1',
    'exchange': '交換',
    'stop': '停止',
    'highest=0': '最高=0'
  };

  const text = abilityMap[ability] || ability;
  return count > 1 ? `${count}x ${text}` : text;
}

/**
 * 能力對應的圖示名稱（assets/icons.js）
 */
const ABILITY_ICONS = {
  'card+1': 'card-draw', 'card+2': 'card-draw',
  'life+1': 'heart-plus', 'life+2': 'heart-plus',
  'life-1': 'heart-minus', 'life-2': 'heart-minus',
  'destroy': 'shattered-glass', 'double': 'upgrade', 'copy': 'mirror-mirror',
  'step-1': 'backward-time', 'exchange': 'card-exchange', 'stop': 'stop-sign',
  'highest=0': 'broken-shield'
};

function getAbilityIcon(ability) {
  return ABILITY_ICONS[ability] || null;
}
