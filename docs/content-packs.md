# 做自己的角色、背景、文字和配色

不用改程式。以下的 `lili/` 是指 Herdr 設定資料夾底下的 `lili` 資料夾（通常是 `~/.config/herdr-app/lili/`），安裝過一次才會有：

| 位置 | 是誰的 |
|---|---|
| `lili/builtin/` | 內建內容。每次重裝或更新整個換掉，**不要直接改** |
| `lili/characters/`、`lili/backgrounds/`、`lili/words/` | 你的。重裝和移除都不會動 |
| `lili/settings.json` | 你的設定 |

## 1. 最快的開始

改內建的梨梨：把她複製一份到你自己的資料夾，資料夾名稱維持 `lili`。

```powershell
Copy-Item -Recurse "$HOME\.config\herdr-app\lili\builtin\characters\lili" "$HOME\.config\herdr-app\lili\characters\lili"
```

改 `character.json`（例如換一句台詞），存檔，幾秒內就生效，不用重裝。

想多一個角色而不是取代梨梨，就把複製出來的資料夾改成別的名稱（例如 `characters\my-lili`），再改 `character.json` 的 `name`。

打開挑選面板（看板娘右上角的衣架按鈕，或指令面板的「換角色和背景」）就看得到你的包，旁邊標「自己的」，點了馬上換。讀不到的包排在最後、變暗、不能點，底下寫原因。

改完在專案資料夾跑檢查指令，它會說哪裡不合格：

```powershell
node install/check.mjs "$HOME\.config\herdr-app\lili\characters\lili"
```

可以一次給好幾個資料夾。全部合格時結束代碼是 0，否則是 1。

## 2. 資料夾名稱就是身分

- 程式用**資料夾名稱**認一個包。改 `character.json` 裡的 `name` 只是改顯示的名字。
- 你的包跟內建的同名，就取代內建的那一包。你那份壞了（檢查不合格），畫面退回內建的；修好就自動回到你的。
- 取別的名稱，挑選面板就多一格。名稱可以用中文。
- 選了哪個角色、每個角色穿哪套、哪個背景，都用資料夾名稱（服裝用 `id`）記在 `lili/settings.json` 的 `character`、`outfits`、`background`。改了資料夾名稱要重新選一次。
- 正在用的包壞了，畫面先用內建的梨梨或螢幕牆，你的選擇不會被改寫；修好就自動回來。

## 3. 角色：`character.json`

```
characters/<名稱>/
  character.json
  <服裝代號>/need-1.png … idle-3.png
  <服裝代號>/thumb.png        （選填）
```

| 欄位 | 必填 | 意義和規則 |
|---|---|---|
| `name` | 是 | 她的名字，不能空 |
| `short` | 否 | 視窗太矮、你關掉對話框後那顆小按鈕上的字。只取第一個字；沒寫就用 `name` 的第一個字 |
| `about` | 否 | 一行說明，顯示在挑選面板上 |
| `outfits` | 是 | 服裝清單，至少一套；第一套是預設。每套要有 `id`（就是圖所在的子資料夾名稱）和 `name` |
| `lines` | 是 | 六種情境的台詞，每種至少一句，不能有空字串 |
| `motion` | 否 | 換圖的節奏，見下一節 |

### 台詞

| `lines` 裡的名字 | 什麼時候講 | 可以用的代換 |
|---|---|---|
| `need` | 有 agent 在等你 | `{name}` `{t}` |
| `done` | 有 agent 做完，你還沒看 | `{name}` |
| `context` | 某個 agent 的 context 超過閾值 | `{name}` `{n}` |
| `usage` | 5 小時或每週用量超過閾值 | `{win}` `{n}` `{t}` |
| `work` | 有 agent 在跑 | `{n}` |
| `idle` | 沒有人在跑 | 沒有 |

| 代換 | 會換成 |
|---|---|
| `{name}` | 那個 tab 的名稱（同一個 tab 有好幾個 agent 時，前面加上 space 名稱） |
| `{t}` | 時間，**已經含單位**，例如「5 分鐘」「3 小時」。`need` 是等了多久，`usage` 是多久後重置 |
| `{n}` | 數字。`context`、`usage` 是百分比（自己寫 `%`），`work` 是有幾個 agent 在跑 |
| `{win}` | 「5 小時」或「每週」 |

