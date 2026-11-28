// ui.js - UI 渲染與事件處理


const PHASE_NAMES = { green: '綠色', yellow: '黃色', red: '紅色', raider: '掠奪艦' };

// 上一次畫面的狀態，用來判斷要播哪些回饋動畫
const fxState = {
  life: null,
  phase: null,
  hazardKey: null,
  choiceKey: null,
  playedIds: new Set(),
  winning: null
};

// UI 狀態
const uiState = {
  pendingAbility: null, // { cardInstanceId, abilityType }
  destroyPoints: 0,
  battleResult: null,
  battleCount: 0
};

// DOM 元素快取
let elements = {};

// 日誌類型
const LogType = {
  INFO: 'info',
  SUCCESS: 'success',
  WARNING: 'warning',
  DANGER: 'danger',
  PHASE: 'phase',
  BATTLE: 'battle',
  ABILITY: 'ability'
};

/**
 * 初始化 UI
 */
function initUI() {
  cacheElements();
  bindEvents();
}

/**
 * 快取 DOM 元素
 */
function cacheElements() {
  elements = {
    // 左側面板 - 玩家狀態
    lifeDisplay: document.getElementById('life-display'),
    phaseDisplay: document.getElementById('phase-display'),
    difficultyDisplay: document.getElementById('difficulty-display'),
    lifeBarFill: document.getElementById('life-bar-fill'),
    phaseBlock: document.querySelector('.phase-block'),
    phaseDots: document.querySelectorAll('.phase-progress .phase-dot'),

    // 左側面板 - 牌堆狀態
    leftResolveCount: document.getElementById('left-resolve-count'),
    leftDiscardCount: document.getElementById('left-discard-count'),
    leftHazardCount: document.getElementById('left-hazard-count'),
    leftAgingCount: document.getElementById('left-aging-count'),

    // 左側面板 - 掠奪艦進度
    raiderSlot1: document.getElementById('raider-slot-1'),
    raiderSlot2: document.getElementById('raider-slot-2'),

    // 掠奪艦區
    raiderCards: document.getElementById('raider-cards'),
    raider1: document.getElementById('raider-1'),
    raider2: document.getElementById('raider-2'),

    // 危險區
    hazardDeck: document.getElementById('hazard-deck'),
    hazardCount: document.getElementById('hazard-count'),
    hazardChoices: document.getElementById('hazard-choices'),
    hazardChoiceCards: document.getElementById('hazard-choice-cards'),
    currentHazard: document.getElementById('current-hazard'),
    activeHazard: document.getElementById('active-hazard'),
    requiredValue: document.getElementById('required-value'),
    currentFightingValue: document.getElementById('current-fighting-value'),
    battleDifference: document.getElementById('battle-difference'),

    // 戰鬥區
    playedCards: document.getElementById('played-cards'),

    // 意志牌堆 區
    resolveDeck: document.getElementById('resolve-deck'),
    resolveCount: document.getElementById('resolve-count'),
    discardCount: document.getElementById('discard-count'),

    // 按鈕
    btnDrawHazard: document.getElementById('btn-draw-hazard'),
    btnDrawCard: document.getElementById('btn-draw-card'),
    btnEndBattle: document.getElementById('btn-end-battle'),
    btnGiveUp: document.getElementById('btn-give-up'),

    // 訊息
    gameMessage: document.getElementById('game-message'),

    // 模態框
    modalAbility: document.getElementById('modal-ability'),
    modalAbilityTitle: document.getElementById('modal-ability-title'),
    modalAbilityCards: document.getElementById('modal-ability-cards'),
    modalAbilityCancel: document.getElementById('modal-ability-cancel'),

    modalDestroy: document.getElementById('modal-destroy'),
    destroyPoints: document.getElementById('destroy-points'),
    modalDestroyCards: document.getElementById('modal-destroy-cards'),
    modalDestroyDone: document.getElementById('modal-destroy-done'),

    modalGameOver: document.getElementById('modal-game-over'),
    gameOverTitle: document.getElementById('game-over-title'),
    gameOverMessage: document.getElementById('game-over-message'),
    gameOverScore: document.getElementById('game-over-score'),
    btnRestart: document.getElementById('btn-restart'),

    modalDifficulty: document.getElementById('modal-difficulty'),

    // 日誌與規則
    sidePanel: document.getElementById('side-panel'),
    gameLog: document.getElementById('game-log'),
    logContent: document.getElementById('log-content'),
    btnClearLog: document.getElementById('btn-clear-log'),
    rulesContent: document.getElementById('rules-content'),

    // 棄牌堆查看
    modalDiscardView: document.getElementById('modal-discard-view'),
    discardViewCount: document.getElementById('discard-view-count'),
    discardViewCards: document.getElementById('discard-view-cards'),
    discardEmptyMsg: document.getElementById('discard-empty-msg'),
    modalDiscardClose: document.getElementById('modal-discard-close'),
    resolveDiscardDeck: document.getElementById('resolve-discard')
  };
}

/**
 * 綁定事件
 */
