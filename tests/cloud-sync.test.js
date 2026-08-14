const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const projectRoot = path.resolve(__dirname, "..");

function storageMock(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
    snapshot: () => Object.fromEntries(values)
  };
}

function runScript(context, file) {
  vm.runInContext(fs.readFileSync(path.join(projectRoot, file), "utf8"), context, { filename: file });
}

function baseContext() {
  const localStorage = storageMock();
  const context = vm.createContext({
    console,
    localStorage,
    structuredClone,
    URL,
    atob,
    CustomEvent: class CustomEvent { constructor(type, options = {}) { this.type = type; this.detail = options.detail; } },
    navigator: { onLine: true },
    document: {
      readyState: "loading",
      visibilityState: "visible",
      addEventListener() {},
      createElement() { throw new Error("Dialog should not be created in this test"); }
    },
    addEventListener() {},
    dispatchEvent() {},
    setTimeout: callback => { callback(); return 1; },
    clearTimeout() {},
    setInterval: () => 1,
    clearInterval() {},
    confirm: () => true
  });
  context.window = context;
  return context;
}

function mockCloudClient(initialRow = null) {
  let row = initialRow ? structuredClone(initialRow) : null;

  class Query {
    constructor() {
      this.operation = "";
      this.payload = null;
      this.filters = {};
    }
    select() { if (!this.operation) this.operation = "select"; return this; }
    insert(payload) { this.operation = "insert"; this.payload = payload; return this; }
    update(payload) { this.operation = "update"; this.payload = payload; return this; }
    eq(key, value) { this.filters[key] = value; return this; }
    async maybeSingle() {
      if (this.operation === "select") return { data: row ? structuredClone(row) : null, error: null };
      if (this.operation === "update") {
        if (!row || row.user_id !== this.filters.user_id || Number(row.version) !== Number(this.filters.version)) {
          return { data: null, error: null };
        }
        row = { ...row, ...structuredClone(this.payload) };
        return { data: structuredClone(row), error: null };
      }
      throw new Error(`Unsupported maybeSingle operation: ${this.operation}`);
    }
    async single() {
      if (this.operation !== "insert") throw new Error(`Unsupported single operation: ${this.operation}`);
      if (row) return { data: null, error: { code: "23505", message: "duplicate" } };
      row = { id: "row-1", ...structuredClone(this.payload) };
      return { data: structuredClone(row), error: null };
    }
  }

  const realtime = { on() { return this; }, subscribe() { return this; } };
  return {
    from: () => new Query(),
    channel: () => realtime,
    removeChannel() {},
    getRow: () => structuredClone(row)
  };
}

test("Supabase config rejects service role keys", () => {
  const context = baseContext();
  runScript(context, "js/supabase-config.js");
  const result = context.FansignSupabaseConfig.validate({
    url: "https://example.supabase.co",
    anonKey: "sb_secret_never-put-this-in-browser"
  });
  assert.equal(result.valid, false);
  assert.match(result.message, /service_role|secret/i);
});

test("database SQL enables RLS and scopes every operation to auth.uid()", () => {
  const sql = fs.readFileSync(path.join(projectRoot, "supabase", "user_data.sql"), "utf8");
  assert.match(sql, /alter table public\.user_data enable row level security/i);
  assert.match(sql, /revoke all on table public\.user_data from anon/i);
  assert.equal((sql.match(/auth\.uid\(\)/gi) || []).length >= 5, true);
  for (const operation of ["select", "insert", "update", "delete"]) {
    assert.match(sql, new RegExp(`for ${operation}`, "i"));
  }
});

