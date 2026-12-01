# 食物資料來源

資料來自 [Sanotsu 的第 6 版《中國食物成分表標準版》轉錄資料](https://github.com/Sanotsu/china-food-composition-data/tree/d15675c27582748307023b7ee7aca2a63fc52756)，採用提交 `d15675c27582748307023b7ee7aca2a63fc52756` 的 `json_data_v3_20260825_qwen38max_kimi_k3_fixed_en/food_composition_full.csv`。此版本經上游人工校訂並加入可取得的英文名稱。

- 匯入具數字 kcal 的 1,661 筆。另有 16 筆缺少可換算的熱量，仍可透過自訂食物記錄。
- 食物名稱與分類使用台灣繁體用字。英文介面顯示上游英文名稱，沒有英文名稱的品項會顯示繁中。
- kcal、蛋白質、碳水化合物（CHO）和脂肪皆以 100 g 可食部計算。可食部比例保留在資料快照，輸入的重量已是可食部，因此換算時無需再乘該比例。
- 痕量 `Tr`、破折號、空欄維持未提供數值，介面顯示破折號。熱量值的上游星號註記見來源表。
- 紀錄保留食物編碼、資料來源、當時的數值快照及換算結果。資料庫更新不會回算既有紀錄。轉錄值仍可能因品種、烹調及識別差異與實際標籤有差別。

重建資料時安裝 `opencc-python-reimplemented==0.1.7`，執行 `python3 scripts/import-food-catalog.py <food_composition_full.csv>`。輸出 `src/data/china-food-composition.json`，建置時一併打包。