function bindEvents() {
  // 主要按鈕
  elements.btnDrawHazard.addEventListener('click', handleDrawHazard);
  // 還有免費次數就免費抽，否則付生命抽（原本只能點牌堆付費抽）
  elements.btnDrawCard.addEventListener('click', () => {
    const battle = gameState.currentBattle;
    handleDrawFightingCard(battle && battle.freeCardsUsed < battle.freeCardsTotal);
  });
  elements.btnEndBattle.addEventListener('click', handleEndBattle);
  elements.btnGiveUp.addEventListener('click', handleGiveUp);

  // 額外付費抽卡
  elements.resolveDeck.addEventListener('click', () => {
    if (gameState.currentBattle?.selectedHazard && !elements.btnDrawCard.classList.contains('hidden')) {
      handleDrawFightingCard(false);
    }
  });

  // 模態框
  elements.modalAbilityCancel.addEventListener('click', () => {
    uiState.pendingAbility = null;
    hideModal('ability');
  });

  elements.modalDestroyDone.addEventListener('click', handleDestroyDone);
  elements.btnRestart.addEventListener('click', () => window.location.reload());

  // 難度選擇
  document.querySelectorAll('.difficulty-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const level = parseInt(btn.dataset.level);
      hideModal('difficulty');
      window.startGame(level);
    });
  });

  // 清除日誌
  elements.btnClearLog.addEventListener('click', (e) => {
    e.stopPropagation(); // 防止觸發 toggle
    clearLog();
  });

  // 查看棄牌堆
  elements.resolveDiscardDeck.addEventListener('click', showDiscardPile);
  elements.modalDiscardClose.addEventListener('click', () => hideModal('discardView'));

  // 側邊欄區塊折疊
  document.querySelectorAll('.section-header').forEach(header => {
    header.addEventListener('click', (e) => {
      // 如果點擊的是按鈕，不觸發折疊
      if (e.target.closest('.btn-small')) return;

      const targetId = header.dataset.toggle;
      const content = document.getElementById(targetId);
      if (content) {
        content.classList.toggle('collapsed');
        header.classList.toggle('collapsed');
      }
    });
  });
}

/**
 * 更新整個 UI
 */
function updateUI() {
  const summary = getGameSummary();

  updateStatusBar(summary);
  updateLeftPanel(summary);
  updateDecks(summary);
  updateRaiders(summary);
  updateBattleArea(summary);
  updateButtons(summary);
}

/**
 * 更新狀態欄
 */
function updateStatusBar(summary) {
  setNumber(elements.lifeDisplay, summary.life);
  elements.lifeDisplay.classList.toggle('critical', summary.life <= 5);

  const lifeBlock = elements.lifeDisplay.closest('.status-block');
  if (fxState.life !== null && summary.life < fxState.life) {
    const lost = fxState.life - summary.life;
    pulseClass(lifeBlock, 'fx-hit');
    floatText(elements.lifeDisplay, `−${lost}`, 'damage');
    screenHit(lost);
  }
  if (fxState.life !== null && summary.life > fxState.life) {
    pulseClass(lifeBlock, 'fx-heal');
    floatText(elements.lifeDisplay, `+${summary.life - fxState.life}`, 'heal');
  }
  fxState.life = summary.life;

  elements.phaseDisplay.textContent = PHASE_NAMES[summary.phase];
  elements.phaseDisplay.className = `status-value phase-${summary.phase}`;

  if (fxState.phase !== null && summary.phase !== fxState.phase) {
    pulseClass(elements.phaseBlock, 'fx-phase-change');
    showBanner(`進入${PHASE_NAMES[summary.phase]}階段`,
      summary.phase === 'raider' ? '擊退兩艘掠奪艦就能升空' : '險境難度提高了', 'phase');
  }
  fxState.phase = summary.phase;

  elements.difficultyDisplay.textContent = `第 ${summary.difficulty} 級`;
}

/**
 * 更新左側面板
 */
function updateLeftPanel(summary) {
  // 更新生命值條
  const maxLife = summary.difficulty === 4 ? 18 : 22;
  const lifePercent = Math.max(0, (summary.life / maxLife) * 100);
  if (elements.lifeBarFill) {
    elements.lifeBarFill.style.width = `${lifePercent}%`;

    // 根據生命值變更顏色
    if (summary.life <= 5) {
      elements.lifeBarFill.style.background = 'linear-gradient(90deg, var(--red), #ff8a96)';
    } else if (summary.life <= 10) {
      elements.lifeBarFill.style.background = 'linear-gradient(90deg, var(--hazard), var(--yellow))';
    } else {
      elements.lifeBarFill.style.background = 'linear-gradient(90deg, var(--resolve), var(--accent))';
    }
  }

  // 更新階段進度
  if (elements.phaseBlock) {
    elements.phaseBlock.classList.remove('yellow-phase', 'red-phase', 'raider-phase');
    if (summary.phase === 'yellow') elements.phaseBlock.classList.add('yellow-phase');
    if (summary.phase === 'red') elements.phaseBlock.classList.add('red-phase');
    if (summary.phase === 'raider') elements.phaseBlock.classList.add('raider-phase');
  }

  // 更新階段指示器
  if (elements.phaseDots && elements.phaseDots.length) {
    const phaseOrder = ['green', 'yellow', 'red', 'raider'];
    const currentIndex = phaseOrder.indexOf(summary.phase);

    elements.phaseDots.forEach((dot, index) => {
      dot.classList.toggle('active', index === currentIndex);
    });
  }

  // 更新牌堆計數
  setNumber(elements.leftResolveCount, summary.resolveDeckCount);
  setNumber(elements.leftDiscardCount, summary.resolveDiscardCount);
  setNumber(elements.leftHazardCount, summary.hazardDeckCount);
  setNumber(elements.leftAgingCount, summary.agingDeckCount || 0);

  // 更新掠奪艦進度
  updateRaiderProgress(summary);
}

