# 拾光 StudyFlow

大學生讀書與行事曆系統。以原有手機優先行程／待辦網站為底，整合課程任務、任務拆解、專注時間紀錄、學習回顧與可調整首頁。

## 功能

- 今日總覽：今日任務、行程、投入時間與正向回顧
- 行事曆：週／月檢視；任務、行程與重複項目
- 任務：快速新增、課程分類、預估時間、子步驟、每週／每月重複、編輯與回收桶還原
- 專注：15／25／45 分鐘計時、關聯任務、手動補記、編輯與刪除紀錄
- 分析：每日投入趨勢、類別分布、完成任務數
- 首頁設定：調整模組順序、顯示或隱藏模組
- Google 登入與 Firestore 同步（Firebase 設定完成後啟用）
- 舊版資料匯入：可掃描同一網站來源的瀏覽器本機資料，或在設定頁登入舊 Google 帳戶讀取舊 Firestore；確認後複製，不刪除舊資料
- JSON 資料匯出與本機資料清除

## 本機預覽

在專案目錄啟動靜態伺服器：

```sh
python3 -m http.server 8000
```

再開啟 `http://localhost:8000`。未設定 Firebase 時，核心功能以本機資料模式運作。

## Firebase 與部署

- Firebase 專案：`university-study-planner`（Spark 免費方案，Firestore 位於 `asia-east1` 台灣區域）。
- Web App 與 Google Authentication 已設定；Pages 網域 `jack2006950215-bit.github.io` 已加入授權網域。
- `firestore.rules` 限制使用者只能讀寫自己 `/users/{uid}/planner/state` 文件，其他路徑拒絕存取。
- `firebase-config.js` 是瀏覽器端 Firebase Web 設定；Firebase Web API key 不是服務帳戶金鑰或伺服器祕密。不要提交服務帳戶金鑰。
- GitHub Pages 由 `.github/workflows/pages.yml` 部署；首次啟用時需在 Repository Settings → Pages 將 Source 設為 GitHub Actions。
- 預計網站網址：<https://jack2006950215-bit.github.io/project-B/>。

目前沒有背景推播提醒；Google Calendar 雙向同步也不在這個版本。

同步資料目前以每位使用者一份 planner state 保存，應用端在 780 KB 時停止上傳，以低於 Firestore 單文件上限。未啟用 AI 小幫手，需另行設定 Firebase AI Logic 與 App Check。

## 舊版保存與資料

舊版原始專案保留在原本的 `WEBAPP` 儲存庫與資料夾。新版不會修改它。新版的「設定與資料」頁面可以複製同一瀏覽器來源下的舊版本機資料；舊版 Firestore 匯入需使用舊版相同 Google 帳戶並由使用者明確啟動；程式只讀舊資料，再複製至新版帳戶。

## 產品文件

- `docs/PRD_大學生讀書與行事曆系統.pdf`
- `docs/PRD_大學生讀書與行事曆系統.docx`
- `docs/UI_今日總覽.png`
