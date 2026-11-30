# 餐點拍照辨識

在飲食頁開啟「記錄一餐」，點「拍照辨識」。選擇 Puter.js 或 OpenRouter，使用自己的供應商帳號授權。授權後可拍照或選圖，預覽並點「辨識照片」。FORM 顯示食物、估計份量和總熱量，套用後可修正名稱與數字，再存入飲食紀錄。

## 前端授權與資料

- GitHub Pages 提供前端，瀏覽器直接呼叫使用者所選的供應商。部署無需設定共用金鑰或服務端。
- Puter.js 由官方 SDK 處理登入視窗及其瀏覽器工作階段。只在使用者選用 Puter 時載入 SDK，推論使用 Gemini 3.1 Flash-Lite。可在 FORM 點「中斷連線」結束 SDK 這個工作階段。
- OpenRouter 在原視窗開啟 OAuth PKCE 頁面，回到 Pages 的索引頁後驗證回跳、在瀏覽器交換金鑰並清除 URL 及暫存驗證資料。金鑰只留在目前頁面的記憶體，清除或換工作區後需重新連線。可以在 [OpenRouter 金鑰設定](https://openrouter.ai/keys) 撤銷已發行的金鑰。若手機於不同瀏覽器工作階段打開回跳頁，請回到原本的 FORM 視窗重試。
- OpenRouter 試用 Gemma 4 31B 免費模型。模型可用性與額度依供應商及使用者帳號而定。
- 影像在瀏覽器縮小並重新編碼，送出的影像不含原始 EXIF。照片由選定的 AI 服務及模型供應商處理。FORM 把照片與未確認的估算留在表單記憶體；主動儲存後只同步餐點紀錄。手動輸入仍可離線使用。

## 驗證

`tests/e2e/meal-photo.spec.js` 使用合成圖片與模擬授權回應，驗證兩家模型的圖片輸入、OpenRouter 的 PKCE 與未驗證回跳、套用估算後修改並存檔。GitHub Actions 在正式 Pages 子路徑的建置中以 Chromium 與 WebKit 執行此流程。裝置相機、真實帳號授權、供應商推論以及安裝版 Samsung／iPhone 的回跳仍需實機測試。

[Puter 登入文件](https://docs.puter.com/Auth/signIn/) · [OpenRouter PKCE 文件](https://openrouter.ai/docs/guides/overview/auth/oauth)