/**
 * 更新掠奪艦進度顯示
 */
function updateRaiderProgress(summary) {
  summary.raiders.forEach((raider, index) => {
    const slot = index === 0 ? elements.raiderSlot1 : elements.raiderSlot2;
    if (!slot) return;

    const stateEl = slot.querySelector('.raider-state');

    if (raider.defeated) {
      slot.classList.add('defeated');
      if (stateEl) stateEl.textContent = '已擊敗';
    } else {
      slot.classList.remove('defeated');
      if (stateEl) stateEl.textContent = summary.phase === 'raider' ? '可挑戰' : '未挑戰';
    }
  });
}

/**
 * 更新牌堆計數
 */
function updateDecks(summary) {
  setNumber(elements.hazardCount, summary.hazardDeckCount);
  setNumber(elements.resolveCount, summary.resolveDeckCount);
  setNumber(elements.discardCount, summary.resolveDiscardCount);
}

/**
 * 更新掠奪艦顯示
 */
function updateRaiders(summary) {
  summary.raiders.forEach((raider, index) => {
    const raiderEl = index === 0 ? elements.raider1 : elements.raider2;
    raiderEl.innerHTML = renderRaiderCard(raider);

    if (raider.defeated) {
      raiderEl.classList.add('defeated');
    }
  });
}

/**
 * 更新戰鬥區域
 */
function updateBattleArea(summary) {
  const battle = summary.currentBattle;

  // 顯示險境卡選擇
  if (battle?.hazardChoices) {
    elements.hazardChoices.classList.remove('hidden');
    elements.currentHazard.classList.add('hidden');
    renderHazardChoices(battle.hazardChoices);
  }
  // 顯示當前險境卡
  else if (battle?.selectedHazard) {
    elements.hazardChoices.classList.add('hidden');
    elements.currentHazard.classList.remove('hidden');
    fxState.choiceKey = null;
    renderCurrentHazard(battle, summary.phase);
  }
  // 無戰鬥
  else {
    elements.hazardChoices.classList.add('hidden');
    elements.currentHazard.classList.add('hidden');
    fxState.choiceKey = null;
    fxState.hazardKey = null;
    setScene(null);
  }

  // 已出的戰鬥卡
  renderPlayedCards(battle?.playedCards || []);
}

/**
 * 渲染險境卡選擇
 */
function renderHazardChoices(choices) {
  const key = choices.map(h => h.instanceId).join('|');
  if (key === fxState.choiceKey && elements.hazardChoiceCards.children.length) return;
  fxState.choiceKey = key;

  elements.hazardChoiceCards.innerHTML = choices.map((hazard, index) =>
    `<button type="button" class="card hazard-card is-actionable" data-choice-index="${index}"
      aria-label="面對「${hazard.name}」">
      ${renderHazardCardContent(hazard)}
    </button>`
  ).join('');
  flyFrom(document.getElementById('hazard-deck'), elements.hazardChoiceCards.children);

  // 綁定選擇事件：選中的放大、另一張淡出，再進入戰鬥
  const cards = elements.hazardChoiceCards.querySelectorAll('.card');
  cards.forEach(card => {
    card.addEventListener('click', async () => {
      if (elements.hazardChoiceCards.classList.contains('is-picking')) return;
      elements.hazardChoiceCards.classList.add('is-picking');
      cards.forEach(c => {
        c.classList.remove('fx-deal');
        c.classList.add(c === card ? 'fx-picked' : 'fx-dismissed');
      });
      await wait(280);
      elements.hazardChoiceCards.classList.remove('is-picking');
      handleSelectHazard(parseInt(card.dataset.choiceIndex));
    });
  });
}

/**
 * 渲染當前險境卡
 */
function renderCurrentHazard(battle, phase) {
  const hazard = battle.selectedHazard;
  const isRaider = phase === 'raider';

  if (isRaider) {
    elements.activeHazard.innerHTML = renderRaiderCardContent(hazard);
    elements.activeHazard.classList.remove('hazard-card');
    elements.activeHazard.classList.add('raider-card');
  } else {
    elements.activeHazard.innerHTML = renderHazardCardContent(hazard, phase);
    elements.activeHazard.classList.add('hazard-card');
    elements.activeHazard.classList.remove('raider-card');
  }

  const hazardKey = hazard.instanceId;
  if (hazardKey !== fxState.hazardKey) {
    fxState.hazardKey = hazardKey;
    setScene(hazard.image);
    fxState.winning = null;
    dealIn([elements.activeHazard], 'fx-reveal');
  }

  // 更新戰鬥資訊
  setNumber(elements.requiredValue, battle.requiredValue);
  setNumber(elements.currentFightingValue, battle.currentFightingValue);

  const diff = battle.currentFightingValue - battle.requiredValue;
  const winning = diff >= 0;
  setNumber(elements.battleDifference, diff, v => (v >= 0 ? `+${v}` : String(v)));
  elements.battleDifference.classList.toggle('winning', winning);
  elements.battleDifference.classList.toggle('losing', !winning);

  // 從落後翻成領先時給一個明顯的提示
  if (fxState.winning === false && winning) {
    pulseClass(elements.battleDifference.closest('#battle-info'), 'fx-turn-winning');
  }
  fxState.winning = winning;
}