用了該情境沒有的代換，整包算不合格。

- 每種情境建議寫三句以上，會輪流講。
- 對話框只有三行，一行約 15 個中文字。`{name}` 代換後最多佔約 12 個中文字，太長會截掉並加「…」。

### 完整範例

這份配內建梨梨的圖就能用：

```json
{
  "name": "阿梨",
  "short": "梨",
  "about": "改過口氣的版本",
  "outfits": [
    { "id": "knit", "name": "毛衣" },
    { "id": "dress", "name": "小洋裝" }
  ],
  "lines": {
    "need": ["{name} 在等你，已經 {t}了。", "去看一下 {name} 好嗎？等 {t}了。", "{name} 還在等喔（{t}）。"],
    "done": ["{name} 做完了。", "{name} 好了，去看看。", "{name} 收工了。"],
    "context": ["{name} 的 context 到 {n}% 了。", "{name} {n}% 了，找個段落換新的吧。", "{name} 快塞滿了（{n}%）。"],
    "usage": ["{win}用量 {n}% 了，{t}後重置。", "{win}額度剩不多（{n}%），還要 {t}。", "省著用，{win}已經 {n}%，{t}後才補。"],
    "work": ["{n} 個在跑。", "{n} 個都在忙。", "有 {n} 個在做事，我看著。"],
    "idle": ["都做完了。", "現在沒人在跑。", "休息一下吧。"]
  },
  "motion": {
    "idle": [[1, 4000], [2, 300], [3, 2000]]
  }
}
```

## 4. 角色的圖

每套服裝 12 張：四個姿勢，每個姿勢剛好三張。

| 檔名 | 姿勢 |
|---|---|
| `need-1.png`、`need-2.png`、`need-3.png` | 有事找你（在等你、context 或用量超過閾值） |
| `done-1.png` … `done-3.png` | 做完了 |
| `work-1.png` … `work-3.png` | 工作中 |
| `idle-1.png` … `idle-3.png` | 閒置 |

- 寬高比 2:3（內建的是 640×960），要是真的 PNG、去背。
- 同一個姿勢的三張要對齊，只差表情或手，程式是疊在一起切換。
- `thumb.png` 選填，建議 320×480 的小圖，給挑選面板用；沒有就用 `idle-1.png` 原圖，比較占記憶體。

`motion` 決定每個姿勢照什麼順序換這三張圖：`[[第幾張, 停幾毫秒], …]`，播完從頭再來。第幾張只能是 1、2、3，毫秒要大於 0。只寫想改的姿勢，其他用預設：

| 姿勢 | 預設 |
|---|---|
| `need` | `[[1, 3600], [2, 200], [1, 900]]` |
| `work` | `[[1, 2600], [3, 200], [1, 1200]]` |
| `done` | `[[1, 3000], [3, 500]]` |
| `idle` | `[[3, 4200], [1, 600], [2, 1200]]` |

## 5. 背景：`background.json`

```
backgrounds/<名稱>/
  background.json
  <圖檔>
```

在挑選面板選了它，整個視窗的背景圖、側欄的光點和浮塵一起換。

| 欄位 | 必填 | 意義和規則 |
|---|---|---|
| `name` | 是 | 背景的名字，不能空 |
| `about` | 否 | 一行說明，顯示在挑選面板上 |
| `image` | 是 | 圖的檔名（png、jpg、webp），放在包的資料夾裡，會鋪滿整個視窗。清單和終端機後面要夠暗，亮的東西集中在左下角 |
| `lights` | 否 | 側欄下半部慢慢明暗的光點清單。沒寫就沒有光點 |
| `dust` | 否 | 浮塵的顏色名稱清單（第 7 節的名稱）。沒寫就沒有浮塵 |

`lights` 的每一個光點，五個欄位都要有：

