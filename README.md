# purchase-record

## Fansign Manager V6.1

- 新增 Supabase Email／Password 註冊、登入、登出與持久 Session。
- 新增跨裝置完整資料同步，Supabase 為雲端主資料，localStorage 保留為離線快取。
- 新增第一次登入舊資料遷移、雲端／本機衝突選擇、版本檢查與 debounce 自動同步。
- 原有 JSON 匯出、下載與還原保留，形成雲端、本機、JSON 三層資料保護。
- Theme 自訂圖片與 Music 播放狀態維持裝置本機設定，不受訂單同步影響。

Supabase 建表、RLS 與後台設定請參考 [SUPABASE_SETUP.md](SUPABASE_SETUP.md)。