/**
 * 戰場背景：目前險境的插圖鋪在險境區後面
 */
function setScene(image) {
  const area = document.getElementById('hazard-area');
  // 轉成絕對網址：CSS 變數裡的相對路徑會以 css/ 資料夾為基準
  if (image) area.style.setProperty('--scene', `url("${new URL(image, document.baseURI).href}")`);
  area.classList.toggle('has-scene', Boolean(image));
}

/**
 * 能力徽章：圖示＋文字
 */
function abilityChip(ability, count, className) {
  const icon = getAbilityIcon(ability);
  return `<div class="${className}">${icon ? iconSvg(icon, 'icon chip-icon') : ''}<span>${getAbilityText(ability, count)}</span></div>`;
}

/**
 * 渲染險境卡內容
 */
function renderHazardCardContent(hazard, activePhase = null) {
  const reward = hazard.reward;
  return `
    <div class="card-inner">
      <div class="card-face card-front">
        <div class="hazard-art">
          ${hazard.image ? `<img src="${hazard.image}" alt="" loading="lazy" draggable="false">` : ''}
          <div class="hazard-name">${hazard.name}</div>
        </div>
        <div class="hazard-values">
          <span class="hazard-value green ${activePhase === 'green' ? 'active' : ''}">${hazard.hazardValues.green}</span>
          <span class="hazard-value yellow ${activePhase === 'yellow' ? 'active' : ''}">${hazard.hazardValues.yellow}</span>
          <span class="hazard-value red ${activePhase === 'red' ? 'active' : ''}">${hazard.hazardValues.red}</span>
        </div>
        <div class="hazard-free-cards">免費: ${hazard.freeCards}</div>
        <div class="hazard-reward">
          <div class="reward-label">獎勵</div>
          <div class="reward-value">+${reward.fightingValue}</div>
          ${reward.ability ? abilityChip(reward.ability, reward.abilityCount, 'reward-ability') : ''}
        </div>
      </div>
    </div>
  `;
}

/**
 * 渲染掠奪艦卡
 */
function renderRaiderCard(raider) {
  return `
    <div class="card-inner">
      <div class="card-face card-front">
        ${iconSvg('interceptor-ship', 'icon raider-art')}
        <div class="raider-name">${raider.name}</div>
        <div class="raider-value">${raider.hazardValue}</div>
        <div class="raider-free">免費: ${raider.freeCards}</div>
        ${raider.specialAbilityText ? `<div class="raider-ability">${raider.specialAbilityText}</div>` : ''}
      </div>
    </div>
  `;
}

function renderRaiderCardContent(raider) {
  return `
    <div class="card-inner">
      <div class="card-face card-front">
        ${iconSvg('interceptor-ship', 'icon raider-art')}
        <div class="raider-name">${raider.name}</div>
        <div class="raider-value">${raider.hazardValue}</div>
        <div class="raider-free">免費: ${raider.freeCards}</div>
        ${raider.specialAbilityText ? `<div class="raider-ability">${raider.specialAbilityText}</div>` : ''}
      </div>
    </div>
  `;
}

/**
 * 渲染已出的戰鬥卡
 */
function renderPlayedCards(cards) {
  elements.playedCards.innerHTML = cards.map(card => renderFightingCard(card)).join('');

  // 新抽到的卡才播發牌動畫
  const fresh = [...elements.playedCards.querySelectorAll('.card')]
    .filter(el => !fxState.playedIds.has(el.dataset.instanceId));
  flyFrom(elements.resolveDeck, fresh);
  // 落地後在卡上飄出戰力
  const byId = new Map(cards.map(c => [c.instanceId, c]));
  fresh.forEach((el, i) => {
    const card = byId.get(el.dataset.instanceId);
    const value = card ? getCardFightingValue(card) : 0;
    if (!value) return;
    setTimeout(() => floatText(el, value > 0 ? `+${value}` : `${value}`, value > 0 ? 'power' : 'damage'), 420 + i * 110);
  });
  fxState.playedIds = new Set(cards.map(c => c.instanceId));

  // 綁定卡牌點擊事件（用於能力）
  elements.playedCards.querySelectorAll('.card').forEach(cardEl => {
    cardEl.addEventListener('click', () => {
      const instanceId = cardEl.dataset.instanceId;
      handleCardClick(instanceId);
    });
  });
}

/**
 * 渲染戰鬥卡
 */
function renderFightingCard(card) {
  const value = getCardFightingValue(card);
  const isAging = card.isAging;
  const cardClass = isAging ? 'aging-card' : 'fighting-card';
  const destroyedClass = card.isDestroyed ? 'destroyed' : '';
  const actionable = !isAging && card.ability && !card.abilityUsed && !card.isDestroyed ? 'is-actionable' : '';

  let displayValue = card.fightingValue;
  if (card.isDoubled) displayValue = `${card.fightingValue}×2`;
  if (card.isDestroyed) displayValue = '0';

  return `
    <div class="card ${cardClass} ${destroyedClass} ${actionable}" data-instance-id="${card.instanceId}">
      <div class="card-inner">
        <div class="card-face card-front">
          <div class="card-name">${card.name}</div>
          <div class="card-value ${card.fightingValue < 0 ? 'negative' : ''}">${displayValue}</div>
          ${isAging ? iconSvg('cracked-glass', 'icon card-watermark') : ''}
          ${card.ability ? abilityChip(card.ability, card.abilityCount, `card-ability ${card.abilityUsed ? 'used' : ''}`) : ''}
        </div>
      </div>
    </div>
  `;
}