test("Supabase client enables persistent authenticated sessions", () => {
  const context = baseContext();
  let clientOptions = null;
  context.FansignSupabaseConfig = {
    get: () => ({ url: "https://example.supabase.co", anonKey: "sb_publishable_public_test_key" }),
    validate: config => ({ valid: true, config })
  };
  context.supabase = {
    createClient(url, key, options) {
      clientOptions = { url, key, options };
      return { auth: {} };
    }
  };

  runScript(context, "js/supabase-client.js");
  context.FansignSupabaseClient.getClient();

  assert.equal(clientOptions.options.auth.persistSession, true);
  assert.equal(clientOptions.options.auth.autoRefreshToken, true);
  assert.equal(clientOptions.options.auth.detectSessionInUrl, true);
  assert.equal(clientOptions.options.auth.storageKey, "fansign_manager_supabase_auth_v1");
});

test("Auth manager registers, signs in, restores a session, and signs out without storing a password", async () => {
  const context = baseContext();
  const calls = [];
  let authCallback = null;
  const session = { access_token: "public-session", user: { id: "user-1", email: "test@example.com" } };
  const client = {
    auth: {
      onAuthStateChange(callback) {
        authCallback = callback;
        return { data: { subscription: { unsubscribe() {} } } };
      },
      async getSession() { calls.push("getSession"); return { data: { session }, error: null }; },
      async signUp(values) { calls.push({ signUp: values }); return { data: { session: null, user: session.user }, error: null }; },
      async signInWithPassword(values) { calls.push({ signIn: values }); return { data: { session }, error: null }; },
      async signOut() { calls.push("signOut"); return { error: null }; }
    }
  };
  context.FansignSupabaseClient = { getClient: () => client, configurationStatus: () => ({ configured: true }) };

  runScript(context, "js/auth-manager.js");
  await context.FansignAuthManager.initialize();
  assert.equal(context.FansignAuthManager.getState().user.email, "test@example.com");
  assert.equal(typeof authCallback, "function");

  await context.FansignAuthManager.signUp("new@example.com", "password-123");
  await context.FansignAuthManager.signIn("test@example.com", "password-456");
  await context.FansignAuthManager.signOut();

  assert.equal(JSON.stringify(calls[1]), JSON.stringify({ signUp: { email: "new@example.com", password: "password-123" } }));
  assert.equal(JSON.stringify(calls[2]), JSON.stringify({ signIn: { email: "test@example.com", password: "password-456" } }));
  assert.equal(calls[3], "signOut");
  assert.equal(context.FansignAuthManager.getState().status, "signedOut");
  assert.equal(Object.values(context.localStorage.snapshot()).some(value => value.includes("password-")), false);
});

test("first login uploads meaningful local data without deleting localStorage", async () => {
  const context = baseContext();
  const cloud = mockCloudClient();
  const localDb = {
    artists: [], channels: [], albumTypes: [], batches: [], buyers: [{ id: "buyer-1", name: "測試購買人" }],
    channelOrders: [], buyerOrders: [], buyerBundles: [], completionGroups: []
  };
  context.STORAGE_KEY = "fansign_manager_v3";
  context.APP_NAME = "Fansign Manager";
  context.APP_VERSION = "6.1.0";
  context.APP_SCHEMA = 7;
  context.defaultData = {
    artists: [], channels: [], albumTypes: [], batches: [], buyers: [], channelOrders: [], buyerOrders: [], buyerBundles: [], completionGroups: []
  };
  context.db = structuredClone(localDb);
  context.isRestoringBackup = false;
  context.normalizeLoadedData = data => data;
  context.createBackup = () => {};
  context.renderAll = () => {};
  context.localStorage.setItem(context.STORAGE_KEY, JSON.stringify(localDb));
  context.FansignSupabaseClient = { getClient: () => cloud };
  context.FansignAuthManager = {
    getState: () => ({ status: "signedIn", user: { id: "user-1", email: "test@example.com" } }),
    subscribe(listener) { listener(this.getState()); return () => {}; },
    async initialize() { return this.getState(); }
  };

  runScript(context, "js/sync-manager.js");
  await context.FansignSyncManager.initialize();
  await new Promise(resolve => setImmediate(resolve));

  assert.deepEqual(cloud.getRow().data, localDb);
  assert.equal(cloud.getRow().user_id, "user-1");
  assert.equal(context.localStorage.getItem(context.STORAGE_KEY), JSON.stringify(localDb));
  assert.equal(context.FansignSyncManager.getState().status, "synced");
});