| 欄位 | 意義 |
|---|---|
| `color` | 只能是 `violet`、`pink`、`gold` |
| `left` | 光點圖左緣離側欄左邊多遠，可以是負的 |
| `up` | 光點圖下緣在對話框上緣（大約是立繪下段的位置）往上多高 |
| `size` | 光點圖的邊長，要大於 0 |
| `period` | 一次明暗多少毫秒，要大於 0 |

光點是三張固定顏色的圖，改配色不會跟著變。

```json
{
  "name": "我的房間",
  "about": "一盞檯燈",
  "image": "room.png",
  "lights": [
    { "color": "gold", "left": 80, "up": 120, "size": 180, "period": 3000 }
  ],
  "dust": ["gold", "pink"]
}
```

## 6. 換介面文字（換語言）

1. 把 `lili/builtin/words/zh-Hant.json` 複製成 `lili/words/<名稱>.json`。
2. 改右邊的字。`{n}`、`{t}`、`{name}` 這類代換照抄。
3. 在 `lili/settings.json` 寫 `"words": "<名稱>"`（不含 `.json`），存檔就生效。

你的檔裡沒寫的字，用內建繁體中文的。角色的台詞不在這裡，在 `character.json`。

這些換不掉：版面名稱「梨梨」、指令面板裡的「換角色和背景」、安裝和檢查指令印出的訊息、Herdr 自己的通知內容。

## 7. 換顏色

### 我們自己畫的部分

在 `lili/settings.json` 寫 `colors`，只寫要改的，存檔就生效：

```json
{ "colors": { "warn": "#ffb020", "frameLine": "gold 40" } }
```

值可以是 `#rrggbb`、`#rrggbbaa`，或主題的顏色名稱，後面可以加兩位十六進位的濃度（`"gold 2e"`）。主題的顏色名稱有 `gold`、`violet`、`pink`、`red`、`text`、`soft`、`dim`、`flat`、`hover`、`selected`、`border`。寫錯的值會略過。

`colors` 能改的就是下面這些（`lili/builtin/colors.json` 裡的名稱）：

| 名稱 | 用在哪 |
|---|---|
| `fresh` | 做完還沒看的那一列、小卡和通知的標題 |
| `ring` | 清單圖示外圈的 context 進度（沒超過閾值時） |
| `warn` | 超過 context 閾值的外圈和百分比數字 |
| `mark` | 用量條上表示時間進度的指針 |
| `tick` | context 條上的閾值刻度 |
| `track` | 外圈還沒填滿的部分 |
| `frame` | 對話框、提示、小卡、通知的底 |
| `frameEdge` | 這些框的金邊、外光、菱形 |
| `frameLine` | 框內側那圈淡線 |
| `rule` | 小卡裡的分隔線 |
| `quote`、`quoteEdge` | 小卡裡兩段對話的底和邊 |
| `panel` | 側欄下方用量區的底 |
| `line` | 側欄和終端機上方的分隔線 |
| `meterFrom`、`meterTo` | 量條漸層的兩端 |
| `slot` | 量條沒填滿的槽 |
| `sheen` | 量條上緣的亮線 |
| `tip` | 量條最前端的亮點 |

清單上「在等你」「做完」的記號（`need.svg`、`done.svg`）和背景光點是圖，不會跟著變。

### 主色（主題）

金、紫、粉、紅、文字這些主色和終端機顏色在 Herdr 的主題檔：

1. 把 `~/.config/herdr-app/themes/lili.json` 複製成同一個資料夾裡的另一個名稱，改顏色。
2. 在 `lili/settings.json` 寫 `"theme": "<名稱>"`。
3. **在專案資料夾再跑一次 `node install/install.mjs`。** 主題寫在版面檔裡，只改設定不會生效。

不要直接改 `themes/lili.json` 和 `layouts/lili.json`，重裝會蓋掉。

## 8. 限制

- **用同一個檔名換圖，畫面不會更新。** 換一個檔名（背景要一起改 `image`；角色的圖名是固定的，要換服裝資料夾名稱和 `id`），或重開 Herdr。原本缺、後來才補上的圖會正常出現。
- 重裝和移除不會動你的東西，但沒有人幫你備份，請自己留一份。