/**
 * 更新按鈕狀態
 */
function updateButtons(summary) {
  const battle = summary.currentBattle;
  const inBattle = battle?.selectedHazard != null;
  const choosingHazard = battle?.hazardChoices != null;

  // 抽險境卡按鈕
  elements.btnDrawHazard.classList.toggle('hidden', inBattle || choosingHazard || summary.phase === 'raider');

  // 抽戰鬥卡按鈕
  const canDrawFree = inBattle && battle.freeCardsUsed < battle.freeCardsTotal && !battle.isStopTriggered;
  elements.btnDrawCard.classList.toggle('hidden', !inBattle);
  const paidCost = battle?.selectedHazard?.specialAbility === 'extraCost' ? 2 : 1;
  elements.btnDrawCard.disabled = inBattle && battle.isStopTriggered;
  elements.btnDrawCard.classList.toggle('is-paid', inBattle && !canDrawFree);
  elements.btnDrawCard.textContent = canDrawFree
    ? `抽卡・免費 ${battle.freeCardsTotal - battle.freeCardsUsed}`
    : `抽卡・−${paidCost} 生命`;

  // 結束戰鬥按鈕
  elements.btnEndBattle.classList.toggle('hidden', !inBattle);

  // 放棄戰鬥按鈕
  elements.btnGiveUp.classList.toggle('hidden', !inBattle || summary.phase === 'raider');

  // 掠奪艦戰鬥模式
  if (summary.phase === 'raider' && !inBattle && !summary.gameOver) {
    showRaiderSelection(summary.raiders);
  }
}

/**
 * 顯示掠奪艦選擇
 */
function showRaiderSelection(raiders) {
  elements.btnDrawHazard.classList.add('hidden');

  // 更新掠奪艦卡為可點擊
  raiders.forEach((raider, index) => {
    if (!raider.defeated) {
      const raiderEl = index === 0 ? elements.raider1 : elements.raider2;
      raiderEl.style.cursor = 'pointer';
      raiderEl.classList.add('is-actionable');
      raiderEl.onclick = () => handleStartRaiderBattle(index);
    }
  });

  showMessage('選擇要對抗的掠奪艦');
}

/**
 * 顯示訊息
 */
function showMessage(message) {
  elements.gameMessage.textContent = message;
  elements.gameMessage.classList.add('new-card');
  setTimeout(() => elements.gameMessage.classList.remove('new-card'), 300);
}

/**
 * 顯示模態框
 */
function showModal(type) {
  const modal = elements[`modal${type.charAt(0).toUpperCase() + type.slice(1)}`];
  if (modal) modal.classList.remove('hidden');
}

/**
 * 隱藏模態框
 */
function hideModal(type) {
  const modal = elements[`modal${type.charAt(0).toUpperCase() + type.slice(1)}`];
  if (modal) modal.classList.add('hidden');
}

// === 事件處理器 ===

/**
 * 處理抽險境卡
 */
function handleDrawHazard() {
  const previousPhase = gameState.phase;
  const result = drawHazardChoices();

  if (result === null) {
    // 進入掠奪艦階段
    addLog('險境卡用盡，進入掠奪艦階段！', LogType.PHASE);
    updateUI();
    return;
  }

  // 檢查是否進入新階段
  if (result.phase !== previousPhase) {
    const phaseNames = { green: '綠色', yellow: '黃色', red: '紅色' };
    addLog(`進入${phaseNames[result.phase]}階段`, LogType.PHASE);
  }

  uiState.battleCount++;
  addLog(`【第 ${uiState.battleCount} 場戰鬥】抽取險境卡選擇`, LogType.BATTLE);
  addLog(`選項 1: ${result.choices[0].name}`, LogType.INFO);
  addLog(`選項 2: ${result.choices[1].name}`, LogType.INFO);

  updateUI();
  showMessage('選擇一張險境卡面對');
}

/**
 * 處理選擇險境卡
 */
function handleSelectHazard(index) {
  const battle = gameState.currentBattle;
  const chosen = battle.hazardChoices[index];
  const discarded = battle.hazardChoices[1 - index];

  selectHazard(index);

  addLog(`選擇面對「${chosen.name}」`, LogType.BATTLE);
  addLog(`棄置「${discarded.name}」`, LogType.INFO);
  addLog(`危險值: ${gameState.currentBattle.requiredValue}，免費抽卡: ${gameState.currentBattle.freeCardsTotal}`, LogType.INFO);

  updateUI();
  showMessage(`開始戰鬥！免費抽 ${gameState.currentBattle.freeCardsTotal} 張卡`);
}

/**
 * 處理抽戰鬥卡
 */