test("cloud download creates a safety backup and updates the local cache", async () => {
  const context = baseContext();
  const remoteDb = { artists: [], channels: [], albumTypes: [], batches: [], buyers: [{ id: "cloud-buyer", name: "雲端" }], channelOrders: [], buyerOrders: [], buyerBundles: [], completionGroups: [] };
  const cloud = mockCloudClient({ id: "row-1", user_id: "user-1", data: remoteDb, version: 4, updated_at: "2026-08-14T00:00:00.000Z" });
  context.STORAGE_KEY = "fansign_manager_v3";
  context.defaultData = { artists: [], channels: [], albumTypes: [], batches: [], buyers: [], channelOrders: [], buyerOrders: [], buyerBundles: [], completionGroups: [] };
  context.db = { ...structuredClone(context.defaultData), buyers: [{ id: "local-buyer", name: "本機" }] };
  context.isRestoringBackup = false;
  context.normalizeLoadedData = data => data;
  let backups = 0;
  context.createBackup = () => { backups += 1; };
  context.renderAll = () => {};
  context.FansignSupabaseClient = { getClient: () => cloud };
  context.FansignAuthManager = {
    getState: () => ({ status: "signedIn", user: { id: "user-1", email: "test@example.com" } }),
    subscribe() { return () => {}; },
    async initialize() { return this.getState(); }
  };

  runScript(context, "js/sync-manager.js");
  await context.FansignSyncManager.downloadCloudData({ confirmUser: false });

  assert.equal(backups, 1);
  assert.deepEqual(context.db.buyers, remoteDb.buyers);
  assert.equal(JSON.parse(context.localStorage.getItem(context.STORAGE_KEY)).buyers[0].name, "雲端");
});

test("a local change is debounced into a versioned cloud update", async () => {
  const context = baseContext();
  const originalDb = { artists: [], channels: [], albumTypes: [], batches: [], buyers: [], channelOrders: [], buyerOrders: [], buyerBundles: [], completionGroups: [] };
  const cloud = mockCloudClient({ id: "row-1", user_id: "user-1", data: originalDb, version: 1, updated_at: "2026-08-14T00:00:00.000Z" });
  context.STORAGE_KEY = "fansign_manager_v3";
  context.defaultData = structuredClone(originalDb);
  context.db = structuredClone(originalDb);
  context.isRestoringBackup = false;
  context.normalizeLoadedData = data => data;
  context.createBackup = () => {};
  context.renderAll = () => {};
  context.localStorage.setItem(context.STORAGE_KEY, JSON.stringify(originalDb));
  context.FansignSupabaseClient = { getClient: () => cloud };
  context.FansignAuthManager = {
    getState: () => ({ status: "signedIn", user: { id: "user-1", email: "test@example.com" } }),
    subscribe(listener) { listener(this.getState()); return () => {}; },
    async initialize() { return this.getState(); }
  };

  runScript(context, "js/sync-manager.js");
  await context.FansignSyncManager.initialize();
  await new Promise(resolve => setImmediate(resolve));
  context.db.buyers.push({ id: "buyer-2", name: "自動同步" });
  context.FansignSyncManager.notifyLocalSave(context.db);
  await new Promise(resolve => setImmediate(resolve));
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(cloud.getRow().version, 2);
  assert.equal(cloud.getRow().data.buyers[0].name, "自動同步");
  assert.equal(context.FansignSyncManager.getState().status, "synced");
});

