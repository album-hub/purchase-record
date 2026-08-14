// Fansign Manager cloud synchronization.
// Supabase stores one complete JSON snapshot per authenticated user.

(() => {
  "use strict";

  const TABLE_NAME = "user_data";
  const META_PREFIX = "fansign_manager_cloud_sync_meta_v1_";
  const SYNC_DELAY_MS = 1800;
  const POLL_INTERVAL_MS = 45000;
  const listeners = new Set();

  let initialized = false;
  let activeUserId = "";
  let syncTimer = null;
  let pollTimer = null;
  let realtimeChannel = null;
  let suppressLocalTracking = false;
  let lastObservedSnapshot = "";
  let conflictPromise = null;
  let state = {
    status: "unconfigured",
    message: "Supabase 尚未設定",
    lastSyncAt: "",
    user: null,
    localDirty: false
  };

  function stateSnapshot() {
    return { ...state };
  }

  function emit() {
    const next = stateSnapshot();
    listeners.forEach(listener => {
      try { listener(next); } catch (error) { console.warn("Sync listener failed", error); }
    });
    window.dispatchEvent(new CustomEvent("fansign-sync-changed", { detail: next }));
  }

  function setState(next) {
    state = { ...state, ...next };
    emit();
  }

  function subscribe(listener) {
    listeners.add(listener);
    listener(stateSnapshot());
    return () => listeners.delete(listener);
  }

  function serialize(data) {
    return JSON.stringify(data || {});
  }

  function hashText(text) {
    let hash = 2166136261;
    for (let index = 0; index < text.length; index += 1) {
      hash ^= text.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, "0");
  }

  function dataHash(data) {
    return hashText(serialize(data));
  }

  function localData() {
    try {
      if (typeof db !== "undefined" && db) return db;
    } catch {
      // app.js may not have initialized yet.
    }
    try {
      return JSON.parse(localStorage.getItem(typeof STORAGE_KEY === "string" ? STORAGE_KEY : "fansign_manager_v3") || "{}");
    } catch {
      return {};
    }
  }

  function withoutVolatileFields(value) {
    if (Array.isArray(value)) return value.map(withoutVolatileFields);
    if (!value || typeof value !== "object") return value;
    return Object.fromEntries(Object.entries(value)
      .filter(([key]) => !["appName", "appVersion", "schema", "createdAt", "updatedAt"].includes(key))
      .map(([key, item]) => [key, withoutVolatileFields(item)]));
  }

  function hasMeaningfulLocalData(data = localData()) {
    try {
      if (typeof defaultData === "undefined") {
        return ["albumVersions", "buyers", "channelOrders", "buyerOrders", "buyerBundles", "completionGroups"]
          .some(key => Array.isArray(data?.[key]) && data[key].length > 0);
      }
      return serialize(withoutVolatileFields(data)) !== serialize(withoutVolatileFields(defaultData));
    } catch {
      return true;
    }
  }

  function metaKey(userId) {
    return `${META_PREFIX}${userId}`;
  }

  function loadMeta(userId = activeUserId) {
    if (!userId) return { userId: "", lastSyncedVersion: 0, lastSyncedHash: "", lastSyncAt: "", localDirty: false };
    try {
      return {
        userId,
        lastSyncedVersion: 0,
        lastSyncedHash: "",
        lastSyncAt: "",
        localDirty: false,
        ...JSON.parse(localStorage.getItem(metaKey(userId)) || "{}")
      };
    } catch {
      return { userId, lastSyncedVersion: 0, lastSyncedHash: "", lastSyncAt: "", localDirty: false };
    }
  }

  function saveMeta(meta, userId = activeUserId) {
    if (!userId) return;
    const next = { ...loadMeta(userId), ...meta, userId };
    localStorage.setItem(metaKey(userId), JSON.stringify(next));
    setState({ lastSyncAt: next.lastSyncAt || "", localDirty: Boolean(next.localDirty) });
  }

  function clientAndUser() {
    const client = window.FansignSupabaseClient?.getClient?.();
    const authState = window.FansignAuthManager?.getState?.();
    return { client, user: authState?.user || null };
  }

  function online() {
    return typeof navigator === "undefined" || navigator.onLine !== false;
  }

  async function fetchCloudRow() {
    const { client, user } = clientAndUser();
    if (!client || !user) return null;
    const { data, error } = await client
      .from(TABLE_NAME)
      .select("id,user_id,data,updated_at,version")
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) throw error;
    return data || null;
  }

  function conflictDialog(message) {
    if (conflictPromise) return conflictPromise;
    conflictPromise = new Promise(resolve => {
      const overlay = document.createElement("div");
      overlay.className = "sync-conflict-overlay";
      overlay.innerHTML = `
        <section class="sync-conflict-dialog" role="dialog" aria-modal="true" aria-labelledby="syncConflictTitle">
          <span class="section-kicker">DATA SAFETY</span>
          <h2 id="syncConflictTitle">偵測到兩份不同資料</h2>
          <p>${String(message || "雲端與本機都有資料，請選擇要保留的版本。")}</p>
          <div class="sync-conflict-actions">
            <button type="button" class="primary-btn" data-sync-choice="cloud">使用雲端資料</button>
            <button type="button" class="secondary-btn" data-sync-choice="local">使用本機資料並覆蓋雲端</button>
            <button type="button" class="secondary-btn" data-sync-choice="cancel">取消</button>
          </div>
        </section>
      `;
      document.body.appendChild(overlay);
      overlay.querySelectorAll("[data-sync-choice]").forEach(button => {
        button.addEventListener("click", () => {
          const choice = button.dataset.syncChoice;
          overlay.remove();
          conflictPromise = null;
          resolve(choice);
        });
      });
    });
    return conflictPromise;
  }

  function cloudRowHash(row) {
    return dataHash(row?.data || {});
  }

  async function applyCloudRow(row, options = {}) {
    if (!row?.data || typeof row.data !== "object") throw new Error("雲端資料格式不正確");
    const current = localData();
    if (options.createSafetyBackup !== false && dataHash(current) !== cloudRowHash(row) && hasMeaningfulLocalData(current)) {
      try { createBackup("套用雲端資料前自動備份", "manual"); } catch (error) { console.warn("Cloud safety backup failed", error); }
    }

    suppressLocalTracking = true;
    try {
      isRestoringBackup = true;
      db = normalizeLoadedData({ ...structuredClone(defaultData), ...structuredClone(row.data) });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
      isRestoringBackup = false;
      lastObservedSnapshot = serialize(db);
      renderAll();
    } finally {
      isRestoringBackup = false;
      suppressLocalTracking = false;
    }

    const syncedAt = row.updated_at || new Date().toISOString();
    saveMeta({
      lastSyncedVersion: Number(row.version || 0),
      lastSyncedHash: dataHash(db),
      lastSyncAt: syncedAt,
      localDirty: false
    });
    setState({ status: "synced", message: "已同步", lastSyncAt: syncedAt, localDirty: false });
  }

  async function insertCloudSnapshot(snapshot) {
    const { client, user } = clientAndUser();
    if (!client || !user) throw new Error("尚未登入");
    const payload = {
      user_id: user.id,
      data: structuredClone(snapshot),
      version: 1,
      updated_at: new Date().toISOString()
    };
    const { data, error } = await client.from(TABLE_NAME).insert(payload)
      .select("id,user_id,data,updated_at,version").single();
    if (error) throw error;
    return data;
  }

  async function updateCloudSnapshot(snapshot, expectedVersion) {
    const { client, user } = clientAndUser();
    if (!client || !user) throw new Error("尚未登入");
    const payload = {
      data: structuredClone(snapshot),
      version: Number(expectedVersion || 0) + 1,
      updated_at: new Date().toISOString()
    };
    const { data, error } = await client.from(TABLE_NAME).update(payload)
      .eq("user_id", user.id)
      .eq("version", Number(expectedVersion || 0))
      .select("id,user_id,data,updated_at,version")
      .maybeSingle();
    if (error) throw error;
    return data || null;
  }

  async function resolveConflict(remoteRow, message) {
    setState({ status: "conflict", message: "需要選擇資料版本" });
    const choice = await conflictDialog(message);
    if (choice === "cloud") {
      await applyCloudRow(remoteRow);
      return "cloud";
    }
    if (choice === "local") {
      await uploadLocalData({ confirmUser: false, force: true, knownRemote: remoteRow });
      return "local";
    }
    setState({ status: "conflict", message: "同步已取消，資料尚未被覆蓋" });
    return "cancel";
  }

  async function uploadLocalData(options = {}) {
    const { user } = clientAndUser();
    if (!user) throw new Error("請先登入帳號");
    if (!online()) {
      setState({ status: "offline", message: "離線，修改已保存在本機", localDirty: true });
      return null;
    }
    if (options.confirmUser !== false && !confirm("確定要以目前本機資料更新雲端嗎？雲端原資料會先經過版本檢查。")) return null;

    setState({ status: "syncing", message: "同步中" });
    const snapshot = structuredClone(localData());
    const meta = loadMeta(user.id);
    let remote = options.knownRemote || await fetchCloudRow();

    if (!options.force && remote && meta.localDirty && Number(remote.version || 0) > Number(meta.lastSyncedVersion || 0)) {
      return resolveConflict(remote, "雲端資料比本機上次同步版本更新，而本機也有尚未同步的修改。");
    }

    let savedRow;
    if (!remote) {
      try {
        savedRow = await insertCloudSnapshot(snapshot);
      } catch (error) {
        if (String(error.code || "") === "23505") {
          remote = await fetchCloudRow();
          return resolveConflict(remote, "另一台裝置剛建立了雲端資料，請選擇要保留的版本。");
        }
        throw error;
      }
    } else {
      savedRow = await updateCloudSnapshot(snapshot, remote.version);
      if (!savedRow) {
        const latest = await fetchCloudRow();
        return resolveConflict(latest, "同步期間雲端資料已被另一台裝置更新，請選擇要保留的版本。");
      }
    }

    lastObservedSnapshot = serialize(snapshot);
    const syncedAt = savedRow.updated_at || new Date().toISOString();
    saveMeta({
      lastSyncedVersion: Number(savedRow.version || 0),
      lastSyncedHash: dataHash(snapshot),
      lastSyncAt: syncedAt,
      localDirty: false
    }, user.id);
    setState({ status: "synced", message: "已同步", lastSyncAt: syncedAt, localDirty: false });
    return savedRow;
  }

  async function downloadCloudData(options = {}) {
    const { user } = clientAndUser();
    if (!user) throw new Error("請先登入帳號");
    if (!online()) throw new Error("目前離線，無法下載雲端資料");
    if (options.confirmUser !== false && !confirm("確定從雲端重新下載嗎？目前本機資料會先建立安全備份，再改用雲端版本。")) return null;
    setState({ status: "syncing", message: "正在下載雲端資料" });
    const row = await fetchCloudRow();
    if (!row) throw new Error("此帳號目前沒有雲端 Fansign Manager 資料");
    await applyCloudRow(row);
    return row;
  }

  async function reconcileAfterLogin(user) {
    activeUserId = user.id;
    const meta = loadMeta(user.id);
    setState({ user, status: online() ? "syncing" : "offline", message: online() ? "正在檢查雲端資料" : "離線，先使用本機資料", lastSyncAt: meta.lastSyncAt, localDirty: meta.localDirty });
    lastObservedSnapshot = serialize(localData());
    if (!online()) return;

    const remote = await fetchCloudRow();
    const local = localData();
    const localHash = dataHash(local);

    if (!remote) {
      if (hasMeaningfulLocalData(local)) {
        const approved = confirm("此帳號尚無雲端資料。是否將目前裝置上的 Fansign Manager 資料上傳至此帳號？\n\n原本 localStorage 不會被刪除。");
        if (!approved) {
          setState({ status: "pending", message: "尚未建立雲端資料", localDirty: true });
          saveMeta({ localDirty: true }, user.id);
          return;
        }
      }
      saveMeta({ localDirty: true }, user.id);
      await uploadLocalData({ confirmUser: false, force: true });
      return;
    }

    if (localHash === cloudRowHash(remote)) {
      const syncedAt = remote.updated_at || new Date().toISOString();
      saveMeta({ lastSyncedVersion: Number(remote.version || 0), lastSyncedHash: localHash, lastSyncAt: syncedAt, localDirty: false }, user.id);
      setState({ status: "synced", message: "已同步", lastSyncAt: syncedAt, localDirty: false });
      return;
    }

    if (Number(meta.lastSyncedVersion || 0) > 0) {
      if (meta.localDirty) {
        if (Number(remote.version || 0) > Number(meta.lastSyncedVersion || 0)) {
          await resolveConflict(remote, "雲端與本機在上次同步後都發生修改。");
        } else {
          await uploadLocalData({ confirmUser: false, knownRemote: remote });
        }
      } else {
        await applyCloudRow(remote);
      }
      return;
    }

    if (hasMeaningfulLocalData(local)) {
      await resolveConflict(remote, "第一次登入時，雲端與目前裝置上都存在 Fansign Manager 資料。");
    } else {
      await applyCloudRow(remote, { createSafetyBackup: false });
    }
  }

  async function syncNow(reason = "manual") {
    const { user } = clientAndUser();
    if (!user) {
      setState({ status: "signedOut", message: "尚未登入", user: null });
      return null;
    }
    if (!online()) {
      setState({ status: "offline", message: "離線，修改已保存在本機" });
      return null;
    }

    try {
      setState({ status: "syncing", message: reason === "manual" ? "立即同步中" : "同步中" });
      const remote = await fetchCloudRow();
      const meta = loadMeta(user.id);
      if (meta.localDirty) return uploadLocalData({ confirmUser: false, knownRemote: remote });
      if (!remote) {
        saveMeta({ localDirty: true }, user.id);
        return uploadLocalData({ confirmUser: false, force: true });
      }
      if (Number(remote.version || 0) > Number(meta.lastSyncedVersion || 0) || cloudRowHash(remote) !== dataHash(localData())) {
        await applyCloudRow(remote);
        return remote;
      }
      setState({ status: "synced", message: "已同步", lastSyncAt: meta.lastSyncAt, localDirty: false });
      return remote;
    } catch (error) {
      setState({ status: online() ? "error" : "offline", message: online() ? (error.message || "同步失敗") : "離線，修改已保存在本機" });
      throw error;
    }
  }

  function scheduleSync() {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      syncNow("automatic").catch(error => console.warn("Automatic sync failed", error));
    }, SYNC_DELAY_MS);
  }

  function notifyLocalSave(data) {
    const snapshot = serialize(data);
    if (snapshot === lastObservedSnapshot) return;
    lastObservedSnapshot = snapshot;
    if (suppressLocalTracking || !initialized || !activeUserId) return;
    const meta = loadMeta(activeUserId);
    saveMeta({ ...meta, localDirty: true }, activeUserId);
    setState({ status: online() ? "pending" : "offline", message: online() ? "等待同步" : "離線，修改已保存在本機", localDirty: true });
    if (online()) scheduleSync();
  }

  async function handleRemotePayload(remoteRow) {
    if (!remoteRow || remoteRow.user_id !== activeUserId) return;
    const meta = loadMeta(activeUserId);
    if (Number(remoteRow.version || 0) <= Number(meta.lastSyncedVersion || 0)) return;
    if (meta.localDirty) {
      await resolveConflict(remoteRow, "另一台裝置已更新雲端資料，而本機也有尚未同步的修改。");
    } else {
      await applyCloudRow(remoteRow);
    }
  }

  function stopRealtime() {
    const client = window.FansignSupabaseClient?.getClient?.();
    if (realtimeChannel && client?.removeChannel) client.removeChannel(realtimeChannel);
    realtimeChannel = null;
  }

  function startRealtime(user) {
    stopRealtime();
    const client = window.FansignSupabaseClient?.getClient?.();
    if (!client?.channel || !user) return;
    realtimeChannel = client
      .channel(`fansign-user-data-${user.id}`)
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: TABLE_NAME,
        filter: `user_id=eq.${user.id}`
      }, payload => {
        handleRemotePayload(payload.new).catch(error => console.warn("Realtime sync failed", error));
      })
      .subscribe();
  }

  function beginPolling() {
    clearInterval(pollTimer);
    pollTimer = setInterval(() => {
      if (document.visibilityState === "visible" && activeUserId && online()) {
        syncNow("poll").catch(error => console.warn("Polling sync failed", error));
      }
    }, POLL_INTERVAL_MS);
  }

  async function handleAuthState(authState) {
    if (authState.status === "signedIn" && authState.user) {
      if (activeUserId === authState.user.id) {
        setState({ user: authState.user });
        return;
      }
      try {
        await reconcileAfterLogin(authState.user);
        startRealtime(authState.user);
      } catch (error) {
        setState({ status: online() ? "error" : "offline", message: online() ? (error.message || "同步初始化失敗") : "離線，先使用本機資料", user: authState.user });
      }
      return;
    }

    if (["signedOut", "unconfigured", "error"].includes(authState.status)) {
      activeUserId = "";
      stopRealtime();
      clearTimeout(syncTimer);
      const status = authState.status === "unconfigured" ? "unconfigured" : "signedOut";
      setState({ status, message: authState.error || (status === "unconfigured" ? "Supabase 尚未設定" : "尚未登入"), user: null, localDirty: false });
    }
  }

  async function initialize() {
    if (initialized) return stateSnapshot();
    initialized = true;
    lastObservedSnapshot = serialize(localData());
    window.FansignAuthManager?.subscribe?.(authState => {
      handleAuthState(authState).catch(error => console.warn("Auth sync initialization failed", error));
    });
    await window.FansignAuthManager?.initialize?.();
    beginPolling();

    window.addEventListener("online", () => {
      setState({ status: activeUserId ? "pending" : state.status, message: activeUserId ? "網路已恢復，準備同步" : state.message });
      if (activeUserId) syncNow("online").catch(error => console.warn("Online sync failed", error));
    });
    window.addEventListener("offline", () => {
      if (activeUserId) setState({ status: "offline", message: "離線，修改已保存在本機" });
    });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && activeUserId && online()) {
        syncNow("visibility").catch(error => console.warn("Visibility sync failed", error));
      }
    });
    return stateSnapshot();
  }

  window.FansignSyncManager = Object.freeze({
    initialize,
    subscribe,
    getState: stateSnapshot,
    notifyLocalSave,
    syncNow,
    uploadLocalData,
    downloadCloudData,
    hasMeaningfulLocalData,
    dataHash
  });

  const start = () => {
    initialize().catch(error => {
      console.warn("Cloud sync initialization failed", error);
      setState({ status: online() ? "error" : "offline", message: online() ? (error.message || "同步初始化失敗") : "離線，先使用本機資料" });
    });
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
