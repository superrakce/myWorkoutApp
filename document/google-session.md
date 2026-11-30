# Google 帳號工作區與工作階段

Chrome 網頁與 FORM PWA 關閉再開啟時，會從裝置的 `localStorage` 讀取上次選擇的 Google 帳號 ID 與顯示名稱。缺少該筆選擇時，可從 IndexedDB 的裝置設定恢復這兩個欄位，再開啟對應的工作區。舊版仍可讀取的選擇會在新版啟動時補存。新裝置或清除全部網站資料後，需重新選擇帳號。

- 同一分頁的 `sessionStorage` 和記憶體保存目前帳號資料與短期 OAuth 授權。電子郵件和權杖排除在長期帳號選擇、業務資料、備份與 Drive 紀錄之外。
- 同一分頁重整時，會先向 Google userinfo 確認有效權杖屬於目前帳號，才開始 Drive 同步。網路中斷時保留本機工作區與有效工作階段，連線恢復時重試。
- 關閉後從新工作階段開啟，或 Google 授權過期、被撤銷時，既有本機紀錄仍可用。需要同步時點「重新連線 Google Drive」。Google 會根據現有登入與授權狀態決定是否再次顯示登入或同意畫面。FORM 仍會驗證回傳的帳號。
- 主動登出會在兩種本機儲存清除記住的帳號，並清除目前工作階段的選擇與授權，切回訪客工作區。其他已開啟頁面在重新載入後也會讀取登出狀態。共用裝置使用完畢請主動登出。

[Google OAuth token 流程](https://developers.google.com/identity/oauth2/web/guides/use-token-model) · [Google OAuth API 參考](https://developers.google.com/identity/oauth2/web/reference/js-reference)
