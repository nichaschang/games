// game.js - 遊戲核心邏輯

import {
  shuffle,
  drawCard,
  drawCards,
  discardCards,
  reshuffleDiscard,
  createCardInstance,
  createRewardCard,
  calculateTotalFightingValue,
  getCardFightingValue
} from './cards.js';

// 遊戲狀態
export const gameState = {
  phase: 'green',
  life: 20,
  maxLife: 22,
  difficultyLevel: 1,

  robinsonDeck: [],
  robinsonDiscard: [],
  hazardDeck: [],
  hazardDiscard: [],
  agingDeck: [],
  pirates: [],
  destroyedCards: [],

  currentBattle: null,
  piratesDefeated: 0,
  gameOver: false,
  victory: false,

  // 卡牌資料快取
  cardData: {
    fighting: null,
    hazards: null,
    aging: null,
    pirates: null
  }
};

/**
 * 載入所有卡牌資料
 */
export async function loadCardData() {
  try {
    const [fighting, hazards, aging, pirates] = await Promise.all([
      fetch('./data/fighting-cards.json').then(r => r.json()),
      fetch('./data/hazard-cards.json').then(r => r.json()),
      fetch('./data/aging-cards.json').then(r => r.json()),
      fetch('./data/pirate-cards.json').then(r => r.json())
    ]);

    gameState.cardData = { fighting, hazards, aging, pirates };
    return true;
  } catch (error) {
    console.error('載入卡牌資料失敗:', error);
    return false;
  }
}

/**
 * 初始化遊戲
 * @param {number} difficulty - 難度等級 (1-4)
 */
export function initGame(difficulty = 1) {
  gameState.difficultyLevel = difficulty;
  gameState.phase = 'green';
  gameState.life = difficulty === 4 ? 18 : 20;
  gameState.maxLife = 22;
  gameState.gameOver = false;
  gameState.victory = false;
  gameState.piratesDefeated = 0;
  gameState.currentBattle = null;
  gameState.destroyedCards = [];

  // 準備 Robinson 戰鬥卡堆
  const startingCards = gameState.cardData.fighting.startingCards.map(
    (card, index) => createCardInstance(card, `start_${index}`)
  );
  gameState.robinsonDeck = shuffle(startingCards);
  gameState.robinsonDiscard = [];

  // 準備危險卡堆
  const hazards = gameState.cardData.hazards.hazards.map(
    (card, index) => ({ ...card, instanceId: `hazard_${index}` })
  );
  gameState.hazardDeck = shuffle(hazards);
  gameState.hazardDiscard = [];

  // 準備老化卡堆
  let agingCards = gameState.cardData.aging.agingCards;
  if (difficulty === 1) {
    // 第一級難度移除「非常愚蠢」卡
    agingCards = agingCards.filter(card => !card.isVeryStupid);
  }

  // 老化卡分成兩堆：普通和非常愚蠢
  const normalAging = shuffle(agingCards.filter(c => !c.isVeryStupid));
  const veryStupid = shuffle(agingCards.filter(c => c.isVeryStupid));

  // 較難的放下面
  gameState.agingDeck = [...normalAging, ...veryStupid].map(
    (card, index) => createCardInstance(card, `aging_${index}`)
  );

  // 隨機選擇兩張海盜
  const allPirates = shuffle([...gameState.cardData.pirates.pirates]);
  gameState.pirates = [allPirates[0], allPirates[1]].map((p, i) => ({
    ...p,
    instanceId: `pirate_${i}`,
    defeated: false
  }));
}

/**
 * 抽取危險卡選擇
 * @returns {Object} - 包含兩張危險卡的選擇
 */
export function drawHazardChoices() {
  // 檢查是否需要進入下一階段
  if (gameState.hazardDeck.length < 2) {
    if (!advancePhase()) {
      return null; // 進入海盜戰鬥或遊戲結束
    }
  }

  const choices = drawCards(gameState.hazardDeck, 2);

  gameState.currentBattle = {
    hazardChoices: choices,
    selectedHazard: null,
    playedCards: [],
    freeCardsUsed: 0,
    freeCardsTotal: 0,
    currentFightingValue: 0,
    requiredValue: 0,
    usedAbilities: [],
    isStopTriggered: false
  };

  return { choices, phase: gameState.phase };
}

/**
 * 選擇危險卡
 * @param {number} index - 選擇的危險卡索引 (0 或 1)
 */