test("newer cloud data plus dirty local data requires an explicit choice", async () => {
  const context = baseContext();
  const localDb = { artists: [], channels: [], albumTypes: [], batches: [], buyers: [{ id: "local", name: "本機修改" }], channelOrders: [], buyerOrders: [], buyerBundles: [], completionGroups: [] };
  const remoteDb = { ...structuredClone(localDb), buyers: [{ id: "cloud", name: "雲端新版" }] };
  const cloud = mockCloudClient({ id: "row-1", user_id: "user-1", data: remoteDb, version: 2, updated_at: "2026-08-14T01:00:00.000Z" });
  context.STORAGE_KEY = "fansign_manager_v3";
  context.defaultData = { artists: [], channels: [], albumTypes: [], batches: [], buyers: [], channelOrders: [], buyerOrders: [], buyerBundles: [], completionGroups: [] };
  context.db = structuredClone(localDb);
  context.isRestoringBackup = false;
  context.normalizeLoadedData = data => data;
  let backups = 0;
  let dialogs = 0;
  context.createBackup = () => { backups += 1; };
  context.renderAll = () => {};
  context.localStorage.setItem("fansign_manager_cloud_sync_meta_v1_user-1", JSON.stringify({ userId: "user-1", lastSyncedVersion: 1, lastSyncedHash: "old", localDirty: true }));
  context.FansignSupabaseClient = { getClient: () => cloud };
  context.FansignAuthManager = {
    getState: () => ({ status: "signedIn", user: { id: "user-1", email: "test@example.com" } }),
    subscribe(listener) { listener(this.getState()); return () => {}; },
    async initialize() { return this.getState(); }
  };
  context.document.body = { appendChild() { dialogs += 1; } };
  context.document.createElement = () => ({
    className: "",
    innerHTML: "",
    remove() {},
    querySelectorAll() {
      return [
        { dataset: { syncChoice: "cloud" }, addEventListener(event, callback) { if (event === "click") setImmediate(callback); } },
        { dataset: { syncChoice: "local" }, addEventListener() {} },
        { dataset: { syncChoice: "cancel" }, addEventListener() {} }
      ];
    }
  });

  runScript(context, "js/sync-manager.js");
  await context.FansignSyncManager.initialize();
  await new Promise(resolve => setImmediate(resolve));
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(dialogs, 1);
  assert.equal(backups, 1);
  assert.equal(context.db.buyers[0].name, "雲端新版");
  assert.equal(context.FansignSyncManager.getState().status, "synced");
});

test("offline edits remain local and are marked for later synchronization", async () => {
  const context = baseContext();
  context.navigator.onLine = false;
  const originalDb = { artists: [], channels: [], albumTypes: [], batches: [], buyers: [], channelOrders: [], buyerOrders: [], buyerBundles: [], completionGroups: [] };
  const cloud = mockCloudClient();
  context.STORAGE_KEY = "fansign_manager_v3";
  context.defaultData = structuredClone(originalDb);
  context.db = structuredClone(originalDb);
  context.isRestoringBackup = false;
  context.normalizeLoadedData = data => data;
  context.createBackup = () => {};
  context.renderAll = () => {};
  context.FansignSupabaseClient = { getClient: () => cloud };
  context.FansignAuthManager = {
    getState: () => ({ status: "signedIn", user: { id: "user-1", email: "test@example.com" } }),
    subscribe(listener) { listener(this.getState()); return () => {}; },
    async initialize() { return this.getState(); }
  };

  runScript(context, "js/sync-manager.js");
  await context.FansignSyncManager.initialize();
  await new Promise(resolve => setImmediate(resolve));
  context.db.buyers.push({ id: "offline-buyer", name: "離線新增" });
  context.localStorage.setItem(context.STORAGE_KEY, JSON.stringify(context.db));
  context.FansignSyncManager.notifyLocalSave(context.db);

  assert.equal(cloud.getRow(), null);
  assert.equal(JSON.parse(context.localStorage.getItem(context.STORAGE_KEY)).buyers[0].name, "離線新增");
  assert.equal(context.FansignSyncManager.getState().status, "offline");
  assert.equal(context.FansignSyncManager.getState().localDirty, true);
});
