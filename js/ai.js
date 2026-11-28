// ai.js - AI 代玩：讀取局面 → 問 OpenAI 模型 → 只執行白名單內的動作
// 安全原則：key 預設只放在記憶體；只送到 api.openai.com；AI 的文字一律用 textContent 顯示；
//           AI 只能回傳固定格式的 JSON，不在白名單的動作一律不執行。

const AI_API = 'https://api.openai.com/v1';
const AI_STORAGE_KEY = 'lonesignal.openaiKey';
const AI_MAX_STEPS = 200;
const AI_MAX_ERRORS = 3;
const AI_STEP_DELAY = 550; // 每步之間的停頓（會再除以遊戲速度）；AI 思考時間另計

const ai = {
  key: '',
  running: false,
  steps: 0,
  tokens: 0,
  errors: 0,
  controller: null,
  // 發動後沒有效果的能力（例如綠色階段的「階段 -1」），這場戰鬥不再讓 AI 選
  failedAbilities: new Set()
};

const AI_SYSTEM_PROMPT = `你在玩單人卡牌遊戲《孤星訊號》，目標是撐過綠、黃、紅三個階段後擊退 2 艘掠奪艦，生命歸零就輸。
規則重點：
- 每回合從兩張險境卡選一張面對，難度看目前階段（綠/黃/紅）。
- 戰鬥時抽意志卡加總戰力；險境卡上的「免費」次數用完後，每多抽 1 張扣 1 生命（部分掠奪艦扣 2）。
- 戰力 ≥ 難度就勝利，險境卡變成你的獎勵卡；失敗扣掉差距的生命，扣掉的點數可用來移除本回合出過的卡（一般卡 1 點、損耗卡 2 點）。
- 已出的卡若有能力可以發動：+卡牌（多一次免費抽）、+生命、銷毀、加倍、複製、階段-1、交換。
- 牌堆抽完重洗時會混入損耗卡（負值或停止抽卡），所以不要無謂地多抽。
- 早期故意輸掉便宜的險境來移除弱卡（無力、恍神）是好策略；決戰前要留足生命。
你每次只決定一個動作，只能從 legal_actions 裡挑。
只回傳 JSON，格式：{"action":"動作名稱", 其他欄位..., "reason":"20 字內的繁體中文理由"}`;

/* ---------------- 讀取局面 ---------------- */

function aiVisible(id) {
  const el = document.getElementById(id);
  return el && !el.classList.contains('hidden');
}

function aiCardInfo(card) {
  return {
    id: card.instanceId,
    name: card.name,
    value: card.fightingValue,
    ability: card.ability || null,
    abilityUsed: Boolean(card.abilityUsed),
    destroyed: Boolean(card.isDestroyed),
    wear: Boolean(card.isAging)
  };
}

/**
 * 整理目前畫面能做的事。kind 決定要不要問 AI；auto 表示不用問、直接做。
 */