export function selectHazard(index) {
  if (!gameState.currentBattle || !gameState.currentBattle.hazardChoices) {
    return false;
  }

  const choices = gameState.currentBattle.hazardChoices;
  const selected = choices[index];
  const discarded = choices[1 - index];

  // 將未選擇的放入棄牌堆
  discardCards(gameState.hazardDiscard, discarded);

  // 設置當前戰鬥
  gameState.currentBattle.selectedHazard = selected;
  gameState.currentBattle.freeCardsTotal = selected.freeCards;
  gameState.currentBattle.requiredValue = selected.hazardValues[gameState.phase];
  gameState.currentBattle.hazardChoices = null;

  return true;
}

/**
 * 抽戰鬥卡
 * @param {boolean} isFree - 是否為免費抽卡
 * @returns {Object|null} - 抽到的卡，或 null 表示無法抽卡
 */
export function drawFightingCard(isFree = false) {
  if (!gameState.currentBattle || !gameState.currentBattle.selectedHazard) {
    return null;
  }

  const battle = gameState.currentBattle;

  // 檢查是否觸發了 stop
  if (battle.isStopTriggered) {
    return { error: 'stop', message: '已觸發停止效果，無法繼續抽卡' };
  }

  // 檢查免費抽卡
  if (isFree && battle.freeCardsUsed >= battle.freeCardsTotal) {
    return { error: 'no_free', message: '已用完免費抽卡次數' };
  }

  // 非免費抽卡需要支付生命
  if (!isFree) {
    // 計算額外抽卡費用（某些海盜會增加費用）
    const extraCost = getCurrentExtraDrawCost();
    if (gameState.life < extraCost) {
      return { error: 'no_life', message: '生命值不足' };
    }
    gameState.life -= extraCost;
  }

  // 檢查牌堆是否需要重洗
  let reshuffleInfo = null;
  if (gameState.robinsonDeck.length === 0) {
    reshuffleInfo = reshuffleRobinsonDeck();
  }

  // 抽卡
  const card = drawCard(gameState.robinsonDeck);
  if (!card) {
    return { error: 'no_cards', message: '沒有卡可抽' };
  }

  battle.playedCards.push(card);

  if (isFree) {
    battle.freeCardsUsed++;
  }

  // 更新戰鬥值
  updateBattleValue();

  // 檢查是否觸發 stop 能力
  if (card.ability === 'stop' && !card.abilityUsed) {
    battle.isStopTriggered = true;
    card.abilityUsed = true;
  }

  return { card, isFree, reshuffleInfo };
}

/**
 * 獲取當前額外抽卡費用
 */
function getCurrentExtraDrawCost() {
  // 檢查是否在海盜戰鬥且海盜有 extraCost 能力
  if (gameState.phase === 'pirate' && gameState.currentBattle) {
    const pirate = gameState.currentBattle.selectedHazard;
    if (pirate && pirate.specialAbility === 'extraCost') {
      return 2;
    }
  }
  return 1;
}

/**
 * 重洗 Robinson 牌堆（加入老化卡）
 * @returns {Object} - 重洗資訊
 */
function reshuffleRobinsonDeck() {
  let agingCardAdded = null;

  // 抽一張老化卡
  if (gameState.agingDeck.length > 0) {
    agingCardAdded = drawCard(gameState.agingDeck);
    discardCards(gameState.robinsonDiscard, agingCardAdded);
  }

  const cardCount = gameState.robinsonDiscard.length;

  // 重洗棄牌堆
  gameState.robinsonDeck = reshuffleDiscard(gameState.robinsonDeck, gameState.robinsonDiscard);

  return { reshuffled: true, agingCardAdded, cardCount };
}

/**
 * 更新戰鬥值
 */
function updateBattleValue() {
  if (!gameState.currentBattle) return;

  const battle = gameState.currentBattle;
  let totalValue = calculateTotalFightingValue(battle.playedCards);

  // 檢查 highest=0 效果
  const hasHighestZero = battle.playedCards.some(
    card => card.ability === 'highest=0' && !card.isDestroyed
  );

  if (hasHighestZero) {
    // 找到最高戰鬥值的卡並使其為 0
    let maxValue = -Infinity;
    let maxCard = null;

    for (const card of battle.playedCards) {
      if (!card.isDestroyed && card.ability !== 'highest=0') {
        const value = getCardFightingValue(card);
        if (value > maxValue) {
          maxValue = value;
          maxCard = card;
        }
      }
    }

    if (maxCard && maxValue > 0) {
      totalValue -= maxValue;
    }
  }

  // 海盜特殊能力：每張老化卡 +2 危險值
  if (gameState.phase === 'pirate' && battle.selectedHazard?.specialAbility === 'agingBonus') {
    const agingCount = battle.playedCards.filter(c => c.isAging && !c.isDestroyed).length;
    battle.requiredValue = battle.selectedHazard.hazardValue + (agingCount * 2);
  }

  battle.currentFightingValue = totalValue;
}

