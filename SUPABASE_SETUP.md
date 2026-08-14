# Fansign Manager — Supabase 設定

Fansign Manager 6.1 會把完整的主資料 `db` 以單一 JSONB 快照同步到 Supabase，同時保留原有 localStorage 與 JSON 備份。Theme 自訂圖片與 Music 播放狀態維持裝置本機資料，不會被雲端覆蓋。

## 1. 建立 Supabase 專案

1. 在 Supabase 建立新 Project。
2. 打開 **SQL Editor**。
3. 執行 [`supabase/user_data.sql`](supabase/user_data.sql) 的完整內容。
4. 確認 `public.user_data` 已開啟 Row Level Security。

RLS 會限制每位登入者只能讀取、建立、更新與刪除 `user_id = auth.uid()` 的那一列資料。

## 2. 設定 Email 登入

1. 到 **Authentication → Providers → Email**，開啟 Email Provider。
2. 建議保留 Email confirmation；使用者註冊後需要先驗證 Email。
3. 到 **Authentication → URL Configuration** 設定：
   - Site URL：`https://album-hub.github.io/purchase-record/`
   - Redirect URLs：加入相同 GitHub Pages 網址。
   - 本機測試可另外加入 `http://127.0.0.1:5500/**`、`http://127.0.0.1:4173/**` 或實際使用的 Live Server 網址。

## 3. 取得公開連線資訊

到 **Project Settings → API** 複製：

- Project URL
- anon key 或 publishable key

正式網站已在 `js/supabase-config.js` 內設定公開 Project URL 與 publishable key；一般使用者不需要在每台裝置重複輸入。若日後更換 Supabase Project，也可在 Fansign Manager 的 **設定 → 帳號與同步** 輸入新的公開設定覆蓋內建值。

只可使用公開 anon／publishable key。禁止使用 `service_role`、`sb_secret_...` 或任何 secret key。密碼只交給 Supabase Auth，不會寫進 localStorage。

## 4. 即時同步（建議）

到 **Database → Replication**，把 `public.user_data` 加入 `supabase_realtime` publication。若不啟用 Realtime，Fansign Manager 仍會在開啟頁面、恢復網路、回到前景與定期輪詢時同步。

## 5. 第一次登入與舊資料遷移

- 雲端沒有資料、本機有資料：系統詢問是否把本機 Fansign Manager 資料上傳到此帳號。
- 雲端有資料、本機沒有有效資料：下載雲端資料並更新本機快取。
- 雲端與本機都有資料：顯示「使用雲端資料／使用本機資料並覆蓋雲端／取消」。不會靜默覆蓋。
- 套用雲端資料前，系統會先建立本機 JSON 安全備份；原 localStorage 不會被刪除。

## 6. 同步與離線行為

- 所有既有 `saveData()` 操作先立即寫入 localStorage。
- 登入後，本機變更會在約 1.8 秒 debounce 後合併上傳，不會每輸入一個字就呼叫 Supabase。
- 離線時所有功能照常使用，變更標記為待同步；恢復網路後自動重試。
- 雲端資料採 `version` 與 `updated_at` 控制，第一階段使用 last-write-wins。
- 若雲端版本較新而本機也有未同步變更，系統會要求選擇版本，不會靜默遺失資料。

## 7. 三層資料保護

1. Supabase：同帳號跨裝置的主要雲端資料。
2. localStorage：目前裝置的即時快取與離線備援。
3. JSON：使用者手動下載的災難復原與版本快照。

原本的 JSON 匯出、下載與還原功能全部保留。

## 8. 已知限制

- 本版以每位使用者一份完整 JSON 快照同步，不會逐筆合併兩台裝置同時改動的不同訂單；偵測到雙方都有變更時會要求選擇。
- 自訂 Theme 圖片存在 IndexedDB、Music 播放狀態存在獨立 localStorage，皆維持每台裝置個別設定。
- Supabase JavaScript SDK 目前由 CDN 載入；完全離線重新安裝/首次開啟時若尚未快取 SDK，帳號功能不可用，但本機 Fansign Manager 功能仍可使用。

## 9. 未來包裝 iOS／Android App

- 可沿用相同資料表、RLS、公開 key 與同步模組。
- Capacitor 版可把 Supabase Auth session 改由原生安全儲存 adapter 保存。
- 若啟用 Email magic link、密碼重設或 OAuth，需要設定 iOS／Android deep link 與 Supabase Redirect URL。
- 仍不可把 service role key 放入 App。