function aiObserve() {
  const summary = getGameSummary();
  const base = { life: summary.life, phase: summary.phase, resolveDeck: summary.resolveDeckCount, discard: summary.resolveDiscardCount, hazardsLeft: summary.hazardDeckCount, raidersDefeated: summary.raidersDefeated };

  if (aiVisible('modal-game-over')) return { kind: 'over' };
  if (aiVisible('modal-difficulty')) return { kind: 'not-started' };
  if (aiVisible('modal-discard-view')) return { kind: 'auto', run: () => document.getElementById('modal-discard-close').click(), label: '關閉棄牌堆視窗' };

  if (aiVisible('modal-destroy')) {
    const points = uiState.destroyPoints;
    const options = [...document.querySelectorAll('#modal-destroy-cards .card')]
      .map(el => ({ el, id: el.dataset.instanceId, cost: Number(el.dataset.cost) }))
      .filter(o => o.cost <= points);
    if (!options.length) return { kind: 'auto', run: () => document.getElementById('modal-destroy-done').click(), label: '沒有可移除的卡，完成' };
    const cards = options.map(o => ({ ...aiCardInfo(gameState.currentBattle.playedCards.find(c => c.instanceId === o.id)), cost: o.cost }));
    return {
      kind: 'ask', state: { ...base, situation: '戰鬥失敗，可以用點數移除本回合出過的卡（讓牌組變強）', destroyPoints: points, cards },
      legal: ['destroy：{"action":"destroy","cards":["id",...]} 總花費不超過 destroyPoints；不想移除就傳空陣列'],
      validate: a => a.action === 'destroy' && Array.isArray(a.cards) && a.cards.every(id => options.some(o => o.id === id)) &&
        a.cards.reduce((sum, id) => sum + options.find(o => o.id === id).cost, 0) <= points,
      run: async a => {
        for (const id of a.cards) {
          document.querySelector(`#modal-destroy-cards .card[data-instance-id="${CSS.escape(id)}"]`)?.click();
          await wait(250);
        }
        document.getElementById('modal-destroy-done').click();
      }
    };
  }

  if (aiVisible('modal-ability')) {
    const ids = [...document.querySelectorAll('#modal-ability-cards .card')].map(el => el.dataset.instanceId);
    const cards = gameState.currentBattle.playedCards.filter(c => ids.includes(c.instanceId)).map(aiCardInfo);
    return {
      kind: 'ask', state: { ...base, situation: document.getElementById('modal-ability-title').textContent, targets: cards },
      legal: ['target：{"action":"target","card":"id"}', 'cancel：{"action":"cancel"}'],
      validate: a => (a.action === 'target' && ids.includes(a.card)) || a.action === 'cancel',
      run: a => a.action === 'cancel'
        ? document.getElementById('modal-ability-cancel').click()
        : document.querySelector(`#modal-ability-cards .card[data-instance-id="${CSS.escape(a.card)}"]`)?.click()
    };
  }

  const battle = summary.currentBattle;

  if (!battle?.selectedHazard) ai.failedAbilities.clear();

  if (battle?.hazardChoices && aiVisible('hazard-choices')) {
    const choices = battle.hazardChoices.map((h, i) => ({
      index: i, name: h.name, difficulty: h.hazardValues[summary.phase], freeDraws: h.freeCards,
      reward: { value: h.reward.fightingValue, ability: h.reward.ability || null }
    }));
    return {
      kind: 'ask', state: { ...base, situation: '從兩張險境卡選一張面對', choices },
      legal: ['choose：{"action":"choose","index":0 或 1}'],
      validate: a => a.action === 'choose' && (a.index === 0 || a.index === 1),
      run: a => document.querySelector(`#hazard-choice-cards .card[data-choice-index="${a.index}"]`)?.click(),
      settle: 450
    };
  }

  if (battle?.selectedHazard && aiVisible('btn-end-battle')) {
    const freeLeft = battle.freeCardsTotal - battle.freeCardsUsed;
    const drawBtn = document.getElementById('btn-draw-card');
    const canDraw = !drawBtn.disabled;
    const isRaider = summary.phase === 'raider';
    const paidCost = battle.selectedHazard.specialAbility === 'extraCost' ? 2 : 1;
    const played = battle.playedCards.map(aiCardInfo);
    const usable = battle.playedCards
      .filter(c => !c.isAging && c.ability && !c.abilityUsed && !c.isDestroyed && !ai.failedAbilities.has(c.instanceId))
      .map(c => c.instanceId);
    const legal = [];
    if (canDraw) legal.push(freeLeft > 0 ? 'draw：免費抽 1 張 {"action":"draw"}' : `draw：付 ${paidCost} 生命抽 1 張 {"action":"draw"}`);
    if (usable.length) legal.push(`ability：發動已出卡的能力 {"action":"ability","card":"id"}，可用 id：${usable.join(', ')}`);
    legal.push('end：結束戰鬥結算 {"action":"end"}');
    if (!isRaider) legal.push('give_up：直接放棄（算失敗，可移除卡）{"action":"give_up"}');
    return {
      kind: 'ask',
      state: {
        ...base, situation: isRaider ? `掠奪艦決戰：${battle.selectedHazard.name}（不能放棄）` : `對抗險境：${battle.selectedHazard.name}`,
        required: battle.requiredValue, currentPower: battle.currentFightingValue, freeDrawsLeft: Math.max(0, freeLeft),
        paidDrawCost: paidCost, stopTriggered: Boolean(battle.isStopTriggered), raiderRule: battle.selectedHazard.specialAbilityText || null, played
      },
      legal,
      validate: a => (a.action === 'draw' && canDraw) || (a.action === 'ability' && usable.includes(a.card)) ||
        a.action === 'end' || (a.action === 'give_up' && !isRaider),
      run: async a => {
        if (a.action === 'draw') drawBtn.click();
        if (a.action === 'ability') {
          document.querySelector(`#played-cards .card[data-instance-id="${CSS.escape(a.card)}"]`)?.click();
          await wait(60);
          const card = gameState.currentBattle?.playedCards.find(c => c.instanceId === a.card);
          if (card && !card.abilityUsed && !aiVisible('modal-ability')) ai.failedAbilities.add(a.card);
        }
        if (a.action === 'end') document.getElementById('btn-end-battle').click();
        if (a.action === 'give_up') document.getElementById('btn-give-up').click();
      }
    };
  }

  const raiderEls = [...document.querySelectorAll('#raider-cards .card.is-actionable')];
  if (summary.phase === 'raider' && raiderEls.length) {
    if (raiderEls.length === 1) return { kind: 'auto', run: () => raiderEls[0].click(), label: '只剩一艘掠奪艦，直接迎戰' };
    const raiders = summary.raiders.map((r, i) => ({ index: i, name: r.name, difficulty: r.hazardValue, freeDraws: r.freeCards, rule: r.specialAbilityText || null, defeated: r.defeated }));
    return {
      kind: 'ask', state: { ...base, situation: '選擇先對抗哪一艘掠奪艦', raiders },
      legal: ['raider：{"action":"raider","index":0 或 1}（不能選已擊敗的）'],
      validate: a => a.action === 'raider' && raiders[a.index] && !raiders[a.index].defeated,
      run: a => document.getElementById(`raider-${a.index + 1}`).click()
    };
  }

  if (aiVisible('btn-draw-hazard')) return { kind: 'auto', run: () => document.getElementById('btn-draw-hazard').click(), label: '翻開兩張險境卡' };

  return { kind: 'idle' };
}