/**
 * 使用卡牌能力
 * @param {string} cardInstanceId - 使用能力的卡牌 ID
 * @param {string} targetInstanceId - 目標卡牌 ID（如果需要）
 * @returns {Object} - 使用結果
 */
export function useAbility(cardInstanceId, targetInstanceId = null) {
  const battle = gameState.currentBattle;
  if (!battle) return { error: true, message: '沒有進行中的戰鬥' };

  const card = battle.playedCards.find(c => c.instanceId === cardInstanceId);
  if (!card) return { error: true, message: '找不到卡牌' };
  if (card.isDestroyed) return { error: true, message: '卡牌已被銷毀' };
  if (card.abilityUsed) return { error: true, message: '能力已使用過' };
  if (!card.ability) return { error: true, message: '此卡沒有能力' };

  // 檢查海盜 noAbility 特殊能力
  if (gameState.phase === 'pirate' && battle.selectedHazard?.specialAbility === 'noAbility') {
    return { error: true, message: '海盜能力：所有卡牌能力無效' };
  }

  const ability = card.ability;
  let result = { success: true, message: '', extraCards: 0 };

  switch (ability) {
    case 'card+1':
    case 'card+2': {
      const count = ability === 'card+1' ? 1 : 2;
      result.extraCards = count;
      result.message = `獲得 ${count} 張免費抽卡`;
      battle.freeCardsTotal += count;
      break;
    }

    case 'life+1':
    case 'life+2': {
      const amount = ability === 'life+1' ? 1 : 2;
      const gained = Math.min(amount, gameState.maxLife - gameState.life);
      gameState.life += gained;
      result.message = `回復 ${gained} 點生命`;
      break;
    }

    case 'destroy': {
      if (!targetInstanceId) {
        return { needsTarget: true, targetType: 'destroy', message: '選擇要銷毀的卡牌' };
      }
      const target = battle.playedCards.find(c => c.instanceId === targetInstanceId);
      if (!target) return { error: true, message: '找不到目標卡牌' };
      if (target.isDestroyed) return { error: true, message: '目標已被銷毀' };
      if (target.instanceId === cardInstanceId) return { error: true, message: '不能銷毀自己' };

      target.isDestroyed = true;
      result.message = `銷毀了「${target.name}」`;
      break;
    }

    case 'double': {
      if (!targetInstanceId) {
        return { needsTarget: true, targetType: 'double', message: '選擇要加倍的卡牌' };
      }
      const target = battle.playedCards.find(c => c.instanceId === targetInstanceId);
      if (!target) return { error: true, message: '找不到目標卡牌' };
      if (target.isDestroyed) return { error: true, message: '目標已被銷毀' };
      if (target.isDoubled) return { error: true, message: '此卡已被加倍過' };
      if (target.instanceId === cardInstanceId) return { error: true, message: '不能加倍自己' };

      target.isDoubled = true;
      result.message = `加倍了「${target.name}」的戰鬥值`;
      break;
    }

    case 'copy': {
      if (!targetInstanceId) {
        return { needsTarget: true, targetType: 'copy', message: '選擇要複製能力的卡牌' };
      }
      const target = battle.playedCards.find(c => c.instanceId === targetInstanceId);
      if (!target) return { error: true, message: '找不到目標卡牌' };
      if (target.isDestroyed) return { error: true, message: '目標已被銷毀' };
      if (!target.ability) return { error: true, message: '目標沒有能力' };
      if (target.instanceId === cardInstanceId) return { error: true, message: '不能複製自己' };

      // 複製並執行目標能力
      card.abilityUsed = true;
      return useAbility(targetInstanceId, null);
    }

    case 'step-1': {
      if (gameState.phase === 'green' || gameState.phase === 'pirate') {
        return { error: true, message: '此階段無法使用階段 -1' };
      }
      const currentPhase = gameState.phase;
      const newPhase = currentPhase === 'red' ? 'yellow' : 'green';
      battle.requiredValue = battle.selectedHazard.hazardValues[newPhase];
      result.message = `危險值降低至 ${newPhase} 階段`;
      break;
    }

    case 'exchange': {
      if (!targetInstanceId) {
        return { needsTarget: true, targetType: 'exchange', message: '選擇要交換的卡牌' };
      }
      const target = battle.playedCards.find(c => c.instanceId === targetInstanceId);
      if (!target) return { error: true, message: '找不到目標卡牌' };
      if (target.instanceId === cardInstanceId) return { error: true, message: '不能交換自己' };

      // 將目標卡放入棄牌堆
      const targetIndex = battle.playedCards.indexOf(target);
      battle.playedCards.splice(targetIndex, 1);
      discardCards(gameState.robinsonDiscard, target);

      // 抽一張新卡
      let exchangeReshuffleInfo = null;
      if (gameState.robinsonDeck.length === 0) {
        exchangeReshuffleInfo = reshuffleRobinsonDeck();
      }
      const newCard = drawCard(gameState.robinsonDeck);
      if (newCard) {
        battle.playedCards.push(newCard);
        result.message = `交換了「${target.name}」，抽到「${newCard.name}」`;
        result.newCard = newCard;
        result.reshuffleInfo = exchangeReshuffleInfo;

        // 檢查新卡是否有 stop 能力
        if (newCard.ability === 'stop' && !newCard.abilityUsed) {
          battle.isStopTriggered = true;
          newCard.abilityUsed = true;
        }
      } else {
        result.message = `交換了「${target.name}」，但沒有卡可抽`;
      }
      break;
    }

    case 'stop':
      // Stop 能力在抽到時自動觸發
      return { error: true, message: 'Stop 能力在抽到時自動觸發' };

    default:
      return { error: true, message: '未知的能力' };
  }

  card.abilityUsed = true;
  updateBattleValue();
  return result;
}