function handleDrawFightingCard(isFree) {
  const result = drawFightingCard(isFree);

  if (result.error) {
    showMessage(result.message);
    addLog(result.message, LogType.WARNING);
    return;
  }

  // 檢查是否發生重洗
  if (result.reshuffleInfo) {
    addLog('--- 牌堆用盡，觸發重洗 ---', LogType.DANGER);
    if (result.reshuffleInfo.agingCardAdded) {
      addLog(`加入損耗卡「${result.reshuffleInfo.agingCardAdded.name}」`, LogType.WARNING);
    }
    addLog(`棄牌堆 ${result.reshuffleInfo.cardCount} 張卡洗入牌堆`, LogType.INFO);
  }

  updateUI();

  const card = result.card;
  const valueStr = card.fightingValue >= 0 ? `+${card.fightingValue}` : card.fightingValue;
  let logMsg = isFree ? '免費抽卡' : '付費抽卡(-1 生命)';
  logMsg += `：「${card.name}」(${valueStr})`;

  if (card.ability) {
    logMsg += ` [${getAbilityText(card.ability, card.abilityCount)}]`;
  }

  if (card.isAging) {
    addLog(logMsg, LogType.WARNING);
  } else {
    addLog(logMsg, LogType.INFO);
  }

  if (card.ability === 'stop') {
    addLog('觸發停止效果！無法繼續抽卡', LogType.DANGER);
  }

  let message = isFree ? '免費抽到' : '付費抽到';
  message += `「${card.name}」`;
  if (card.ability === 'stop') {
    message += '（觸發停止效果！）';
  }

  showMessage(message);
}

/**
 * 處理卡牌點擊（使用能力或選擇目標）
 */
function handleCardClick(instanceId) {
  const battle = gameState.currentBattle;
  if (!battle) return;

  const card = battle.playedCards.find(c => c.instanceId === instanceId);
  if (!card) return;

  // 如果正在選擇目標
  if (uiState.pendingAbility) {
    handleAbilityTarget(instanceId);
    return;
  }

  // 嘗試使用能力
  if (card.ability && !card.abilityUsed && !card.isDestroyed) {
    const result = useAbility(instanceId);

    if (result.needsTarget) {
      uiState.pendingAbility = {
        cardInstanceId: instanceId,
        abilityType: result.targetType
      };
      showAbilityTargetModal(result.targetType, instanceId);
      return;
    }

    if (result.error) {
      showMessage(result.message);
      return;
    }

    addLog(`使用「${card.name}」的能力：${result.message}`, LogType.ABILITY);
    updateUI();
    showMessage(result.message);
  }
}

/**
 * 顯示能力目標選擇模態框
 */
function showAbilityTargetModal(abilityType, sourceId) {
  const battle = gameState.currentBattle;
  const validTargets = battle.playedCards.filter(card => {
    if (card.instanceId === sourceId) return false;
    if (card.isDestroyed && abilityType !== 'copy') return false;

    switch (abilityType) {
      case 'destroy':
        return !card.isDestroyed;
      case 'double':
        return !card.isDestroyed && !card.isDoubled;
      case 'copy':
        return !card.isDestroyed && card.ability && !card.abilityUsed;
      case 'exchange':
        return true;
      default:
        return true;
    }
  });

  if (validTargets.length === 0) {
    showMessage('沒有有效的目標');
    uiState.pendingAbility = null;
    return;
  }

  const titleMap = {
    destroy: '選擇要銷毀的卡牌',
    double: '選擇要加倍的卡牌',
    copy: '選擇要複製能力的卡牌',
    exchange: '選擇要交換的卡牌'
  };

  elements.modalAbilityTitle.textContent = titleMap[abilityType];
  elements.modalAbilityCards.innerHTML = validTargets.map(card => renderFightingCard(card)).join('');

  // 綁定目標選擇
  elements.modalAbilityCards.querySelectorAll('.card').forEach(cardEl => {
    cardEl.addEventListener('click', () => {
      const targetId = cardEl.dataset.instanceId;
      handleAbilityTarget(targetId);
    });
  });

  showModal('ability');
}

/**
 * 處理能力目標選擇
 */
function handleAbilityTarget(targetId) {
  if (!uiState.pendingAbility) return;

  const result = useAbility(uiState.pendingAbility.cardInstanceId, targetId);
  uiState.pendingAbility = null;
  hideModal('ability');

  if (result.needsTarget) {
    // 複製能力可能需要再選目標
    uiState.pendingAbility = {
      cardInstanceId: targetId,
      abilityType: result.targetType
    };
    showAbilityTargetModal(result.targetType, targetId);
    return;
  }

  if (result.error) {
    showMessage(result.message);
    return;
  }

  // 檢查交換能力是否觸發重洗
  if (result.reshuffleInfo) {
    addLog('--- 牌堆用盡，觸發重洗 ---', LogType.DANGER);
    if (result.reshuffleInfo.agingCardAdded) {
      addLog(`加入損耗卡「${result.reshuffleInfo.agingCardAdded.name}」`, LogType.WARNING);
    }
    addLog(`棄牌堆 ${result.reshuffleInfo.cardCount} 張卡洗入牌堆`, LogType.INFO);
  }

  addLog(`能力效果：${result.message}`, LogType.ABILITY);
  updateUI();
  showMessage(result.message);
}

/**
 * 處理結束戰鬥
 */
function handleEndBattle() {
  const result = endBattle();

  if (result.error) {
    showMessage(result.message);
    return;
  }

  uiState.battleResult = result;

  if (result.isVictory) {
    handleVictory(result);
  } else {
    handleDefeat(result);
  }
}

/**
 * 處理戰鬥勝利
 */
