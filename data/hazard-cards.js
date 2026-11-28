// 卡牌資料（JSON 格式，包成全域變數讓 index.html 雙擊就能讀）
window.CARD_DATA = window.CARD_DATA || {};
window.CARD_DATA.hazards = {
  "hazards": [
    {
      "id": "h001", "name": "勘查墜落點", "freeCards": 1,
      "hazardValues": { "green": 0, "yellow": 1, "red": 3 },
      "reward": { "name": "勘查員", "fightingValue": 1, "ability": "card+1", "abilityCount": 1, "destroyCost": 1 }
    },
    {
      "id": "h002", "name": "勘查墜落點", "freeCards": 1,
      "hazardValues": { "green": 0, "yellow": 1, "red": 3 },
      "reward": { "name": "勘查員", "fightingValue": 0, "ability": "card+2", "abilityCount": 1, "destroyCost": 1 }
    },
    {
      "id": "h003", "name": "深入峽谷", "freeCards": 2,
      "hazardValues": { "green": 1, "yellow": 3, "red": 6 },
      "reward": { "name": "開路者", "fightingValue": 2, "ability": "card+1", "abilityCount": 1, "destroyCost": 1 }
    },
    {
      "id": "h004", "name": "深入峽谷", "freeCards": 2,
      "hazardValues": { "green": 1, "yellow": 3, "red": 6 },
      "reward": { "name": "開路者", "fightingValue": 1, "ability": "life+1", "abilityCount": 1, "destroyCost": 1 }
    },
    {
      "id": "h005", "name": "培養菌藻", "freeCards": 1,
      "hazardValues": { "green": 1, "yellow": 2, "red": 4 },
      "reward": { "name": "培育員", "fightingValue": 0, "ability": "life+2", "abilityCount": 1, "destroyCost": 1 }
    },
    {
      "id": "h006", "name": "培養菌藻", "freeCards": 1,
      "hazardValues": { "green": 1, "yellow": 2, "red": 4 },
      "reward": { "name": "培育員", "fightingValue": 1, "ability": "life+1", "abilityCount": 1, "destroyCost": 1 }
    },
    {
      "id": "h007", "name": "冰層取水", "freeCards": 2,
      "hazardValues": { "green": 0, "yellow": 1, "red": 3 },
      "reward": { "name": "鑽冰者", "fightingValue": 0, "ability": "life+1", "abilityCount": 1, "destroyCost": 1 }
    },
    {
      "id": "h008", "name": "冰層取水", "freeCards": 2,
      "hazardValues": { "green": 0, "yellow": 1, "red": 3 },
      "reward": { "name": "鑽冰者", "fightingValue": 1, "ability": null, "abilityCount": 0, "destroyCost": 1 }
    },
    {
      "id": "h009", "name": "改裝工具", "freeCards": 3,
      "hazardValues": { "green": 2, "yellow": 4, "red": 7 },
      "reward": { "name": "技師", "fightingValue": 3, "ability": null, "abilityCount": 0, "destroyCost": 1 }
    },
    {
      "id": "h010", "name": "改裝工具", "freeCards": 3,
      "hazardValues": { "green": 2, "yellow": 4, "red": 7 },
      "reward": { "name": "技師", "fightingValue": 2, "ability": "destroy", "abilityCount": 1, "destroyCost": 1 }
    },
    {
      "id": "h011", "name": "架設庇護艙", "freeCards": 2,
      "hazardValues": { "green": 2, "yellow": 5, "red": 8 },
      "reward": { "name": "構築者", "fightingValue": 3, "ability": "life+1", "abilityCount": 1, "destroyCost": 1 }
    },
    {
      "id": "h012", "name": "架設庇護艙", "freeCards": 2,
      "hazardValues": { "green": 2, "yellow": 5, "red": 8 },
      "reward": { "name": "構築者", "fightingValue": 2, "ability": "card+1", "abilityCount": 1, "destroyCost": 1 }
    },
    {
      "id": "h013", "name": "修復信標", "freeCards": 4,
      "hazardValues": { "green": 4, "yellow": 7, "red": 11 },
      "reward": { "name": "通訊官", "fightingValue": 4, "ability": "card+1", "abilityCount": 1, "destroyCost": 1 }
    },
    {
      "id": "h014", "name": "修復信標", "freeCards": 4,
      "hazardValues": { "green": 4, "yellow": 7, "red": 11 },
      "reward": { "name": "通訊官", "fightingValue": 3, "ability": "double", "abilityCount": 1, "destroyCost": 1 }
    },
    {
      "id": "h015", "name": "異星掠食者", "freeCards": 2,
      "hazardValues": { "green": 3, "yellow": 5, "red": 8 },
      "reward": { "name": "追蹤者", "fightingValue": 2, "ability": "card+2", "abilityCount": 1, "destroyCost": 1 }
    },
    {
      "id": "h016", "name": "異星掠食者", "freeCards": 2,
      "hazardValues": { "green": 3, "yellow": 5, "red": 8 },
      "reward": { "name": "追蹤者", "fightingValue": 3, "ability": "destroy", "abilityCount": 1, "destroyCost": 1 }
    },
    {
      "id": "h017", "name": "失控機兵", "freeCards": 3,
      "hazardValues": { "green": 5, "yellow": 8, "red": 12 },
      "reward": { "name": "戰士", "fightingValue": 4, "ability": "destroy", "abilityCount": 1, "destroyCost": 1 }
    },
    {
      "id": "h018", "name": "失控機兵", "freeCards": 3,
      "hazardValues": { "green": 5, "yellow": 8, "red": 12 },
      "reward": { "name": "戰士", "fightingValue": 4, "ability": "card+1", "abilityCount": 1, "destroyCost": 1 }
    },
    {
      "id": "h019", "name": "殘骸墜落區", "freeCards": 1,
      "hazardValues": { "green": 0, "yellow": 2, "red": 5 },
      "reward": { "name": "回收員", "fightingValue": 1, "ability": "double", "abilityCount": 1, "destroyCost": 1 }
    },
    {
      "id": "h020", "name": "殘骸墜落區", "freeCards": 1,
      "hazardValues": { "green": 0, "yellow": 2, "red": 5 },
      "reward": { "name": "回收員", "fightingValue": 0, "ability": "copy", "abilityCount": 1, "destroyCost": 1 }
    },
    {
      "id": "h021", "name": "潛入墜艦", "freeCards": 3,
      "hazardValues": { "green": 2, "yellow": 4, "red": 7 },
      "reward": { "name": "潛行者", "fightingValue": 2, "ability": "life+2", "abilityCount": 1, "destroyCost": 1 }
    },
    {
      "id": "h022", "name": "潛入墜艦", "freeCards": 3,
      "hazardValues": { "green": 2, "yellow": 4, "red": 7 },
      "reward": { "name": "潛行者", "fightingValue": 1, "ability": "copy", "abilityCount": 1, "destroyCost": 1 }
    },
    {
      "id": "h023", "name": "磁暴區", "freeCards": 2,
      "hazardValues": { "green": 1, "yellow": 3, "red": 5 },
      "reward": { "name": "導航員", "fightingValue": 1, "ability": "exchange", "abilityCount": 2, "destroyCost": 1 }
    },
    {
      "id": "h024", "name": "磁暴區", "freeCards": 2,
      "hazardValues": { "green": 1, "yellow": 3, "red": 5 },
      "reward": { "name": "導航員", "fightingValue": 2, "ability": "exchange", "abilityCount": 1, "destroyCost": 1 }
    },
    {
      "id": "h025", "name": "破譯碑文", "freeCards": 2,
      "hazardValues": { "green": 2, "yellow": 4, "red": 6 },
      "reward": { "name": "解碼者", "fightingValue": 1, "ability": "step-1", "abilityCount": 1, "destroyCost": 1 }
    },
    {
      "id": "h026", "name": "破譯碑文", "freeCards": 2,
      "hazardValues": { "green": 2, "yellow": 4, "red": 6 },
      "reward": { "name": "解碼者", "fightingValue": 2, "ability": "step-1", "abilityCount": 1, "destroyCost": 1 }
    },
    {
      "id": "h027", "name": "模擬訓練", "freeCards": 3,
      "hazardValues": { "green": 3, "yellow": 6, "red": 9 },
      "reward": { "name": "教官", "fightingValue": 4, "ability": "exchange", "abilityCount": 1, "destroyCost": 1 }
    },
    {
      "id": "h028", "name": "模擬訓練", "freeCards": 3,
      "hazardValues": { "green": 3, "yellow": 6, "red": 9 },
      "reward": { "name": "教官", "fightingValue": 3, "ability": "card+2", "abilityCount": 1, "destroyCost": 1 }
    },
    {
      "id": "h029", "name": "攔截訊號", "freeCards": 2,
      "hazardValues": { "green": 1, "yellow": 2, "red": 4 },
      "reward": { "name": "監聽員", "fightingValue": 1, "ability": "card+1", "abilityCount": 1, "destroyCost": 1 }
    },
    {
      "id": "h030", "name": "攔截訊號", "freeCards": 2,
      "hazardValues": { "green": 1, "yellow": 2, "red": 4 },
      "reward": { "name": "監聽員", "fightingValue": 0, "ability": "destroy", "abilityCount": 1, "destroyCost": 1 }
    }
  ]
};
