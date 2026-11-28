// main.js - 程式入口、初始化

import { loadCardData, initGame } from './game.js';
import { initUI, updateUI, showDifficultySelection, showMessage, initLog } from './ui.js';

/**
 * 應用程式入口
 */
async function main() {
  // 初始化 UI
  initUI();

  // 載入卡牌資料
  showMessage('載入遊戲資料中...');

  const loaded = await loadCardData();
  if (!loaded) {
    showMessage('載入遊戲資料失敗，請重新整理頁面');
    return;
  }

  // 顯示難度選擇
  showDifficultySelection();
}

/**
 * 開始遊戲
 * @param {number} difficulty - 難度等級
 */
window.startGame = function (difficulty) {
  initGame(difficulty);
  initLog(difficulty);
  updateUI();
  showMessage('點擊「抽險境卡」開始遊戲');
};

// 啟動應用程式
document.addEventListener('DOMContentLoaded', main);
