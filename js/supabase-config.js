// Fansign Manager public Supabase configuration.
// The URL and anon/publishable key are safe to use in the browser when RLS is enabled.
// Never put a service_role or sb_secret_ key in this file.

(() => {
  "use strict";

  const STORAGE_KEY = "fansign_manager_supabase_public_config_v1";
  const FILE_CONFIG = Object.freeze({
    url: "https://audirlxtpyfbfdqwcmdt.supabase.co",
    anonKey: "sb_publishable_FNJXklLru5NWPbYFNwOFtw_oLGkf7OE"
  });

  function normalize(config = {}) {
    return {
      url: String(config.url || "").trim().replace(/\/$/, ""),
      anonKey: String(config.anonKey || config.publishableKey || "").trim()
    };
  }

  function jwtRole(key) {
    if (!key || !key.includes(".")) return "";
    try {
      const payload = key.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
      const padded = payload.padEnd(Math.ceil(payload.length / 4) * 4, "=");
      return String(JSON.parse(atob(padded)).role || "");
    } catch {
      return "";
    }
  }

  function validate(config) {
    const normalized = normalize(config);
    if (!normalized.url && !normalized.anonKey) {
      return { valid: false, message: "Supabase 尚未設定", config: normalized };
    }
    if (!normalized.url || !/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.supabase\.co$/i.test(normalized.url)) {
      return { valid: false, message: "Supabase URL 格式不正確", config: normalized };
    }
    if (!normalized.anonKey) {
      return { valid: false, message: "請輸入 Supabase anon／publishable key", config: normalized };
    }
    if (normalized.anonKey.startsWith("sb_secret_") || jwtRole(normalized.anonKey) === "service_role") {
      return { valid: false, message: "禁止在前端使用 service_role／secret key", config: normalized };
    }
    return { valid: true, message: "", config: normalized };
  }

  function readStoredConfig() {
    try {
      return normalize(JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"));
    } catch {
      return { url: "", anonKey: "" };
    }
  }

  function get() {
    const stored = readStoredConfig();
    return stored.url && stored.anonKey ? stored : normalize(FILE_CONFIG);
  }

  function save(config) {
    const result = validate(config);
    if (!result.valid) throw new Error(result.message);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(result.config));
    return result.config;
  }

  function clear() {
    localStorage.removeItem(STORAGE_KEY);
  }

  window.FansignSupabaseConfig = Object.freeze({
    storageKey: STORAGE_KEY,
    get,
    save,
    clear,
    validate
  });
})();
