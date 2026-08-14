// Supabase browser client. This module only accepts a public anon/publishable key.

(() => {
  "use strict";

  let client = null;
  let clientSignature = "";

  function configuration() {
    return window.FansignSupabaseConfig?.get?.() || { url: "", anonKey: "" };
  }

  function configurationStatus() {
    const validator = window.FansignSupabaseConfig?.validate;
    if (!validator) return { configured: false, message: "Supabase 設定模組尚未載入" };
    const result = validator(configuration());
    if (!result.valid) return { configured: false, message: result.message };
    if (!window.supabase?.createClient) return { configured: false, message: "Supabase SDK 尚未載入，離線功能仍可使用" };
    return { configured: true, message: "", config: result.config };
  }

  function getClient() {
    const status = configurationStatus();
    if (!status.configured) return null;

    const signature = `${status.config.url}|${status.config.anonKey}`;
    if (client && clientSignature === signature) return client;

    client = window.supabase.createClient(status.config.url, status.config.anonKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
        storageKey: "fansign_manager_supabase_auth_v1"
      },
      global: {
        headers: { "x-application-name": "Fansign Manager" }
      }
    });
    clientSignature = signature;
    return client;
  }

  function reset() {
    client = null;
    clientSignature = "";
  }

  window.FansignSupabaseClient = Object.freeze({
    getClient,
    configuration,
    configurationStatus,
    reset
  });
})();