/**
 * 結束戰鬥（嘗試獲勝）
 * @returns {Object} - 戰鬥結果
 */
export function endBattle() {
  const battle = gameState.currentBattle;
  if (!battle || !battle.selectedHazard) {
    return { error: true, message: '沒有進行中的戰鬥' };
  }

  // 計算老化卡的生命懲罰
  let agingPenalty = 0;
  for (const card of battle.playedCards) {
    if (card.isAging && !card.isDestroyed) {
      if (card.ability === 'life-1') agingPenalty += 1;
      if (card.ability === 'life-2') agingPenalty += 2;
    }
  }

  const difference = battle.currentFightingValue - battle.requiredValue;
  const isVictory = difference >= 0;

  let result = {
    isVictory,
    difference,
    agingPenalty,
    rewardCard: null,
    lifeLost: 0,
    canDestroy: false,
    destroyPoints: 0
  };

  if (isVictory) {
    // 勝利：獲得危險卡作為戰鬥卡
    if (gameState.phase !== 'pirate') {
      const rewardCard = createRewardCard(battle.selectedHazard);
      discardCards(gameState.robinsonDiscard, rewardCard);
      result.rewardCard = rewardCard;
    } else {
      // 海盜戰鬥勝利
      const pirate = gameState.pirates.find(p => p.instanceId === battle.selectedHazard.instanceId);
      if (pirate) pirate.defeated = true;
      gameState.piratesDefeated++;

      if (gameState.piratesDefeated >= 2) {
        gameState.victory = true;
        gameState.gameOver = true;
      }
    }

    // 扣除老化卡懲罰
    gameState.life -= agingPenalty;
    result.lifeLost = agingPenalty;
  } else {
    // 失敗：損失生命
    const lifeLost = Math.abs(difference);
    result.lifeLost = lifeLost + agingPenalty;
    result.canDestroy = true;
    result.destroyPoints = lifeLost; // 可用於銷毀卡牌的點數
  }

  // 檢查生命值
  if (gameState.life <= 0) {
    gameState.gameOver = true;
    gameState.victory = false;
  }

  return result;
}

/**
 * 放棄戰鬥（故意失敗）
 * @returns {Object} - 結果
 */
export function giveUpBattle() {
  const battle = gameState.currentBattle;
  if (!battle || !battle.selectedHazard) {
    return { error: true, message: '沒有進行中的戰鬥' };
  }

  // 海盜戰鬥不能放棄
  if (gameState.phase === 'pirate') {
    return { error: true, message: '海盜戰鬥不能放棄' };
  }

  return endBattle();
}

/**
 * 銷毀卡牌（使用失敗時的生命點數）
 * @param {string} cardInstanceId - 要銷毀的卡牌 ID
 * @param {number} availablePoints - 可用點數
 * @returns {Object} - 結果
 */