function handleVictory(result) {
  let message = '戰鬥勝利！';

  addLog(`戰鬥勝利！戰鬥值 ${gameState.currentBattle?.currentFightingValue || 0} vs 危險值 ${gameState.currentBattle?.requiredValue || 0}`, LogType.SUCCESS);

  if (result.rewardCard) {
    message += `獲得「${result.rewardCard.name}」`;
    const valueStr = result.rewardCard.fightingValue >= 0 ? `+${result.rewardCard.fightingValue}` : result.rewardCard.fightingValue;
    addLog(`獲得新卡「${result.rewardCard.name}」(${valueStr})`, LogType.SUCCESS);
  }

  if (result.lifeLost > 0) {
    message += `（損耗卡扣除 ${result.lifeLost} 生命）`;
    addLog(`損耗卡效果：扣除 ${result.lifeLost} 生命`, LogType.WARNING);
  }

  // 打贏的險境卡變成獎勵卡，飛進棄牌堆
  if (result.rewardCard) ghostFly(elements.activeHazard, elements.resolveDiscardDeck);
  finalizeBattle(0); // 勝利時不額外扣生命
  updateUI();
  showMessage(message);
  if (!gameState.gameOver) {
    showBanner('勝利！', result.rewardCard ? `獲得「${result.rewardCard.name}」` : '掠奪艦被擊退了', 'win');
    sparks(document.querySelector('.fx-banner'), 22);
  }

  // 檢查遊戲結束
  if (gameState.gameOver) {
    showGameOver();
  }
}

/**
 * 處理戰鬥失敗
 */
function handleDefeat(result) {
  uiState.destroyPoints = result.destroyPoints;

  addLog(`戰鬥失敗！戰鬥值 ${gameState.currentBattle?.currentFightingValue || 0} vs 危險值 ${gameState.currentBattle?.requiredValue || 0}`, LogType.DANGER);
  addLog(`損失 ${result.lifeLost} 點生命（差距 ${result.difference}，損耗 ${result.agingPenalty}）`, LogType.DANGER);

  if (result.canDestroy && result.destroyPoints > 0) {
    addLog(`可用 ${result.destroyPoints} 點銷毀卡牌`, LogType.INFO);
  }

  showMessage(`戰鬥失敗！損失 ${result.lifeLost} 點生命`);

  // 顯示銷毀卡牌選項
  if (result.canDestroy && result.destroyPoints > 0 && gameState.currentBattle?.playedCards.length > 0) {
    showDestroyModal();
  } else {
    completeDefeat(result.lifeLost);
  }
}

/**
 * 顯示銷毀卡牌模態框
 */
function showDestroyModal() {
  const battle = gameState.currentBattle;
  elements.destroyPoints.textContent = uiState.destroyPoints;

  elements.modalDestroyCards.innerHTML = battle.playedCards.map(card => {
    const cost = card.isAging ? 2 : (card.destroyCost || 1);
    return `
      <div class="card ${card.isAging ? 'aging-card' : 'fighting-card'}"
           data-instance-id="${card.instanceId}"
           data-cost="${cost}">
        <div class="card-inner">
          <div class="card-face card-front">
            <div class="card-name">${card.name}</div>
            <div class="card-value">${card.fightingValue}</div>
            <div class="card-ability">銷毀: ${cost} 點</div>
          </div>
        </div>
      </div>
    `;
  }).join('');

  // 綁定銷毀事件
  elements.modalDestroyCards.querySelectorAll('.card').forEach(cardEl => {
    cardEl.addEventListener('click', () => {
      const instanceId = cardEl.dataset.instanceId;
      handleDestroyCard(instanceId);
    });
  });

  showModal('destroy');
}

/**
 * 處理銷毀卡牌
 */
function handleDestroyCard(instanceId) {
  const result = destroyCardWithPoints(instanceId, uiState.destroyPoints);

  if (result.error) {
    showMessage(result.message);
    return;
  }

  uiState.destroyPoints -= result.cost;
  elements.destroyPoints.textContent = uiState.destroyPoints;

  // 移除已銷毀的卡牌
  const cardEl = elements.modalDestroyCards.querySelector(`[data-instance-id="${instanceId}"]`);
  if (cardEl) cardEl.remove();

  addLog(`銷毀「${result.card.name}」（花費 ${result.cost} 點）`, LogType.INFO);
  showMessage(`銷毀了「${result.card.name}」`);
}

/**
 * 處理銷毀完成
 */
function handleDestroyDone() {
  hideModal('destroy');
  const result = uiState.battleResult;
  completeDefeat(result.lifeLost);
}

/**
 * 完成失敗結算
 */
function completeDefeat(lifeLost) {
  finalizeBattle(lifeLost);
  updateUI();

  if (gameState.gameOver) {
    showGameOver();
  } else {
    // 銷毀彈窗關掉後才顯示，避免橫幅蓋住彈窗內容
    showBanner('失敗', `損失 ${lifeLost} 點生命`, 'lose');
  }
}

/**
 * 處理放棄戰鬥
 */
function handleGiveUp() {
  addLog('主動放棄戰鬥', LogType.WARNING);

  const result = giveUpBattle();

  if (result.error) {
    showMessage(result.message);
    return;
  }

  uiState.battleResult = result;
  handleDefeat(result);
}

/**
 * 處理開始掠奪艦戰鬥
 */
