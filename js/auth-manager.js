// Supabase Auth management for Fansign Manager.

(() => {
  "use strict";

  const listeners = new Set();
  let initialized = false;
  let subscription = null;
  let state = {
    status: "initializing",
    session: null,
    user: null,
    error: ""
  };

  function snapshot() {
    return { ...state };
  }

  function emit() {
    const next = snapshot();
    listeners.forEach(listener => {
      try { listener(next); } catch (error) { console.warn("Auth listener failed", error); }
    });
    window.dispatchEvent(new CustomEvent("fansign-auth-changed", { detail: next }));
  }

  function setState(next) {
    state = { ...state, ...next };
    emit();
  }

  function applySession(session, error = "") {
    setState({
      status: session?.user ? "signedIn" : "signedOut",
      session: session || null,
      user: session?.user || null,
      error
    });
  }

  async function initialize() {
    if (initialized) return snapshot();
    initialized = true;

    const client = window.FansignSupabaseClient?.getClient?.();
    if (!client) {
      const configStatus = window.FansignSupabaseClient?.configurationStatus?.();
      setState({ status: "unconfigured", session: null, user: null, error: configStatus?.message || "Supabase 尚未設定" });
      return snapshot();
    }

    const authChange = client.auth.onAuthStateChange((event, session) => {
      applySession(session);
      queueMicrotask(() => window.dispatchEvent(new CustomEvent("fansign-auth-event", { detail: { event, session } })));
    });
    subscription = authChange?.data?.subscription || null;

    try {
      const { data, error } = await client.auth.getSession();
      if (error) throw error;
      applySession(data?.session || null);
    } catch (error) {
      setState({ status: "error", session: null, user: null, error: error.message || "讀取登入狀態失敗" });
    }
    return snapshot();
  }

  async function signUp(email, password) {
    const client = window.FansignSupabaseClient?.getClient?.();
    if (!client) throw new Error("請先完成 Supabase 設定");
    setState({ status: "authenticating", error: "" });
    const { data, error } = await client.auth.signUp({ email: String(email || "").trim(), password: String(password || "") });
    if (error) {
      setState({ status: "signedOut", error: error.message });
      throw error;
    }
    applySession(data?.session || null);
    return data;
  }

  async function signIn(email, password) {
    const client = window.FansignSupabaseClient?.getClient?.();
    if (!client) throw new Error("請先完成 Supabase 設定");
    setState({ status: "authenticating", error: "" });
    const { data, error } = await client.auth.signInWithPassword({ email: String(email || "").trim(), password: String(password || "") });
    if (error) {
      setState({ status: "signedOut", error: error.message });
      throw error;
    }
    applySession(data?.session || null);
    return data;
  }

  async function signOut() {
    const client = window.FansignSupabaseClient?.getClient?.();
    if (!client) return;
    const { error } = await client.auth.signOut();
    if (error) throw error;
    applySession(null);
  }

  function subscribe(listener) {
    listeners.add(listener);
    listener(snapshot());
    return () => listeners.delete(listener);
  }

  function destroy() {
    subscription?.unsubscribe?.();
    subscription = null;
    initialized = false;
  }

  window.FansignAuthManager = Object.freeze({
    initialize,
    signUp,
    signIn,
    signOut,
    subscribe,
    getState: snapshot,
    destroy
  });
})();
