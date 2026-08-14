// Fansign Manager account and cloud sync settings UI.

(() => {
  "use strict";

  const statusLabels = {
    unconfigured: "尚未設定",
    initializing: "準備中",
    signedOut: "尚未登入",
    authenticating: "登入中",
    pending: "等待同步",
    syncing: "同步中",
    synced: "已同步",
    offline: "離線",
    error: "同步失敗",
    conflict: "需要處理衝突"
  };

  let authState = { status: "initializing", user: null, error: "" };
  let syncState = { status: "unconfigured", lastSyncAt: "", message: "" };

  function element(id) {
    return document.getElementById(id);
  }

  function configured() {
    return Boolean(window.FansignSupabaseConfig?.validate?.(window.FansignSupabaseConfig.get())?.valid);
  }

  function formatTime(value) {
    if (!value) return "尚未同步";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "尚未同步";
    return date.toLocaleString("zh-TW", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function showMessage(message, type = "") {
    const box = element("cloudAccountMessage");
    if (!box) return;
    box.textContent = message || "";
    box.dataset.type = type;
  }

  function currentStatus() {
    if (!configured()) return "unconfigured";
    if (authState.status === "unconfigured") return "unconfigured";
    if (authState.status === "authenticating") return "authenticating";
    if (!authState.user) return authState.status === "error" ? "error" : "signedOut";
    return syncState.status || "pending";
  }

  function render() {
    const isConfigured = configured();
    const signedIn = Boolean(authState.user);
    const status = currentStatus();
    const chip = element("cloudSyncStatus");
    const configPanel = element("supabaseConfigurationPanel");
    const signedOutPanel = element("cloudSignedOutPanel");
    const signedInPanel = element("cloudSignedInPanel");
    const email = element("cloudAccountEmail");
    const lastSync = element("cloudLastSync");

    if (chip) {
      chip.textContent = statusLabels[status] || syncState.message || status;
      chip.dataset.status = status;
    }
    if (configPanel) configPanel.hidden = false;
    if (signedOutPanel) signedOutPanel.hidden = !isConfigured || signedIn;
    if (signedInPanel) signedInPanel.hidden = !signedIn;
    if (email) email.textContent = authState.user?.email || "尚未登入";
    if (lastSync) lastSync.textContent = formatTime(syncState.lastSyncAt);

    if (status === "unconfigured") showMessage("請先輸入 Supabase Project URL 與公開 anon／publishable key。", "");
    else if (authState.error) showMessage(authState.error, "error");
    else if (syncState.status === "error") showMessage(syncState.message || "同步失敗", "error");
    else if (syncState.status === "offline" && signedIn) showMessage("目前離線，修改會先保存在本機，恢復網路後自動同步。", "warning");
    else if (syncState.message && signedIn) showMessage(syncState.message, syncState.status === "synced" ? "success" : "");
    else showMessage("");
  }

  function authValues() {
    const email = element("cloudAuthEmailInput")?.value.trim() || "";
    const password = element("cloudAuthPasswordInput")?.value || "";
    if (!email || !password) throw new Error("請輸入 Email 與 Password");
    if (password.length < 6) throw new Error("Password 至少需要 6 個字元");
    return { email, password };
  }

  function setBusy(busy) {
    document.querySelectorAll(".account-sync-card button").forEach(button => {
      button.disabled = Boolean(busy);
    });
  }

  async function run(action, successMessage = "") {
    setBusy(true);
    showMessage("處理中……");
    try {
      const result = await action();
      if (successMessage) showMessage(successMessage, "success");
      return result;
    } catch (error) {
      showMessage(error?.message || "操作失敗", "error");
      throw error;
    } finally {
      setBusy(false);
      render();
    }
  }

  window.saveSupabaseConfiguration = function saveSupabaseConfiguration() {
    const url = element("supabaseUrlInput")?.value || "";
    const anonKey = element("supabaseAnonKeyInput")?.value || "";
    try {
      window.FansignSupabaseConfig.save({ url, anonKey });
      alert("Supabase 連線設定已儲存，頁面將重新載入。");
      location.reload();
    } catch (error) {
      showMessage(error.message || "連線設定不正確", "error");
    }
  };

  window.clearSupabaseConfiguration = function clearSupabaseConfiguration() {
    if (!confirm("確定清除這台裝置的自訂連線設定，並恢復網站內建的 Supabase 公開設定嗎？本機 Fansign Manager 資料不會被刪除。")) return;
    window.FansignSupabaseConfig.clear();
    location.reload();
  };

  window.registerFansignAccount = async function registerFansignAccount() {
    try {
      const { email, password } = authValues();
      const data = await run(() => window.FansignAuthManager.signUp(email, password));
      element("cloudAuthPasswordInput").value = "";
      if (!data?.session) alert("註冊完成。請先到 Email 信箱完成驗證，再回來登入。");
    } catch {
      // Error is already shown in the settings panel.
    }
  };

  window.loginFansignAccount = async function loginFansignAccount() {
    try {
      const { email, password } = authValues();
      await run(() => window.FansignAuthManager.signIn(email, password), "登入成功，正在核對雲端資料……");
      element("cloudAuthPasswordInput").value = "";
    } catch {
      // Error is already shown in the settings panel.
    }
  };

  window.logoutFansignAccount = async function logoutFansignAccount() {
    if (!confirm("確定登出嗎？本機快取與 JSON 備份不會被刪除。")) return;
    try {
      await run(() => window.FansignAuthManager.signOut(), "已登出，本機資料仍保留。 ");
    } catch {
      // Error is already shown in the settings panel.
    }
  };

  window.syncFansignNow = async function syncFansignNow() {
    try {
      await run(() => window.FansignSyncManager.syncNow("manual"), "同步完成");
    } catch {
      // Error is already shown in the settings panel.
    }
  };

  window.downloadFansignCloudData = async function downloadFansignCloudData() {
    if (!confirm("從雲端重新下載會以雲端資料取代目前本機畫面。系統會先建立本機安全備份，確定繼續嗎？")) return;
    try {
      await run(() => window.FansignSyncManager.downloadCloudData({ confirmUser: false }), "已套用雲端資料，並保留本機安全備份。 ");
    } catch {
      // Error is already shown in the settings panel.
    }
  };

  window.uploadFansignLocalData = async function uploadFansignLocalData() {
    if (!confirm("確定使用目前本機資料覆蓋此帳號的雲端資料嗎？")) return;
    try {
      await run(() => window.FansignSyncManager.uploadLocalData({ confirmUser: false, force: true }), "本機資料已上傳");
    } catch {
      // Error is already shown in the settings panel.
    }
  };

  function initialize() {
    const config = window.FansignSupabaseConfig?.get?.() || {};
    const urlInput = element("supabaseUrlInput");
    const keyInput = element("supabaseAnonKeyInput");
    if (urlInput) urlInput.value = config.url || "";
    if (keyInput) keyInput.value = config.anonKey || "";

    window.FansignAuthManager?.subscribe?.(next => {
      authState = next;
      render();
    });
    window.FansignSyncManager?.subscribe?.(next => {
      syncState = next;
      render();
    });
    render();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, { once: true });
  } else {
    initialize();
  }
})();