export function destroyCardWithPoints(cardInstanceId, availablePoints) {
  const battle = gameState.currentBattle;
  if (!battle) return { error: true, message: '沒有進行中的戰鬥' };

  const card = battle.playedCards.find(c => c.instanceId === cardInstanceId);
  if (!card) return { error: true, message: '找不到卡牌' };

  const cost = card.isAging ? 2 : (card.destroyCost || 1);
  if (availablePoints < cost) {
    return { error: true, message: `點數不足（需要 ${cost} 點）`, cost };
  }

  // 標記卡牌為銷毀（移出遊戲）
  gameState.destroyedCards.push(card);
  const index = battle.playedCards.indexOf(card);
  battle.playedCards.splice(index, 1);

  return { success: true, cost, card };
}

/**
 * 完成戰鬥結算
 * @param {number} finalLifeLost - 最終損失的生命值
 */
export function finalizeBattle(finalLifeLost) {
  const battle = gameState.currentBattle;
  if (!battle) return;

  // 扣除生命
  gameState.life -= finalLifeLost;

  // 將已出的卡牌放入棄牌堆（未被銷毀的）
  for (const card of battle.playedCards) {
    if (!card.isDestroyed) {
      // 重置卡牌狀態
      card.abilityUsed = false;
      card.isDoubled = false;
      discardCards(gameState.robinsonDiscard, card);
    }
  }

  // 清理戰鬥狀態
  gameState.currentBattle = null;

  // 檢查生命值
  if (gameState.life <= 0) {
    gameState.gameOver = true;
    gameState.victory = false;
  }
}

/**
 * 進入下一階段
 * @returns {boolean} - 是否成功進入下一階段
 */
function advancePhase() {
  // 將棄牌堆洗入危險牌堆
  gameState.hazardDeck = shuffle([...gameState.hazardDiscard]);
  gameState.hazardDiscard = [];

  switch (gameState.phase) {
    case 'green':
      gameState.phase = 'yellow';
      return true;
    case 'yellow':
      gameState.phase = 'red';
      return true;
    case 'red':
      // 進入海盜階段
      gameState.phase = 'pirate';
      return false; // 返回 false 表示需要特殊處理
    default:
      return false;
  }
}

/**
 * 開始海盜戰鬥
 * @param {number} pirateIndex - 海盜索引 (0 或 1)
 * @returns {Object} - 海盜資料
 */
export function startPirateBattle(pirateIndex) {
  const pirate = gameState.pirates[pirateIndex];
  if (!pirate || pirate.defeated) {
    return null;
  }

  gameState.currentBattle = {
    hazardChoices: null,
    selectedHazard: pirate,
    playedCards: [],
    freeCardsUsed: 0,
    freeCardsTotal: pirate.freeCards,
    currentFightingValue: 0,
    requiredValue: pirate.hazardValue,
    usedAbilities: [],
    isStopTriggered: false
  };

  return pirate;
}

/**
 * 獲取遊戲狀態摘要
 */
export function getGameSummary() {
  return {
    phase: gameState.phase,
    life: gameState.life,
    maxLife: gameState.maxLife,
    difficulty: gameState.difficultyLevel,
    robinsonDeckCount: gameState.robinsonDeck.length,
    robinsonDiscardCount: gameState.robinsonDiscard.length,
    hazardDeckCount: gameState.hazardDeck.length,
    hazardDiscardCount: gameState.hazardDiscard.length,
    agingDeckCount: gameState.agingDeck.length,
    piratesDefeated: gameState.piratesDefeated,
    gameOver: gameState.gameOver,
    victory: gameState.victory,
    currentBattle: gameState.currentBattle,
    pirates: gameState.pirates
  };
}

/**
 * 計算最終分數
 */
export function calculateScore() {
  let score = 0;

  // 剩餘生命
  score += gameState.life * 5;

  // 擊敗的海盜
  score += gameState.piratesDefeated * 15;

  // 剩餘危險卡（扣分）
  score -= gameState.hazardDeck.length * 3;

  // 老化卡（扣分）
  const agingInDeck = gameState.robinsonDeck.filter(c => c.isAging).length;
  const agingInDiscard = gameState.robinsonDiscard.filter(c => c.isAging).length;
  score -= (agingInDeck + agingInDiscard) * 5;

  // 戰鬥卡總值
  const allFightingCards = [...gameState.robinsonDeck, ...gameState.robinsonDiscard];
  const totalFightingValue = allFightingCards.reduce((sum, card) => {
    return sum + (card.fightingValue || 0);
  }, 0);
  score += totalFightingValue;

  return {
    score,
    breakdown: {
      life: gameState.life * 5,
      pirates: gameState.piratesDefeated * 15,
      hazards: -gameState.hazardDeck.length * 3,
      aging: -(agingInDeck + agingInDiscard) * 5,
      fighting: totalFightingValue
    }
  };
}
