# 梨梨介面

自己的 Herdr 版面：space 底下直接列出 agent 和終端機，不用切換就看得到狀態、context 和用量，加上看板娘：梨梨，或是星遙。

## 安裝

需要 Node 和 Herdr 桌面版。不用裝套件。

```powershell
node install/install.mjs                   # 裝版面、主題、面板
herdr-app do layout.switch --name lili     # 切過去
node install/install.mjs --statusline      # 讓 Claude Code 把 context 和用量交給側欄
```

最後一步會改 `~/.claude/settings.json` 的 `statusLine.command`，影響所有 Claude Code 視窗，改之前會先備份。
換掉之後，在 Herdr 裡的 Claude Code 底部不再顯示那兩行；在 Herdr 以外照舊顯示 `ccstatusline`。

沒做最後一步也能用，只是沒有 context 外圈和用量。

## 換角色和背景

點看板娘右上角的衣架按鈕打開挑選面板；視窗太矮、她讓開時，按鈕在用量條旁邊。也可以在 Herdr 的指令面板搜尋「換角色和背景」。

- **角色**：梨梨（毛衣、小洋裝）、星遙（星空禮服、針織外套）。點大圖換人，點底下的小圖換衣服。星遙有自己的台詞，提醒的事一樣。
- **背景**：螢幕牆、深夜咖啡店。
- 自己加的角色和背景也在這裡；讀不到的排在最後，寫著原因。

點了馬上換，面板不會關，可以連續試；按 ✕、`Esc` 或點面板外面關掉。重開和重裝都記得。

## 設定

檔案在 `~/.config/herdr-app/lili/settings.json`，安裝時沒有才建立，之後都是你的。

| 欄位 | 意思 | 預設 |
|---|---|---|
| `contextLimit` | context 用到這個百分比就該換新 tab：金色刻度、外圈和數字變色、梨梨提醒 | 50 |
| `usageLimit` | 5 小時或每週用量到這個百分比時提醒 | 90 |
| `character` | 用哪個角色（資料夾名稱）；挑選面板會寫 | `lili` |
| `outfits` | 每個角色穿哪一套，例如 `{ "lili": "dress" }`；挑選面板會寫 | 第一套 |
| `background` | 用哪個背景（資料夾名稱）；挑選面板會寫 | `wall` |
| `words` | 介面文字用哪一份（`lili/words/<名稱>.json`） | `zh-Hant` |
| `theme` | 用哪個 Herdr 主題；**改了要重跑安裝** | `lili` |
| `colors` | 覆蓋幾個顏色，例如 `{ "warn": "#ffb020" }` | 沒有 |
| `accountCommand` | 查帳號的指令，字串陣列，第一個是程式，例如 `["node", "C:/tools/who.js"]`；印出的字顯示在用量提示裡。沒有就不顯示帳號 | 沒有 |

兩個閾值要是 1～99 的整數，不合理的欄位用預設值。除了 `theme`，存檔就生效；整個檔寫壞了（不是 JSON）會維持原樣。

## 更新

改完專案後再跑一次 `node install/install.mjs`，Herdr 會自己重新載入。專案資料夾是唯一的原始來源，不要直接改 Herdr 裡安裝的副本（`lili/` 底下你自己的東西不算）。

## 切回原本的介面、移除

- 暫時切回：`Ctrl+Shift+L` 會輪流換版面，按到 `main` 為止。
- 完整移除：`node install/uninstall.mjs`。會切回 `main`、還原 Claude Code 狀態列、刪掉安裝的檔案。
- 畫面壞到不能用：`Ctrl+Alt+Shift+Esc` 回到預設版面。快捷鍵設定也會一起擱到旁邊，檔案有保留。
- Claude Code 設定的備份在 `~/.config/herdr-ui/backup/`，移除時不會刪。
- 你的設定檔和自己加的角色、背景、文字（`~/.config/herdr-app/lili/`，`builtin/` 除外）也會留著。

## 裝到哪裡

| 位置 | 內容 |
|---|---|
| `~/.config/herdr-app/layouts/lili.json`、`themes/lili.json`、`mods/lili/` | 版面、主題、面板 |
| `~/.config/herdr-app/lili/builtin/` | 內建的角色、背景、介面文字、配色；每次重裝整個換掉 |
| `~/.config/herdr-app/lili/characters/`、`backgrounds/`、`words/` | 你自己加的，重裝和移除都不動 |
| `~/.config/herdr-app/lili/settings.json` | 你的設定 |
| `~/.config/herdr-ui/` | 狀態列小程式、設定、備份 |
| `~/.local/state/herdr-ui/terminals/` | 每個終端機一份數字和對話紀錄檔的位置，沒有對話內容，七天沒更新就清掉 |

## 圖與內容包

角色、背景、台詞、介面文字、配色都是檔案。要做自己的，看 [docs/content-packs.md](docs/content-packs.md)；內建的在 `content/`：

- `content/characters/<名稱>/`：`character.json`（名字、服裝、台詞）和每套服裝 12 張圖（四個姿勢各三張，640×960，AI 產生後去背、對齊）。
- `content/backgrounds/<名稱>/`：`background.json`（名字、圖、光點、浮塵）和一張背景圖。
- `content/words/`：介面文字；`content/colors.json`：我們自己的顏色。
- `mod/art/`：程式畫的光點和狀態記號。
- `art/`：梨梨毛衣版和螢幕牆的原圖、參考圖。洋裝版、星遙和咖啡店的原圖在 `~/.claude/herdr/tasks/20261230-161412-lili-more/art/`，沒有放進 repo。
- `art/prompts/`：所有角色與背景的提示詞、產圖方法、去光暈的程式。加新造型從這裡的 `README.md` 開始看。
- 補圖時：角色一律是成年人，臉和身體比例要一眼看得出是大人，服裝整齊，不走性感路線。

在專案裡加一個內建角色或背景：放進 `content/` 再重裝，挑選面板就會列出來。角色每套服裝附一張 320×480 的 `thumb.png`（從 `idle-1.png` 縮小），面板才不用讀原圖。

## 開發

```powershell
npm test                                       # 純邏輯、狀態列、安裝程式
herdr-app check <這個資料夾>/mod   # 面板
```

`mod/logic/` 不能引用 Herdr 或畫面元件，這樣才能直接用 Node 測。顏色在 `theme/lili.json` 和 `content/colors.json`，文字在 `content/words/`，程式裡都不能有。

## 授權

MIT，見 `LICENSE`。立繪和背景圖是用 AI 產生的（提示詞在 `art/prompts/`），同樣以 MIT 提供。
