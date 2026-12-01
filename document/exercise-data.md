# 動作資料來源

- [Gym Exercise Guide](https://github.com/gengyueworks/gym-exercise-guide/tree/ed41bb3a262fee9dd8d7d0aa3437696dcef601ed) 提供英文步驟、中文名稱和動作要點。使用該版本的 `data/exercises.zh.json`。其基礎動作來自 [Free Exercise DB](https://github.com/yuhonas/free-exercise-db)。[The Unlicense 與來源說明](../public/licenses/gym-exercise-guide.txt)
- [Exercises Dataset](https://github.com/hasaneyldrm/exercises-dataset/tree/7455efae41b330c265e7cd4b78dfa848e7ce5ebd) 提供動作、器材、肌群及英中步驟。使用該版本的 `data/exercises.json`。[MIT 授權與媒體例外](../public/licenses/exercise-dataset.txt)

同名且器材相容時優先保留 FORM 既有動作，其次採用 Gym Exercise Guide。共匯入 2,077 筆新動作。原資料若只有英文名稱，沿用英文名稱。中文以 OpenCC 轉為台灣繁體用字。未提供難度的動作標為「未標示難度」。詳情沿用 FORM 示意圖。Gym visual 的縮圖與動畫有單獨授權。

資料在建置時打包，動作搜尋和查看說明可離線使用。產生資料可在安裝 `opencc-python-reimplemented==0.1.7` 後執行 `python3 scripts/import-exercise-catalog.py <Exercises Dataset JSON> <Gym Exercise Guide JSON>`。輸入檔取自上述提交，輸出至 `src/data/`。
