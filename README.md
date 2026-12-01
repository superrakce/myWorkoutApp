# myWorkoutApp · FORM

myWorkoutApp 是手機優先的健身管理 App，支援繁體中文與英文。你可以排課表、跟著計時器訓練，並在同一個地方記錄飲食和身體量測。開啟網站後可直接使用本機模式，也可登入 Google 並另外啟用 Drive 同步。

[開啟正式網站](https://superrakce.github.io/myWorkoutApp/) · [測試與部署紀錄](https://github.com/superrakce/myWorkoutApp/actions)

## 已開發功能

| 功能 | 可以做什麼 |
| --- | --- |
| 動作庫 | 按部位、器材、類型或難度篩選及收藏動作，新增自訂動作，也能編輯或刪除內建動作。既有課表與訓練紀錄保留當時的動作快照。 |
| 課表與播放器 | 建立、編排、複製與收藏課表，設定組數、次數、秒數、負重和休息。新課表可選循環訓練或 Tabata。Tabata 按一次「開始 Tabata」就會倒數，自動切換運動與休息。可暫停、繼續或跳過，訓練結束後可儲存紀錄或不儲存並離開。 |
| 訓練紀錄與六軸雷達 | 記錄實際完成的組數、次數、秒數和負重，支援補登及編輯。可用日期區間與六軸雷達圖查看各部位的訓練分布。 |
| 飲食與熱量 | 依日期與餐別記錄餐點，支援搜尋示例食物、手動輸入、依重量或份量換算、直接填本次總熱量，以及選填營養素。 |
| 身體量測 | 記錄量測時間、當日年齡、身高、體重等資料，查看體重趨勢。表單會即時計算 BMI、除脂體重和估計靜息代謝。 |
| 資料管理 | 支援本機模式、Google 帳號切換、個人 Drive 同步、完整 JSON 備份與還原，以及 CSV 紀錄匯出。 |

**餐點拍照辨識**使用 Puter.js。在「設定 → AI 餐點辨識」連接自己的 Puter 帳號後，到「記錄一餐」拍照或選圖即可辨識。可逐項勾選與更改重量，熱量、蛋白質、碳水化合物和脂肪會一起換算。照片會送給 Puter 和其模型供應商，FORM 和 Drive 只保存確認後的餐點紀錄。[拍照辨識操作](document/meal-photo-setup.md)

## 安裝到手機

- **Samsung Android** 開啟 Chrome，到正式網站後從右上角選單選擇安裝網頁應用程式。
- **iPhone** 開啟 Safari，到正式網站後點「分享」→「加入主畫面」。如果有「打開為網頁 App」選項，開啟後再點「加入」。

裝好後從主畫面點開 **FORM**，第一次請保持連線完成快取。之後可離線開啟並記錄。換手機或安裝後需要搬移既有資料時，可用原本的 Google 帳號同步，或匯出與還原 JSON。[PWA 開發與安裝](document/pwa.md)

## 資料儲存與同步

### 此瀏覽器的 IndexedDB

課表、訓練、飲食、身體量測、自訂動作及設定會先寫入目前瀏覽器的 **IndexedDB**。訪客與每個 Google 帳號各有獨立工作區。切換帳號會載入該帳號的資料，訪客資料只有在你預覽並確認匯入後才會複製到登入帳號。

本機資料依網站來源與瀏覽器使用者設定檔保存。換網址、瀏覽器或裝置時，可用 JSON 備份搬移，或用同一 Google 帳號啟用 Drive 同步。清除瀏覽器網站資料會移除 IndexedDB 裡的紀錄，清除前請確認備份或同步狀態。首次連線並完成 PWA 快取後可離線開啟並記錄，回到 App 且連線、授權有效時再同步。

### 你自己的 Google Drive

在「設定」登入 Google 後，再選擇啟用 Drive 同步。已授權的 App 只使用該帳號 Drive 的專用應用程式資料區 **`appDataFolder`**。這個區域通常不出現在 Drive 的一般檔案清單。GitHub Pages 託管網站程式，個人紀錄保存在瀏覽器與本人 Drive，專案沒有集中式會員資料庫。

同步涵蓋自訂動作與內建動作的覆寫或刪除、課表與收藏、已儲存的訓練及飲食紀錄、每日確認狀態、身體資料與可攜設定。進行中的播放器狀態和本機音樂檔留在原裝置。離線修改先保存在本機佇列，重新連線後可繼續同步。同一筆資料在不同裝置上發生衝突時，App 會保留兩個版本供你選擇。

FORM 在裝置本機記住上次選擇的 Google 帳號 ID 和顯示名稱。Chrome 網頁或 PWA 關閉再開啟會回到原工作區。短期授權只存在記憶體與同一分頁的 `sessionStorage`。同一分頁重整時，有效授權經 Google 驗證後可繼續同步。若授權已不存在或失效，仍可使用本機紀錄，需要同步時再選「重新連線 Google Drive」。主動登出會清除記住的帳號與目前工作階段的授權。

### 匯出、還原與刪除

- **完整 JSON 備份**包含目前工作區的業務資料，可預覽並還原至工作區。**CSV** 適合在試算表查看訓練與飲食紀錄。
- 備份與 Drive 同步資料不含 OAuth 權杖。已確認的餐點紀錄可隨備份與同步搬移。
- **登出**切回本機訪客工作區。**清除此裝置資料**清除目前工作區的本機內容。**永久刪除 Drive 副本**是設定頁的獨立操作，需要有效授權和確認。

## 開發與驗證

使用 Node.js 22。

```sh
npm ci
npm run dev
npm test
npm run build
```

瀏覽器測試用 `npm run test:e2e`，本機預設使用 Edge，GitHub CI 使用 Chromium。需要執行 Google 的模擬案例時，請沿用 CI 的測試環境變數。正式 Google 登入使用 Repository Variable `VITE_GOOGLE_CLIENT_ID`，值為公開 OAuth Client ID。PR 會執行測試與建置，只有通過驗證的 `main` 建置會部署至 GitHub Pages。

- [需求規格](document/rfq.txt)
- [開發說明與示例素材限制](document/development.md)
- [Google 登入、個人 Drive 與同步協定](document/google-drive-setup.md)
- [重新整理與 Google 工作階段](document/google-session.md)
- [CI 與 Pages 部署](document/ci-deployment.md)
