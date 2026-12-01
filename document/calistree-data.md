# Calistree 公開資料

「訓練計畫」和「動作」頁連到站內的 Calistree 資料庫。計畫、單次課表和動作可互相跳轉。公開資料在建置時打包，PWA 快取完成後可以離線搜尋與查看。

- 計畫保留週數、每週訓練次數、原文備註與單次課表。
- 單次課表保留公開的預估分鐘、動作順序與原文備註。個別動作的組數、目標值、休息與自動進階規則請查原始資料。
- 動作保留公開的英文說明、技巧、肌群及器材。計畫名稱提供繁中翻譯。動作名稱採用可對應的站內繁中名稱，其餘保留英文原名。
- 每個項目都連到原站。影片、圖片及技能樹可在 Calistree 查看。

來源為 [訓練計畫](https://calistree.app/plans)、[單次課表](https://calistree.app/routines) 和 [動作](https://calistree.app/exercises)。更新時執行 `python3 scripts/import-calistree.py /tmp/calistree-public-pages`，可指定空的快取目錄重新擷取。來源失效、超時或索引結構變更時，先確認結果及測試再提交。