/* ---------------- 呼叫 OpenAI ---------------- */

async function aiRequest(path, options = {}) {
  ai.controller = new AbortController();
  const timer = setTimeout(() => ai.controller.abort(), 60000);
  try {
    const res = await fetch(`${AI_API}${path}`, {
      ...options,
      signal: ai.controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ai.key}`, ...(options.headers || {}) }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.error?.message || '';
      if (res.status === 401) throw new Error('API key 無效或已被停用');
      if (res.status === 429) throw new Error('達到速率或額度上限，請稍後再試或檢查帳單');
      if (res.status === 404) throw new Error('找不到這個模型，請換一個');
      throw new Error(`OpenAI 回應錯誤（${res.status}）${msg ? '：' + msg.slice(0, 120) : ''}`);
    }
    return data;
  } catch (err) {
    if (err.name === 'AbortError') throw new Error(ai.running ? '等待太久，已取消這次請求' : '已停止');
    if (err instanceof TypeError) throw new Error('連不到 OpenAI，請檢查網路');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

// 只允許一般對話模型；會上網搜尋、操作電腦或處理語音圖片的模型一律不用
const AI_MODEL_ALLOWED = /^(gpt-|o\d|chatgpt-)/;
const AI_MODEL_BLOCKED = /(search|computer|deep-research|audio|realtime|tts|transcribe|image|embedding|instruct|moderation|dall|whisper|codex)/i;

function aiIsSafeModel(id) {
  return typeof id === 'string' && AI_MODEL_ALLOWED.test(id) && !AI_MODEL_BLOCKED.test(id);
}

async function aiLoadModels() {
  const data = await aiRequest('/models');
  return (data.data || [])
    .map(m => m.id)
    .filter(aiIsSafeModel)
    .sort((a, b) => b.localeCompare(a));
}

/**
 * 組出送給 OpenAI 的請求內容：只放這四個欄位。
 * 不帶 tools、tool_choice、web_search_options 等任何工具或搜尋設定，模型就無法上網或呼叫工具。
 */
function aiBuildBody(model, userContent) {
  if (!aiIsSafeModel(model)) throw new Error(`不允許使用這個模型：${String(model).slice(0, 40)}`);
  const body = {
    model,
    messages: [{ role: 'system', content: AI_SYSTEM_PROMPT }, { role: 'user', content: userContent }],
    response_format: { type: 'json_object' }
  };
  const allowedKeys = ['model', 'messages', 'response_format'];
  if (Object.keys(body).some(k => !allowedKeys.includes(k))) throw new Error('請求內容含有不允許的欄位');
  return JSON.stringify(body);
}

async function aiDecide(obs, model) {
  const user = JSON.stringify({ state: obs.state, legal_actions: obs.legal }, null, 0);
  const data = await aiRequest('/chat/completions', { method: 'POST', body: aiBuildBody(model, user) });
  ai.tokens += data?.usage?.total_tokens || 0;
  const text = data?.choices?.[0]?.message?.content || '';
  let action;
  try { action = JSON.parse(text); } catch { throw new Error('AI 回傳的不是 JSON'); }
  if (!action || typeof action !== 'object') throw new Error('AI 回傳格式不對');
  return action;
}

/* ---------------- 迴圈 ---------------- */

async function aiLoop() {
  const model = aiEls.model.value;
  while (ai.running) {
    if (ai.steps >= AI_MAX_STEPS) { aiStop(`已達 ${AI_MAX_STEPS} 步上限，自動停止`); break; }
    const obs = aiObserve();

    if (obs.kind === 'over') { aiStop('遊戲結束'); break; }
    if (obs.kind === 'not-started') { aiStop('請先選擇難度開始遊戲'); break; }
    if (obs.kind === 'idle') { await wait(400); continue; }

    try {
      if (obs.kind === 'auto') {
        aiSetState(obs.label);
        await obs.run();
      } else {
        aiSetState('AI 思考中…');
        const action = await aiDecide(obs, model);
        if (!ai.running) break;
        if (!obs.validate(action)) throw new Error(`AI 選了不允許的動作：${String(action.action).slice(0, 20)}`);
        aiAddThought(action);
        await obs.run(action);
        if (obs.settle) await wait(obs.settle);
      }
      ai.errors = 0;
      ai.steps++;
      aiRenderStats();
    } catch (err) {
      ai.errors++;
      aiSetState(err.message, true);
      if (!ai.running || ai.errors >= AI_MAX_ERRORS || /key|額度|模型|網路|不允許使用|不允許的欄位/.test(err.message)) {
        aiStop(ai.errors >= AI_MAX_ERRORS ? `連續出錯 ${AI_MAX_ERRORS} 次，已停止：${err.message}` : err.message);
        break;
      }
    }
    await wait(AI_STEP_DELAY);
  }
}

/* ---------------- 介面 ---------------- */

let aiEls = {};

function aiSetState(text, isError = false) {
  aiEls.state.textContent = text;
  aiEls.state.classList.toggle('is-error', isError);
}

function aiRenderStats() {
  aiEls.steps.textContent = ai.steps;
  aiEls.tokens.textContent = ai.tokens.toLocaleString();
  aiEls.fabText.textContent = ai.running ? `AI 操作中 ${ai.steps}` : 'AI 代玩';
  aiEls.fab.classList.toggle('is-running', ai.running);
}

const AI_ACTION_NAMES = { choose: '選險境', draw: '抽卡', ability: '發動能力', end: '結束戰鬥', give_up: '放棄', raider: '選掠奪艦', destroy: '移除卡', target: '選目標', cancel: '取消' };

function aiAddThought(action) {
  const li = document.createElement('li');
  const name = document.createElement('b');
  name.textContent = AI_ACTION_NAMES[action.action] || action.action;
  const reason = document.createElement('span');
  reason.textContent = typeof action.reason === 'string' ? action.reason.slice(0, 60) : '';
  li.append(name, reason);
  aiEls.thoughts.prepend(li);
  while (aiEls.thoughts.children.length > 6) aiEls.thoughts.lastChild.remove();
}

function aiStart() {
  ai.key = aiEls.key.value.trim();
  if (!ai.key) { aiSetState('請先輸入 API key', true); return; }
  if (!aiEls.model.value) { aiSetState('請先載入並選擇模型', true); return; }
  if (!aiIsSafeModel(aiEls.model.value)) { aiSetState('這個模型可能會上網搜尋或操作工具，不允許使用', true); return; }
  if (aiVisible('modal-difficulty')) { aiSetState('請先選擇難度開始遊戲', true); return; }
  aiPersistKey();
  Object.assign(ai, { running: true, steps: 0, tokens: 0, errors: 0 });
  aiEls.thoughts.textContent = '';
  aiEls.start.disabled = true;
  aiEls.stop.disabled = false;
  aiRenderStats();
  aiSetState('開始');
  aiLoop();
}

function aiStop(reason = '已停止') {
  ai.running = false;
  ai.controller?.abort();
  aiEls.start.disabled = false;
  aiEls.stop.disabled = true;
  aiSetState(reason, /錯|無效|上限|不允許|連不到/.test(reason));
  aiRenderStats();
}

function aiPersistKey() {
  try {
    if (aiEls.remember.checked) localStorage.setItem(AI_STORAGE_KEY, aiEls.key.value.trim());
    else localStorage.removeItem(AI_STORAGE_KEY);
  } catch { /* 無痕模式等情況不能寫入，就只放在記憶體 */ }
}

function aiTogglePanel(open) {
  const show = open ?? aiEls.panel.classList.contains('hidden');
  aiEls.panel.classList.toggle('hidden', !show);
  aiEls.fab.setAttribute('aria-expanded', String(show));
  if (show && !aiEls.key.value) aiEls.key.focus();
}

function initAI() {
  aiEls = {
    fab: document.getElementById('ai-fab'), fabText: document.getElementById('ai-fab-text'),
    panel: document.getElementById('ai-panel'), close: document.getElementById('ai-close'),
    key: document.getElementById('ai-key'), keyToggle: document.getElementById('ai-key-toggle'),
    remember: document.getElementById('ai-remember'), clear: document.getElementById('ai-clear'),
    model: document.getElementById('ai-model'), loadModels: document.getElementById('ai-load-models'),
    start: document.getElementById('ai-start'), stop: document.getElementById('ai-stop'),
    steps: document.getElementById('ai-steps'), tokens: document.getElementById('ai-tokens'),
    state: document.getElementById('ai-state'), thoughts: document.getElementById('ai-thoughts')
  };
  document.getElementById('ai-max-steps').textContent = AI_MAX_STEPS;

  try {
    const saved = localStorage.getItem(AI_STORAGE_KEY);
    if (saved) { aiEls.key.value = saved; aiEls.remember.checked = true; }
  } catch { /* 不能讀就略過 */ }

  aiEls.fab.addEventListener('click', () => aiTogglePanel());
  aiEls.close.addEventListener('click', () => aiTogglePanel(false));
  aiEls.keyToggle.addEventListener('click', () => {
    const show = aiEls.key.type === 'password';
    aiEls.key.type = show ? 'text' : 'password';
    aiEls.keyToggle.textContent = show ? '隱藏' : '顯示';
  });
  aiEls.remember.addEventListener('change', aiPersistKey);
  aiEls.clear.addEventListener('click', () => {
    aiEls.key.value = '';
    ai.key = '';
    aiEls.remember.checked = false;
    try { localStorage.removeItem(AI_STORAGE_KEY); } catch { /* 略過 */ }
    aiSetState('key 已清除');
  });
  aiEls.loadModels.addEventListener('click', async () => {
    ai.key = aiEls.key.value.trim();
    if (!ai.key) { aiSetState('請先輸入 API key', true); return; }
    aiEls.loadModels.disabled = true;
    aiSetState('載入模型中…');
    try {
      const models = await aiLoadModels();
      aiEls.model.textContent = '';
      models.forEach(id => aiEls.model.add(new Option(id, id)));
      const cheap = models.find(id => /mini|nano/.test(id));
      if (cheap) aiEls.model.value = cheap;
      aiSetState(models.length ? `找到 ${models.length} 個可用模型` : '這個 key 沒有可用的對話模型', !models.length);
      aiPersistKey();
    } catch (err) {
      aiSetState(err.message, true);
    } finally {
      aiEls.loadModels.disabled = false;
    }
  });
  aiEls.start.addEventListener('click', aiStart);
  aiEls.stop.addEventListener('click', () => aiStop('已停止'));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !aiEls.panel.classList.contains('hidden')) aiTogglePanel(false); });
}