function handleStartRaiderBattle(raiderIndex) {
  const raider = startRaiderBattle(raiderIndex);

  if (!raider) {
    showMessage('這位掠奪艦已被擊敗');
    return;
  }

  // 禁用掠奪艦點擊
  elements.raider1.onclick = null;
  elements.raider2.onclick = null;
  elements.raider1.style.cursor = '';
  elements.raider2.style.cursor = '';
  elements.raider1.classList.remove('is-actionable');
  elements.raider2.classList.remove('is-actionable');

  uiState.battleCount++;
  addLog(`【掠奪艦戰鬥 ${gameState.raidersDefeated + 1}/2】`, LogType.PHASE);
  addLog(`對抗「${raider.name}」`, LogType.BATTLE);
  addLog(`危險值: ${raider.hazardValue}，免費抽卡: ${raider.freeCards}`, LogType.INFO);
  if (raider.specialAbilityText) {
    addLog(`特殊能力: ${raider.specialAbilityText}`, LogType.WARNING);
  }

  updateUI();
  showMessage(`開始對抗「${raider.name}」！危險值: ${raider.hazardValue}`);
}

/**
 * 顯示遊戲結束畫面
 */
function showGameOver() {
  const score = calculateScore();

  if (gameState.victory) {
    addLog('=== 遊戲勝利！ ===', LogType.SUCCESS);
    addLog('擊退掠奪艦，求救信標成功升空！', LogType.SUCCESS);
  } else {
    addLog('=== 遊戲結束 ===', LogType.DANGER);
    addLog('探勘員沒能撐到救援…', LogType.DANGER);
  }
  addLog(`最終分數: ${score.score}`, LogType.PHASE);
  addLog(`剩餘生命: ${gameState.life}`, LogType.INFO);

  elements.gameOverTitle.textContent = gameState.victory ? '勝利！' : '失敗...';
  elements.gameOverMessage.textContent = gameState.victory
    ? '擊退掠奪艦，求救信標成功升空！'
    : '探勘員沒能撐到救援…';

  elements.gameOverScore.innerHTML = `
    <h4>最終分數: ${score.score}</h4>
    <ul style="list-style: none; text-align: left; margin-top: 10px;">
      <li>生命值: ${score.breakdown.life} 分</li>
      <li>掠奪艦: ${score.breakdown.raiders} 分</li>
      <li>險境卡: ${score.breakdown.hazards} 分</li>
      <li>損耗卡: ${score.breakdown.aging} 分</li>
      <li>戰鬥值: ${score.breakdown.fighting} 分</li>
    </ul>
  `;

  showModal('gameOver');
}

/**
 * 顯示難度選擇
 */
function showDifficultySelection() {
  showModal('difficulty');
}

/**
 * 顯示棄牌堆內容
 */
function showDiscardPile() {
  const discardPile = gameState.resolveDiscard;
  const count = discardPile.length;

  elements.discardViewCount.textContent = count;

  if (count === 0) {
    elements.discardViewCards.classList.add('hidden');
    elements.discardEmptyMsg.classList.remove('hidden');
  } else {
    elements.discardViewCards.classList.remove('hidden');
    elements.discardEmptyMsg.classList.add('hidden');

    // 渲染棄牌堆中的卡片
    elements.discardViewCards.innerHTML = discardPile.map(card => {
      const isAging = card.isAging;
      const cardClass = isAging ? 'aging-card' : 'fighting-card';
      const valueClass = card.fightingValue < 0 ? 'negative' : '';

      return `
        <div class="card ${cardClass}">
          <div class="card-inner">
            <div class="card-face card-front">
              <div class="card-name">${card.name}</div>
              <div class="card-value ${valueClass}">${card.fightingValue >= 0 ? '+' : ''}${card.fightingValue}</div>
              ${card.ability ? abilityChip(card.ability, card.abilityCount, 'card-ability') : ''}
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  showModal('discardView');
}

// === 日誌功能 ===

/**
 * 獲取當前時間字串
 */
function getTimeString() {
  const now = new Date();
  return `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;
}

/**
 * 添加日誌
 * @param {string} message - 日誌訊息
 * @param {string} type - 日誌類型
 */
function addLog(message, type = LogType.INFO) {
  const entry = document.createElement('div');
  entry.className = `log-entry log-${type}`;
  entry.innerHTML = `<span class="log-time">${getTimeString()}</span>${message}`;

  elements.logContent.appendChild(entry);

  // 自動滾動到底部
  elements.logContent.scrollTop = elements.logContent.scrollHeight;

  // 限制日誌數量（保留最新 100 條）
  while (elements.logContent.children.length > 100) {
    elements.logContent.removeChild(elements.logContent.firstChild);
  }
}

/**
 * 清除日誌
 */
function clearLog() {
  elements.logContent.innerHTML = '';
  addLog('日誌已清除', LogType.INFO);
}

/**
 * 初始化日誌（遊戲開始時調用）
 */
function initLog(difficulty) {
  clearLog();
  uiState.battleCount = 0;
  // 新的一局不播「扣血／換階段」等差異動畫
  Object.assign(fxState, { life: null, phase: null, hazardKey: null, choiceKey: null, playedIds: new Set(), winning: null });
  const difficultyNames = ['', '入門', '標準', '進階', '專家'];
  addLog(`遊戲開始 - ${difficultyNames[difficulty]}難度`, LogType.PHASE);
  addLog(`初始生命值: ${difficulty === 4 ? 18 : 20}`, LogType.INFO);
  addLog('進入綠色階段', LogType.PHASE);
}
