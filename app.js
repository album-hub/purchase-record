
let isRestoringBackup = false;
//
// Uilts
// 共用工具程式
//

function now() {
  return new Date().toISOString();
}

function uid(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}
//
// Default Data
// 系統初始化資料
//

const DEFAULT_HOME_HERO = {
  eyebrow: "PERSONAL FANSIGN WORKSPACE",
  message: HOME_GREETING_MESSAGE,
  greetings: {
    lateNight: "還沒休息嗎？",
    morning: "Good morning.",
    afternoon: "Good afternoon.",
    evening: "Good evening."
  }
};

const defaultData = {
  artists: [
    { id: "artist_1", name: "Yuju", note: "", createdAt: now(), updatedAt: now() },
    { id: "artist_2", name: "Yerin", note: "", createdAt: now(), updatedAt: now() },
    { id: "artist_3", name: "여자친구", note: "", createdAt: now(), updatedAt: now() }
  ],
  channels: [
    { id: "channel_1", name: "Soundwave", note: "", createdAt: now(), updatedAt: now() },
    { id: "channel_2", name: "Makestar", note: "", createdAt: now(), updatedAt: now() },
    { id: "channel_3", name: "Minirecord", note: "", createdAt: now(), updatedAt: now() }
  ],
  albumTypes: [
    { id: "type_1", name: "線上", note: "", createdAt: now(), updatedAt: now() },
    { id: "type_2", name: "線下", note: "", createdAt: now(), updatedAt: now() },
    { id: "type_3", name: "特別版", note: "", createdAt: now(), updatedAt: now() }
  ],
  albumVersions: [
    { id: "version_1", name: "Jewel Case", note: "", createdAt: now(), updatedAt: now() },
    { id: "version_2", name: "Photobook", note: "", createdAt: now(), updatedAt: now() }
  ],
  batches: [],
  buyers: [],
  channelOrders: [],
  buyerOrders: [],
  buyerBundles: [],
  completionGroups: [],
  homeHero: structuredClone(DEFAULT_HOME_HERO)
};

let db = loadData();
let buyerOrderFilter = "active";
let buyerDeliveryStageFilter = "market";
let selectedChannelArtistId = "";
let bulkAlbumVersionSelectedIds = new Set();

function normalizeLoadedData(data) {
  data.appName = data.appName || APP_NAME;
  data.appVersion = data.appVersion || APP_VERSION;
  data.schema = Number(data.schema || 1);

  data.homeHero = {
    eyebrow: String(data.homeHero?.eyebrow || DEFAULT_HOME_HERO.eyebrow),
    message: String(data.homeHero?.message || DEFAULT_HOME_HERO.message),
    greetings: {
      lateNight: String(data.homeHero?.greetings?.lateNight || DEFAULT_HOME_HERO.greetings.lateNight),
      morning: String(data.homeHero?.greetings?.morning || DEFAULT_HOME_HERO.greetings.morning),
      afternoon: String(data.homeHero?.greetings?.afternoon || DEFAULT_HOME_HERO.greetings.afternoon),
      evening: String(data.homeHero?.greetings?.evening || DEFAULT_HOME_HERO.greetings.evening)
    }
  };

  data.artists = (data.artists || []).map(item => ({
    id: item.id || uid("artist"),
    name: item.name || "未命名藝人",
    note: item.note || "",
    createdAt: item.createdAt || now(),
    updatedAt: item.updatedAt || now()
  }));

  data.channels = (data.channels || []).map(item => ({
    id: item.id || uid("channel"),
    name: item.name || "未命名通路",
    alias: item.alias || "",
    note: item.note || "",
    createdAt: item.createdAt || now(),
    updatedAt: item.updatedAt || now()
  }));

  data.albumTypes = (data.albumTypes || []).map(item => ({
    id: item.id || uid("type"),
    name: item.name || "未命名類型",
    note: item.note || "",
    createdAt: item.createdAt || now(),
    updatedAt: item.updatedAt || now()
  }));

  data.albumVersions = (data.albumVersions || []).map(item => ({
    id: item.id || uid("albumVersion"),
    name: item.name || "未命名版本",
    note: item.note || "",
    createdAt: item.createdAt || now(),
    updatedAt: item.updatedAt || now()
  }));

  const savedBatches = (data.batches || []).map(item => ({
    id: item.id || uid("batch"),
    name: item.name || "未命名批次",
    note: item.note || "",
    createdAt: item.createdAt || now(),
    updatedAt: item.updatedAt || now()
  }));
  const usedBatchNames = (data.channelOrders || []).map(order => String(order.batch || "").trim()).filter(Boolean);
  usedBatchNames.forEach(name => {
    if (!savedBatches.some(item => sameText(item.name, name))) {
      savedBatches.push({ id: uid("batch"), name, note: "", createdAt: now(), updatedAt: now() });
    }
  });
  data.batches = savedBatches;

  data.buyers = (data.buyers || []).map(item => ({
    id: item.id || uid("buyer"),
    name: item.name || "未命名購買人",
    note: item.note || "",
    createdAt: item.createdAt || now(),
    updatedAt: item.updatedAt || now()
  }));

  data.channelOrders = (data.channelOrders || []).map(order => ({
    ...order,
    albumVersionId: order.albumVersionId || "",
    marketUrl: normalizeExternalUrl(order.marketUrl || "")
  }));

  data.buyerOrders = (data.buyerOrders || []).map(order => {
    const shipped = Boolean(order.shipped || order.delivery?.shipped);
    const marketUrl = normalizeExternalUrl(order.marketUrl || "");

    return {
      ...order,
      id: order.id || uid("buyerOrder"),
      qty: Number(order.qty || 1),
      amount: Number(order.amount || 0),
      paid: Boolean(order.paid),
      buyerNeedsConfirmation: Boolean(order.buyerNeedsConfirmation),
      buyerInputText: order.buyerInputText || "",
      marketUrl,
      confirmation: {
        paymentConfirmedAt: order.confirmation?.paymentConfirmedAt || "",
        qtyConfirmed: Boolean(order.confirmation?.qtyConfirmed),
        amountConfirmed: Boolean(order.confirmation?.amountConfirmed)
      },
      shipped,
      delivery: {
        market: Boolean(order.delivery?.market || marketUrl),
        ordered: Boolean(order.delivery?.ordered),
        packed: Boolean(order.delivery?.packed || shipped),
        shipped
      },
      note: order.note || "",
      createdAt: order.createdAt || now(),
      updatedAt: order.updatedAt || now()
    };
  });

  data.buyerBundles = (data.buyerBundles || []).map(bundle => ({
    id: bundle.id || uid("buyerBundle"),
    buyerId: bundle.buyerId || "",
    name: bundle.name || "單人多通路訂單",
    buyerOrderIds: Array.isArray(bundle.buyerOrderIds) ? [...new Set(bundle.buyerOrderIds.filter(Boolean))] : [],
    marketUrl: normalizeExternalUrl(bundle.marketUrl || ""),
    note: bundle.note || "",
    createdAt: bundle.createdAt || now(),
    updatedAt: bundle.updatedAt || now()
  }));

  data.completionGroups = (data.completionGroups || []).map(group => ({
    id: group.id || uid("completionGroup"),
    name: group.name || "未命名完成群組",
    channelOrderIds: Array.isArray(group.channelOrderIds) ? [...new Set(group.channelOrderIds.filter(Boolean))] : [],
    createdAt: group.createdAt || now(),
    updatedAt: group.updatedAt || now()
  }));

  data.appName = APP_NAME;
  data.appVersion = APP_VERSION;
  data.schema = APP_SCHEMA;

  return data;
}
//
// Storage
// LocalStorage 讀取 / 寫入 / 資料初始化
//

function loadData() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    const emptyData = normalizeLoadedData(structuredClone(defaultData));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(emptyData));
    return emptyData;
  }

  try {
    const loadedData = normalizeLoadedData({
      ...structuredClone(defaultData),
      ...JSON.parse(raw)
    });

    localStorage.setItem(STORAGE_KEY, JSON.stringify(loadedData));
    return loadedData;
  } catch (error) {
    alert("資料讀取失敗，系統會使用空白資料。");
    const emptyData = normalizeLoadedData(structuredClone(defaultData));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(emptyData));
    return emptyData;
  }
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  window.FansignSyncManager?.notifyLocalSave?.(db);

  if (!isRestoringBackup) {
    createAutoBackup();
  }
}

function getAutoBackups() {
  try {
    return JSON.parse(localStorage.getItem(BACKUP_KEY)) || [];
  } catch {
    return [];
  }
}

function backupStats(data = db) {
  return {
    artists: (data.artists || []).length,
    channels: (data.channels || []).length,
    albumTypes: (data.albumTypes || []).length,
    buyers: (data.buyers || []).length,
    channelOrders: (data.channelOrders || []).length,
    buyerOrders: (data.buyerOrders || []).length
  };
}

function backupLabel(item) {
  const stats = item.stats || {};
  return `藝人 ${stats.artists || 0}｜通路 ${stats.channels || 0}｜購買人 ${stats.buyers || 0}｜通路訂單 ${stats.channelOrders || 0}｜購買人訂單 ${stats.buyerOrders || 0}`;
}

function createBackup(name = "自動備份", source = "auto") {
  const backups = getAutoBackups();
  const data = JSON.stringify(db);
  const latest = backups[0];

  if (source === "auto" && latest && latest.data === data) {
    return latest;
  }

  const item = {
    id: uid("backup"),
    name: name || (source === "manual" ? "手動備份" : "自動備份"),
    source,
    time: new Date().toLocaleString(),
    createdAt: now(),
    stats: backupStats(db),
    data
  };

  backups.unshift(item);
  localStorage.setItem(BACKUP_KEY, JSON.stringify(backups.slice(0, MAX_BACKUPS)));
  return item;
}

function createAutoBackup() {
  createBackup("自動備份", "auto");
}

function manualCreateBackup() {
  const input = document.getElementById("backupNameInput");
  const name = input?.value.trim() || "手動備份";
  const item = createBackup(name, "manual");
  if (input) input.value = "";
  renderBackupCenter();
  alert(`備份完成：${item.name}\n${backupLabel(item)}`);
}

function restoreAutoBackup(id) {
  const backups = getAutoBackups();
  const backup = backups.find(item => item.id === id);

  if (!backup) {
    alert("找不到這份備份");
    return;
  }

  if (!confirm(`確定還原這份備份嗎？\n${backup.name || "未命名"}\n${backup.time}`)) {
    return;
  }

  try {
    const parsed = JSON.parse(backup.data);
    isRestoringBackup = true;
    db = {
      ...structuredClone(defaultData),
      ...parsed
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    isRestoringBackup = false;
    renderAll();
    alert("已還原備份");
  } catch {
    isRestoringBackup = false;
    alert("還原失敗，這份備份格式可能有問題");
  }
}

function deleteAutoBackup(id) {
  if (!confirm("確定刪除這份備份嗎？")) return;

  const backups = getAutoBackups().filter(item => item.id !== id);
  localStorage.setItem(BACKUP_KEY, JSON.stringify(backups));
  renderBackupCenter();
}

function copyBackup(id) {
  const backup = getAutoBackups().find(item => item.id === id);
  if (!backup) return alert("找不到這份備份");

  const text = backup.data;
  if (navigator.clipboard) {
    navigator.clipboard.writeText(text).then(() => {
      alert("已複製備份 JSON");
    }).catch(() => {
      document.getElementById("backupBox").value = text;
      alert("無法自動複製，已放到下方文字框");
    });
  } else {
    document.getElementById("backupBox").value = text;
    alert("已放到下方文字框，請手動複製");
  }
}

function renderBackupCenter() {
  const box = document.getElementById("backupCenterList");
  const countBox = document.getElementById("backupCount");
  const lastBox = document.getElementById("backupLastTime");
  const backups = getAutoBackups();

  if (countBox) countBox.textContent = `${backups.length} / ${MAX_BACKUPS}`;
  if (lastBox) lastBox.textContent = backups[0]?.time || "尚無";

  if (!box) return;

  if (backups.length === 0) {
    box.innerHTML = `<p class="muted">目前還沒有備份。建議更新網站前先建立一份。</p>`;
    return;
  }

  box.innerHTML = backups.map(item => `
    <div class="backup-list-item">
      <div class="backup-list-title">${escapeHtml(item.name || "未命名備份")}</div>
      <div class="backup-list-meta">
        ${escapeHtml(item.time || "")}<br>
        ${escapeHtml(backupLabel(item))}
      </div>
      <div class="button-row">
        <button class="primary-btn" onclick="restoreAutoBackup('${item.id}')">還原</button>
        <button class="secondary-btn" onclick="copyBackup('${item.id}')">複製</button>
        <button class="danger-btn" onclick="deleteAutoBackup('${item.id}')">刪除</button>
      </div>
    </div>
  `).join("");
}

function renderAutoBackups() {
  renderBackupCenter();
}

function byId(collection, id) {
  return db[collection].find(item => item.id === id);
}

function nameOf(collection, id) {
  const item = byId(collection, id);
  return item ? item.name : "未設定";
}

function aliasOf(collection, id) {
  const item = byId(collection, id);
  return item ? (item.alias || "") : "";
}

function channelDisplayName(id) {
  const name = nameOf("channels", id);
  const alias = aliasOf("channels", id);
  return alias ? `${name}（${alias}）` : name;
}
//
//
function escapeHtml(text) {
  return String(text ?? "").replace(/[&<>"']/g, s => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[s]));
}

function money(value) {
  const num = Number(value || 0);
  return "$" + num.toLocaleString();
}

function normalizeText(value) {
  return String(value ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase();
}

const zhuyinCollator = new Intl.Collator("zh-Hant-u-co-zhuyin", {
  numeric: true,
  sensitivity: "base"
});

function compareDisplayNames(a, b) {
  return zhuyinCollator.compare(String(a || ""), String(b || ""));
}

function normalizeExternalUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(candidate);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

async function copyMarketUrl(channelOrderId) {
  const order = byId("channelOrders", channelOrderId);
  const url = normalizeExternalUrl(order?.marketUrl || "");
  if (!url) {
    alert("這筆通路訂單沒有可複製的賣貨便連結");
    return;
  }

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
    } else {
      const textarea = document.createElement("textarea");
      textarea.value = url;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
    }
    alert("賣貨便連結已複製");
  } catch {
    alert("無法自動複製，請進入編輯畫面手動複製連結");
  }
}

function promptMarketUrl(channelOrderId) {
  const order = byId("channelOrders", channelOrderId);
  if (!order) {
    alert("找不到這筆通路訂單");
    return;
  }

  const input = prompt("請輸入賣貨便賣場連結", order.marketUrl || "");
  if (input === null) return;

  const marketUrl = normalizeExternalUrl(input);
  if (!marketUrl) {
    alert("賣貨便連結格式不正確");
    return;
  }

  order.marketUrl = marketUrl;
  order.updatedAt = now();
  saveData();
  renderAll();
  alert("賣貨便連結已儲存");
}

function renderMarketUrlButton(channelOrder) {
  if (!channelOrder) return "";
  return channelOrder.marketUrl
    ? `<button class="market-link" onclick="copyMarketUrl('${channelOrder.id}')">📋 複製賣貨便連結</button>`
    : `<button class="market-link market-link-empty" onclick="promptMarketUrl('${channelOrder.id}')">＋ 新增賣貨便連結</button>`;
}

function promptPurchaseDates(channelOrderId) {
  const order = byId("channelOrders", channelOrderId);
  if (!order) return alert("找不到這筆通路訂單");
  const current = monthDayRangeFromDates(order.orderStartDate, order.orderEndDate);
  const input = prompt("請輸入一至兩筆購買日期，例如 0812 0815", current);
  if (input === null) return;
  const dates = currentYearDatesFromMonthDayList(input);
  if (!dates || dates.length === 0) return alert("日期格式不正確，請輸入例如 0812 0815");
  order.orderStartDate = dates[0] || "";
  order.orderEndDate = dates[1] || "";
  order.updatedAt = now();
  saveData();
  renderAll();
  alert("購買日期已儲存");
}

function promptFansignDate(channelOrderId) {
  const order = byId("channelOrders", channelOrderId);
  if (!order) return alert("找不到這筆通路訂單");
  const input = prompt("請輸入簽售日期，例如 0820", monthDayFromDate(order.fansignDate));
  if (input === null) return;
  const date = currentYearDateFromMonthDay(input);
  if (!date) return alert("日期格式不正確，請輸入例如 0820");
  order.fansignDate = date;
  order.updatedAt = now();
  saveData();
  renderAll();
  alert("簽售日期已儲存");
}

function renderQuickDateButtons(order) {
  const hasPurchaseDate = Boolean(order?.orderStartDate || order?.orderEndDate);
  const hasFansignDate = Boolean(order?.fansignDate);
  return `<div class="quick-date-buttons">
    <button onclick="promptPurchaseDates('${order.id}')">${hasPurchaseDate ? "📅 修改購買日期" : "＋ 購買日期"}</button>
    <button onclick="promptFansignDate('${order.id}')">${hasFansignDate ? "🎟️ 修改簽售日期" : "＋ 簽售日期"}</button>
  </div>`;
}

function parseQuantityAmountRules(value) {
  const rules = new Map();
  const pattern = /(\d+)\s*(?:=|:|：)\s*([\d,]+(?:\.\d+)?)/g;
  let match;
  while ((match = pattern.exec(String(value || ""))) !== null) {
    const qty = Number(match[1]);
    const amount = Number(match[2].replace(/,/g, ""));
    if (Number.isInteger(qty) && qty > 0 && Number.isFinite(amount) && amount >= 0) rules.set(qty, amount);
  }
  return rules;
}

function promptBulkUpdateChannelAmounts(channelOrderId) {
  const channelOrder = byId("channelOrders", channelOrderId);
  if (!channelOrder) return alert("找不到這筆通路訂單");
  const orders = buyerOrdersForChannel(channelOrderId);
  if (orders.length === 0) return alert("這筆通路訂單目前沒有購買人訂單");

  const quantities = [...new Set(orders.map(order => Number(order.qty || 0)).filter(qty => qty > 0))].sort((a, b) => a - b);
  const currentRules = quantities.map(qty => {
    const sample = orders.find(order => Number(order.qty) === qty);
    return `${qty}=${Number(sample?.amount || 0)}`;
  }).join(" ");
  const input = prompt("請輸入數量對應金額，例如：1=200 2=350", currentRules);
  if (input === null) return;

  const rules = parseQuantityAmountRules(input);
  if (rules.size === 0) return alert("找不到有效設定，請輸入例如：1=200 2=350");
  const affected = orders.filter(order => rules.has(Number(order.qty)));
  if (affected.length === 0) return alert("沒有購買人訂單符合輸入的數量");
  if (!confirm(`將更新 ${affected.length} 筆購買人訂單的金額，確定繼續嗎？`)) return;

  affected.forEach(order => {
    order.amount = rules.get(Number(order.qty));
    ensureOrderConfirmation(order).amountConfirmed = false;
    order.updatedAt = now();
  });
  saveData();
  renderAll();
  alert(`已更新 ${affected.length} 筆訂單金額`);
}

function channelOrderDateSummary(order) {
  if (!order) return "";
  const purchaseDates = monthDayRangeFromDates(order.orderStartDate, order.orderEndDate);
  const fansignDate = monthDayFromDate(order.fansignDate);
  const arrived = ["已到貨", "已完成"].includes(order.status);
  return `<div class="order-date-summary">
    ${purchaseDates ? `<span>🛍️ 購買日期：${escapeHtml(purchaseDates)}</span>` : ""}
    ${fansignDate ? `<span>🎟️ 簽售日期：${escapeHtml(fansignDate)}</span>` : ""}
    <span class="arrival-status-badge ${arrived ? "arrived" : "not-arrived"}">${arrived ? "✅ 已到貨" : "⏳ 未到貨"}</span>
  </div>`;
}

function sameText(a, b) {
  return normalizeText(a) === normalizeText(b);
}

function includesText(text, query) {
  const q = normalizeText(query);
  if (!q) return true;
  return normalizeText(text).includes(q);
}

function escapeAttr(text) {
  return escapeHtml(text).replace(/`/g, "&#96;");
}

function jsString(text) {
  return String(text ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "");
}

function switchPage(page, btn) {
  const currentPage = document.querySelector(".page.active")?.id.replace(/^page-/, "") || "";
  if (currentPage === "buyer-orders" && page !== "buyer-orders") {
    localStorage.removeItem(BUYER_TREE_COLLAPSE_KEY);
    setBuyerOrderSubview("main", false);
  }
  if (currentPage === "channel-orders" && page !== "channel-orders") {
    setChannelArtistSubview("landing", false);
  }

  document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
  document.getElementById(`page-${page}`).classList.add("active");
  document.querySelectorAll(".bottom-nav button").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
  renderAll();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function setBuyerOrderSubview(view, shouldScroll = true) {
  const mainView = document.getElementById("buyerOrderMainView");
  const toolsView = document.getElementById("buyerOrderToolsView");
  const listView = document.getElementById("buyerOrderListView");
  const shippingView = document.getElementById("buyerOrderShippingView");
  if (!mainView || !toolsView || !listView || !shippingView) return;

  mainView.classList.toggle("hidden", view !== "main");
  toolsView.classList.toggle("hidden", view !== "tools");
  listView.classList.toggle("hidden", view !== "orders");
  shippingView.classList.toggle("hidden", view !== "shipping");
  if (view === "shipping") renderReadyShipping();
  if (shouldScroll) window.scrollTo({ top: 0, behavior: "smooth" });
}

function showBuyerOrderToolsView() {
  setBuyerOrderSubview("tools");
}

function showBuyerOrderListView() {
  setBuyerOrderSubview("orders");
}

function showBuyerOrderMainView() {
  setBuyerOrderSubview("main");
}

function setChannelArtistSubview(view, shouldScroll = true) {
  const landingView = document.getElementById("channelArtistLandingView");
  const detailView = document.getElementById("channelArtistDetailView");
  if (!landingView || !detailView) return;

  const showDetail = view === "detail";
  landingView.classList.toggle("hidden", showDetail);
  detailView.classList.toggle("hidden", !showDetail);
  if (!showDetail) selectedChannelArtistId = "";
  if (shouldScroll) window.scrollTo({ top: 0, behavior: "smooth" });
}

function showChannelArtistView(artistId) {
  const artist = byId("artists", artistId);
  if (!artist) return;

  selectedChannelArtistId = artistId;
  const title = document.getElementById("channelArtistDetailTitle");
  const search = document.getElementById("channelOrderSearch");
  if (title) title.textContent = `${artist.name}｜通路訂單`;
  if (search) search.value = "";
  setChannelArtistSubview("detail", false);
  renderChannelOrders();
  renderChannelTimeline();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function showChannelArtistLandingView() {
  const search = document.getElementById("channelOrderSearch");
  if (search) search.value = "";
  setChannelArtistSubview("landing");
  renderChannelArtistPortals();
}

function renderChannelArtistPortals() {
  const box = document.getElementById("channelArtistPortalList");
  if (!box) return;

  const preferredArtistOrder = [
    ["GFRIEND", "女子親舊", "여자친구"],
    ["VIVIZ", "비비지"],
    ["SOWON", "소원", "김소정"],
    ["YERIN", "예린"],
    ["EUNHA", "은하"],
    ["YUJU", "유주"],
    ["SINB", "신비"],
    ["UMJI", "엄지"]
  ];
  const getArtistOrder = name => {
    const normalizedName = String(name || "").toUpperCase();
    const index = preferredArtistOrder.findIndex(artistNames =>
      artistNames.some(artistName => normalizedName.includes(artistName.toUpperCase()))
    );
    return index === -1 ? Number.MAX_SAFE_INTEGER : index;
  };
  const artists = [...db.artists].sort((a, b) => {
    const orderDifference = getArtistOrder(a.name) - getArtistOrder(b.name);
    return orderDifference || compareDisplayNames(a.name, b.name);
  });
  if (artists.length === 0) {
    box.innerHTML = `<p class="muted">目前沒有藝人資料，請先到設定新增藝人。</p>`;
    return;
  }

  box.innerHTML = artists.map(artist => {
    const orders = db.channelOrders.filter(order => order.artistId === artist.id);
    const unfinished = orders.filter(order => order.status !== "已完成").length;
    return `
      <button class="section-portal-btn" data-channel-artist-id="${escapeAttr(artist.id)}">
        <span class="section-portal-icon">🎤</span>
        <span>
          <strong>${escapeHtml(artist.name)}</strong>
          <small>${orders.length} 筆通路訂單${unfinished ? `｜${unfinished} 筆未完成` : "｜全部完成"}</small>
        </span>
        <span class="section-portal-arrow">→</span>
      </button>
    `;
  }).join("");
}

function bindSubviewNavigationButtons() {
  document.querySelectorAll("[data-buyer-order-view]").forEach(button => {
    button.onclick = () => setBuyerOrderSubview(button.dataset.buyerOrderView || "main");
  });

  document.querySelectorAll("[data-channel-artist-id]").forEach(button => {
    button.onclick = () => showChannelArtistView(button.dataset.channelArtistId || "");
  });

  const channelBackButton = document.querySelector("[data-channel-artist-back]");
  if (channelBackButton) channelBackButton.onclick = showChannelArtistLandingView;
}

function addMaster(collection, inputId) {
  const input = document.getElementById(inputId);
  const name = input.value.trim().replace(/\s+/g, " ");

  if (!name) return alert("請輸入名稱");

  const existed = db[collection].find(item => sameText(item.name, name));
  if (existed) {
    alert(`這個名稱已存在：${existed.name}`);
    return;
  }

  db[collection].push({
    id: uid(collection),
    name,
    note: "",
    alias: "",
    createdAt: now(),
    updatedAt: now()
  });

  input.value = "";
  saveData();
  renderAll();
}

function renameMaster(collection, id) {
  const item = byId(collection, id);
  if (!item) return;

  const newName = prompt("修改名稱", item.name);
  if (!newName || !newName.trim()) return;

  const clean = newName.trim().replace(/\s+/g, " ");
  const existed = db[collection].find(i => i.id !== id && sameText(i.name, clean));

  if (existed) {
    alert(`這個名稱已存在：${existed.name}`);
    return;
  }

  const oldName = item.name;
  item.name = clean;
  item.updatedAt = now();
  if (collection === "batches") {
    db.channelOrders.forEach(order => {
      if (sameText(order.batch, oldName)) {
        order.batch = clean;
        order.updatedAt = now();
      }
    });
  }
  saveData();
  renderAll();
}

function deleteMaster(collection, id) {
  if (isMasterUsed(collection, id)) {
    alert("這筆資料已被訂單使用，不能刪除。可以用「編輯」改名。");
    return;
  }
  if (!confirm("確定刪除嗎？")) return;
  db[collection] = db[collection].filter(item => item.id !== id);
  saveData();
  renderAll();
}

function isMasterUsed(collection, id) {
  if (collection === "artists") return db.channelOrders.some(o => o.artistId === id);
  if (collection === "channels") return db.channelOrders.some(o => o.channelId === id);
  if (collection === "albumTypes") return db.channelOrders.some(o => o.albumTypeId === id);
  if (collection === "albumVersions") return db.channelOrders.some(o => o.albumVersionId === id);
  if (collection === "buyers") return db.buyerOrders.some(o => o.buyerId === id);
  if (collection === "batches") {
    const batch = byId("batches", id);
    return Boolean(batch && db.channelOrders.some(order => sameText(order.batch, batch.name)));
  }
  return false;
}

function renderMasterList(collection, elementId) {
  const box = document.getElementById(elementId);
  if (!box) return;

  box.innerHTML = "";

  const list = Array.isArray(db[collection])
    ? [...db[collection]].sort((a, b) => compareDisplayNames(a.name, b.name))
    : [];

  if (list.length === 0) {
    box.innerHTML = `<p class="muted">尚無資料</p>`;
    return;
  }

  list.forEach(item => {
    const aliasHtml = collection === "channels" && item.alias
      ? `<div class="alias-text">別稱：<span class="alias-badge">${escapeHtml(item.alias)}</span></div>`
      : "";

    const aliasButton = collection === "channels"
      ? `<button class="small-btn secondary-btn" onclick="renameChannelAlias('${item.id}')">別稱</button>`
      : "";

    box.innerHTML += `
      <div class="list-item">
        <div>
          <strong>${escapeHtml(item.name || "未命名")}</strong>
          ${aliasHtml}
        </div>
        ${aliasButton}
        <button class="small-btn edit-btn" onclick="renameMaster('${collection}','${item.id}')">編輯</button>
        <button class="small-btn delete-btn" onclick="deleteMaster('${collection}','${item.id}')">刪除</button>
      </div>
    `;
  });
}

function renameChannelAlias(id) {
  const item = byId("channels", id);
  if (!item) return;

  const value = prompt("設定通路別稱，例如 MS、AM、JJ", item.alias || "");
  if (value === null) return;

  item.alias = value.trim();
  item.updatedAt = now();
  saveData();
  renderAll();
}

function optionList(collection, selectedId = "") {
  return [...db[collection]].sort((a, b) => compareDisplayNames(a.name, b.name)).map(item => `
    <option value="${item.id}" ${item.id === selectedId ? "selected" : ""}>${escapeHtml(item.name)}</option>
  `).join("");
}

function albumVersionOptionList(selectedId = "") {
  return `<option value="">未設定版本</option>${optionList("albumVersions", selectedId)}`;
}

function batchOptionList(selectedName = "") {
  const options = [...db.batches].sort((a, b) => compareDisplayNames(a.name, b.name));
  return `<option value="">請選擇批次</option>${options.map(item => `
    <option value="${escapeAttr(item.name)}" ${sameText(item.name, selectedName) ? "selected" : ""}>${escapeHtml(item.name)}</option>
  `).join("")}`;
}

function monthDayFromDate(value) {
  const match = String(value || "").match(/^\d{4}-(\d{2})-(\d{2})$/);
  return match ? `${Number(match[1])}/${Number(match[2])}` : "";
}

function currentYearDateFromMonthDay(value) {
  const clean = String(value || "").trim();
  if (!clean) return "";
  const compact = clean.replace(/[^0-9]/g, "");
  let month;
  let day;

  const separated = clean.match(/^(\d{1,2})\s*[\/\-.]\s*(\d{1,2})$/);
  if (separated) {
    month = Number(separated[1]);
    day = Number(separated[2]);
  } else if (compact.length === 4) {
    month = Number(compact.slice(0, 2));
    day = Number(compact.slice(2));
  } else {
    return null;
  }

  const year = new Date().getFullYear();
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function monthDayRangeFromDates(startDate, endDate) {
  return [monthDayFromDate(startDate), monthDayFromDate(endDate)].filter(Boolean).join(" ");
}

function currentYearDatesFromMonthDayList(value) {
  const parts = String(value || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return [];
  if (parts.length > 2) return null;
  const dates = parts.map(currentYearDateFromMonthDay);
  return dates.some(date => !date) ? null : dates;
}

function applyQuickMonthDay(inputId, targetId) {
  const input = document.getElementById(inputId);
  const target = document.getElementById(targetId);
  if (!input || !target || !input.value.trim()) return;
  const date = currentYearDateFromMonthDay(input.value);
  if (!date) {
    alert("日期格式不正確，請輸入月／日，例如 7/18");
    input.focus();
    return;
  }
  target.value = date;
}

function applyQuickPurchaseDates() {
  const input = document.getElementById("coQuickPurchaseDate");
  const startTarget = document.getElementById("coOrderStartDate");
  const endTarget = document.getElementById("coOrderEndDate");
  if (!input || !startTarget || !endTarget || !input.value.trim()) return;
  const dates = currentYearDatesFromMonthDayList(input.value);
  if (!dates) {
    alert("購買日期格式不正確，請輸入一至兩筆月日，例如 0812 0815");
    input.focus();
    return;
  }
  startTarget.value = dates[0] || "";
  endTarget.value = dates[1] || "";
}

function openModal(title, html) {
  document.getElementById("modalTitle").textContent = title;
  document.getElementById("modalBody").innerHTML = html;
  document.getElementById("modal").classList.remove("hidden");
}

function closeModal() {
  document.getElementById("modal").classList.add("hidden");
}

function openChannelOrderForm(editId = "") {
  const order = db.channelOrders.find(o => o.id === editId) || {};
  const initialArtistId = order.artistId || selectedChannelArtistId;
  openModal(editId ? "編輯通路訂單" : "新增通路訂單", `
    <div class="form-field">
      <label>藝人</label>
      <select id="coArtist" onchange="autofillChannelOrderVersion()">${optionList("artists", initialArtistId)}</select>
    </div>
    <div class="form-field">
      <label>通路</label>
      <select id="coChannel">${optionList("channels", order.channelId)}</select>
    </div>
    <div class="form-field">
      <label>賣貨便賣場連結</label>
      <input id="coMarketUrl" type="url" inputmode="url" placeholder="例如 https://myship.7-11.com.tw/..." value="${escapeAttr(order.marketUrl || "")}">
    </div>
    <div class="form-field">
      <label>專輯類型</label>
      <select id="coType" onchange="autofillChannelOrderVersion()">${optionList("albumTypes", order.albumTypeId)}</select>
    </div>
    <div class="form-field">
      <label>專輯版本</label>
      <select id="coVersion">${albumVersionOptionList(order.albumVersionId || "")}</select>
    </div>
    <div class="form-field">
      <label>批次名稱</label>
      <select id="coBatch" onchange="autofillChannelOrderVersion()">${batchOptionList(order.batch || "")}</select>
    </div>
    <div class="quick-date-panel">
      <strong>快速日期（年度自動使用今年）</strong>
      <div class="quick-date-grid">
        <label>購買日期（一至兩筆月／日）
          <input id="coQuickPurchaseDate" placeholder="例如 0812 0815" value="${escapeAttr(monthDayRangeFromDates(order.orderStartDate, order.orderEndDate))}" onblur="applyQuickPurchaseDates()">
        </label>
        <label>簽售日期（月／日）
          <input id="coQuickFansignDate" inputmode="numeric" placeholder="例如 8/02" value="${escapeAttr(monthDayFromDate(order.fansignDate))}" onblur="applyQuickMonthDay('coQuickFansignDate','coDate')">
        </label>
      </div>
    </div>
    <div class="form-field">
      <label>下單開始日期</label>
      <input id="coOrderStartDate" type="date" value="${escapeAttr(order.orderStartDate || "")}">
    </div>

    <div class="form-field">
      <label>下單開始時間</label>
      <input id="coOrderStartTime" type="time" value="${escapeAttr(order.orderStartTime || "")}">
    </div>

    <div class="form-field">
      <label>下單結束日期</label>
      <input id="coOrderEndDate" type="date" value="${escapeAttr(order.orderEndDate || "")}">
    </div>

    <div class="form-field">
      <label>下單結束時間</label>
      <input id="coOrderEndTime" type="time" value="${escapeAttr(order.orderEndTime || "")}">
    </div>

    <div class="form-field">
      <label>簽售日期</label>
      <input id="coDate" type="date" value="${escapeAttr(order.fansignDate || "")}">
    </div>
    <div class="form-field">
      <label>簽售時間</label>
      <input id="coTime" type="time" value="${escapeAttr(order.fansignTime || "")}">
    </div>
    <div class="form-field">
      <label>總下單數</label>
      <input id="coTotal" type="number" min="0" value="${order.totalQty ?? ""}" placeholder="例如 20">
    </div>
    <div class="form-field">
      <label>狀態</label>
      <select id="coStatus">
        ${["未下單", "未到貨", "已到貨", "已完成"].map(s => `
          <option value="${s}" ${order.status === s ? "selected" : ""}>${s}</option>
        `).join("")}
      </select>
    </div>
    <div class="form-field">
      <label>備註</label>
      <textarea id="coNote">${escapeHtml(order.note || "")}</textarea>
    </div>
    <button class="primary-btn" onclick="saveChannelOrder('${editId}')">儲存</button>
  `);
}

function matchingAlbumVersionOrders(artistId, albumTypeId, batch) {
  if (!artistId || !albumTypeId || !String(batch || "").trim()) return [];
  return db.channelOrders.filter(order =>
    order.artistId === artistId &&
    order.albumTypeId === albumTypeId &&
    sameText(order.batch, batch)
  );
}

function suggestedAlbumVersionId(artistId, albumTypeId, batch) {
  return [...matchingAlbumVersionOrders(artistId, albumTypeId, batch)]
    .filter(order => order.albumVersionId)
    .sort((a, b) => String(b.updatedAt || b.createdAt || "").localeCompare(String(a.updatedAt || a.createdAt || "")))[0]?.albumVersionId || "";
}

function applyAlbumVersionToOrders(orderIds, albumVersionId) {
  const selectedIds = new Set(orderIds || []);
  let changed = 0;
  db.channelOrders.forEach(order => {
    if (!selectedIds.has(order.id)) return;
    if ((order.albumVersionId || "") === albumVersionId) return;
    order.albumVersionId = albumVersionId;
    order.updatedAt = now();
    changed += 1;
  });
  return { selected: selectedIds.size, changed };
}

function channelOrderVersionFormValues() {
  return {
    artistId: document.getElementById("coArtist")?.value || "",
    albumTypeId: document.getElementById("coType")?.value || "",
    batch: document.getElementById("coBatch")?.value || "",
    albumVersionId: document.getElementById("coVersion")?.value || ""
  };
}

function autofillChannelOrderVersion() {
  const values = channelOrderVersionFormValues();
  const versionSelect = document.getElementById("coVersion");
  if (!versionSelect) return;
  const suggestion = suggestedAlbumVersionId(values.artistId, values.albumTypeId, values.batch);
  if (suggestion) versionSelect.value = suggestion;
}

function bulkAlbumVersionCandidateOrders() {
  const artistId = document.getElementById("bulkVersionArtist")?.value || "";
  const query = document.getElementById("bulkVersionSearch")?.value.trim() || "";
  return db.channelOrders
    .filter(order => (!artistId || order.artistId === artistId) && includesText(channelOrderLabel(order), query))
    .sort((a, b) => compareDisplayNames(channelOrderLabel(a), channelOrderLabel(b)));
}

function openBulkAlbumVersionForm(initialArtistId = selectedChannelArtistId) {
  bulkAlbumVersionSelectedIds = new Set();
  openModal("批量修改專輯版本", `
    <div class="form-field">
      <label>篩選藝人</label>
      <select id="bulkVersionArtist" onchange="renderBulkAlbumVersionOrders()">
        <option value="">全部藝人</option>
        ${optionList("artists", initialArtistId)}
      </select>
    </div>
    <div class="form-field">
      <label>搜尋通路訂單</label>
      <input id="bulkVersionSearch" placeholder="搜尋通路、批次、專輯類型或版本" oninput="renderBulkAlbumVersionOrders()">
    </div>
    <div class="bulk-version-toolbar">
      <button type="button" class="secondary-btn" onclick="selectAllBulkAlbumVersionOrders()">全選目前結果</button>
      <button type="button" class="secondary-btn" onclick="clearBulkAlbumVersionOrders()">清除選取</button>
      <strong id="bulkVersionSelectedCount">已選 0 筆</strong>
    </div>
    <div id="bulkVersionOrderList" class="bulk-version-list"></div>
    <div class="form-field">
      <label>套用的專輯版本</label>
      <select id="bulkVersionTarget">${albumVersionOptionList("")}</select>
    </div>
    <button class="primary-btn" onclick="saveBulkAlbumVersionOrders()">套用至已選訂單</button>
  `);
  renderBulkAlbumVersionOrders();
}

function renderBulkAlbumVersionOrders() {
  const list = document.getElementById("bulkVersionOrderList");
  if (!list) return;
  const orders = bulkAlbumVersionCandidateOrders();
  list.innerHTML = orders.length ? orders.map(order => `
    <label class="bulk-version-choice">
      <input type="checkbox" value="${order.id}" ${bulkAlbumVersionSelectedIds.has(order.id) ? "checked" : ""} onchange="toggleBulkAlbumVersionOrder('${order.id}', this.checked)">
      <span>${channelOrderIdentityHtml(order)}</span>
    </label>
  `).join("") : `<p class="muted">沒有符合的通路訂單。</p>`;
  updateBulkAlbumVersionSelectedCount();
}

function toggleBulkAlbumVersionOrder(orderId, checked) {
  if (checked) bulkAlbumVersionSelectedIds.add(orderId);
  else bulkAlbumVersionSelectedIds.delete(orderId);
  updateBulkAlbumVersionSelectedCount();
}

function selectAllBulkAlbumVersionOrders() {
  bulkAlbumVersionCandidateOrders().forEach(order => bulkAlbumVersionSelectedIds.add(order.id));
  renderBulkAlbumVersionOrders();
}

function clearBulkAlbumVersionOrders() {
  bulkAlbumVersionSelectedIds.clear();
  renderBulkAlbumVersionOrders();
}

function updateBulkAlbumVersionSelectedCount() {
  const count = document.getElementById("bulkVersionSelectedCount");
  if (count) count.textContent = `已選 ${bulkAlbumVersionSelectedIds.size} 筆`;
}

function saveBulkAlbumVersionOrders() {
  const orderIds = [...bulkAlbumVersionSelectedIds].filter(id => byId("channelOrders", id));
  if (orderIds.length === 0) {
    alert("請至少選取一筆通路訂單");
    return;
  }
  const albumVersionId = document.getElementById("bulkVersionTarget")?.value || "";
  const versionName = albumVersionId ? nameOf("albumVersions", albumVersionId) : "未設定版本";
  if (!confirm(`確定把 ${orderIds.length} 筆已選訂單改成「${versionName}」嗎？`)) return;

  const result = applyAlbumVersionToOrders(orderIds, albumVersionId);
  if (result.changed > 0) saveData();
  closeModal();
  renderAll();
  alert(result.changed > 0 ? `已更新 ${result.changed} 筆通路訂單` : "已選訂單原本就是相同版本");
}

function saveChannelOrder(editId = "") {
  const rawMarketUrl = document.getElementById("coMarketUrl")?.value || "";
  const marketUrl = normalizeExternalUrl(rawMarketUrl);
  if (rawMarketUrl.trim() && !marketUrl) {
    alert("賣貨便連結格式不正確");
    return;
  }

  const quickPurchaseRaw = document.getElementById("coQuickPurchaseDate")?.value.trim() || "";
  const quickFansignRaw = document.getElementById("coQuickFansignDate")?.value.trim() || "";
  const quickPurchaseDates = currentYearDatesFromMonthDayList(quickPurchaseRaw);
  const quickFansignDate = currentYearDateFromMonthDay(quickFansignRaw);
  if ((quickPurchaseRaw && !quickPurchaseDates) || (quickFansignRaw && !quickFansignDate)) {
    alert("快速日期格式不正確；購買日期請輸入例如 0812 0815，簽售日期請輸入例如 8/20");
    return;
  }

  const data = {
    id: editId || uid("channelOrder"),
    artistId: document.getElementById("coArtist").value,
    channelId: document.getElementById("coChannel").value,
    marketUrl,
    albumTypeId: document.getElementById("coType").value,
    albumVersionId: document.getElementById("coVersion")?.value || "",
    batch: document.getElementById("coBatch").value,
    orderStartDate: quickPurchaseRaw ? (quickPurchaseDates[0] || "") : (document.getElementById("coOrderStartDate")?.value || ""),
    orderStartTime: document.getElementById("coOrderStartTime")?.value || "",
    orderEndDate: quickPurchaseRaw ? (quickPurchaseDates[1] || "") : (document.getElementById("coOrderEndDate")?.value || ""),
    orderEndTime: document.getElementById("coOrderEndTime")?.value || "",
    fansignDate: quickFansignDate || document.getElementById("coDate").value,
    fansignTime: document.getElementById("coTime").value,
    totalQty: Number(document.getElementById("coTotal").value || 0),
    status: document.getElementById("coStatus").value,
    note: document.getElementById("coNote").value.trim(),
    createdAt: editId ? byId("channelOrders", editId).createdAt : now(),
    updatedAt: now()
  };

  if (!data.artistId || !data.channelId || !data.albumTypeId || !data.batch) {
    alert("藝人、通路、類型、批次都要填");
    return;
  }

  const duplicate = db.channelOrders.some(o =>
    o.id !== data.id &&
    o.artistId === data.artistId &&
    o.channelId === data.channelId &&
    o.albumTypeId === data.albumTypeId &&
    (o.albumVersionId || "") === data.albumVersionId &&
    sameText(o.batch, data.batch) &&
    o.fansignDate === data.fansignDate &&
    o.fansignTime === data.fansignTime
  );

  if (duplicate) return alert("這筆通路訂單已存在");

  if (editId) db.channelOrders = db.channelOrders.map(o => o.id === editId ? data : o);
  else db.channelOrders.push(data);

  saveData();
  closeModal();
  renderAll();
  openCompletionAssignmentPrompt();
}

function deleteChannelOrder(id) {
  if (db.buyerOrders.some(o => o.channelOrderId === id)) {
    alert("這筆通路訂單已經有購買人訂單，不能刪除。");
    return;
  }
  if (!confirm("確定刪除這筆通路訂單嗎？")) return;
  db.channelOrders = db.channelOrders.filter(o => o.id !== id);
  saveData();
  renderAll();
}

function cycleChannelStatus(id) {
  const order = byId("channelOrders", id);
  if (!order) return;
  const statuses = ["未下單", "未到貨", "已到貨", "已完成"];
  const currentIndex = statuses.indexOf(order.status);
  order.status = statuses[(currentIndex + 1) % statuses.length];
  order.updatedAt = now();
  saveData();
  renderAll();
}

function orderPeriodText(order) {
  const start = `${order.orderStartDate || ""}${order.orderStartTime ? " " + order.orderStartTime : ""}`.trim();
  const end = `${order.orderEndDate || ""}${order.orderEndTime ? " " + order.orderEndTime : ""}`.trim();

  if (start && end) return `${start} ～ ${end}`;
  if (start) return `${start} 開始`;
  if (end) return `${end} 截止`;
  return "未設定";
}

function channelOrderLabel(order) {
  const version = order.albumVersionId ? nameOf("albumVersions", order.albumVersionId) : "未設定版本";
  return `${nameOf("artists", order.artistId)}｜${channelDisplayName(order.channelId)}｜${nameOf("albumTypes", order.albumTypeId)}｜${version}｜${order.batch}${order.orderStartDate || order.orderEndDate ? "｜下單 " + orderPeriodText(order) : ""}${order.fansignDate ? "｜簽售 " + order.fansignDate : ""}${order.fansignTime ? " " + order.fansignTime : ""}`;
}

function channelOrderIdentityHtml(order) {
  if (!order) {
    return `<div class="channel-order-identity missing"><strong>⚠️ 通路訂單不存在</strong></div>`;
  }

  return `
    <div class="channel-order-identity">
      <strong>🏪 通路：${escapeHtml(channelDisplayName(order.channelId))}</strong>
      <span>🎤 ${escapeHtml(nameOf("artists", order.artistId))}｜📦 ${escapeHtml(order.batch || "未設定批次")}｜💿 ${escapeHtml(nameOf("albumTypes", order.albumTypeId))}｜📚 ${escapeHtml(order.albumVersionId ? nameOf("albumVersions", order.albumVersionId) : "未設定版本")}</span>
    </div>
  `;
}

function channelOrderShort(order) {
  return {
    artist: nameOf("artists", order.artistId),
    channel: channelDisplayName(order.channelId),
    type: nameOf("albumTypes", order.albumTypeId),
    version: order.albumVersionId ? nameOf("albumVersions", order.albumVersionId) : "未設定版本",
    batch: order.batch,
    orderPeriod: orderPeriodText(order),
    date: order.fansignDate || "未設定日期",
    time: order.fansignTime || ""
  };
}

function registeredQty(channelOrderId, excludeBuyerOrderId = "") {
  return db.buyerOrders
    .filter(o => o.channelOrderId === channelOrderId && o.id !== excludeBuyerOrderId)
    .reduce((sum, o) => sum + Number(o.qty), 0);
}

function statusClass(status) {
  if (status === "已完成") return "green";
  if (status === "已到貨") return "blue";
  if (status === "未到貨") return "orange";
  return "gray";
}

function getCollapsedGroups() {
  try {
    return JSON.parse(localStorage.getItem(GROUP_COLLAPSE_KEY)) || {};
  } catch {
    return {};
  }
}

function saveCollapsedGroups(data) {
  localStorage.setItem(GROUP_COLLAPSE_KEY, JSON.stringify(data));
}

function groupKey(artistId, channelId) {
  return `${artistId}||${channelId}`;
}

function toggleChannelGroup(key) {
  const collapsed = getCollapsedGroups();
  collapsed[key] = !collapsed[key];
  saveCollapsedGroups(collapsed);
  renderChannelOrders();
}

function buyerOrdersForChannel(channelOrderId) {
  return db.buyerOrders.filter(order => order.channelOrderId === channelOrderId);
}

function renderBuyerMiniList(channelOrderId) {
  const orders = buyerOrdersForChannel(channelOrderId);

  if (orders.length === 0) {
    return `<div class="buyer-mini-list"><p class="muted">尚無購買人登記</p></div>`;
  }

  const sorted = [...orders].sort((a, b) => {
    return compareDisplayNames(nameOf("buyers", a.buyerId), nameOf("buyers", b.buyerId));
  });

  return `
    <div class="buyer-mini-list">
      <strong>購買人名單</strong>
      ${sorted.map(order => `
      <div class="buyer-mini-item">
          <div class="buyer-mini-name">${order.buyerNeedsConfirmation ? "⚠️ " : ""}${escapeHtml(nameOf("buyers", order.buyerId))}</div>
          <div>${order.qty} 張</div>
          <button class="pay-toggle ${order.paid ? "primary-btn" : "danger-btn"}" onclick="togglePaid('${order.id}')">
            ${order.paid ? "✅" : "❌"}
          </button>
          <div>${renderDeliveryChecklist(order, true)}</div>
        </div>
      `).join("")}
    </div>
  `;
}

function renderSingleChannelOrderCard(order, compact = false) {
  const info = channelOrderShort(order);
  const used = registeredQty(order.id);
  const remain = order.totalQty - used;

  return `
    <div class="order-card ${compact ? "compact-order-card" : ""}">
      <div class="order-title">📦 ${escapeHtml(info.batch)}</div>
      <div class="order-subtitle">
        💿 ${escapeHtml(info.type)}｜📚 ${escapeHtml(info.version)}<br>
        📅 ${escapeHtml(info.date)} ${escapeHtml(info.time)}
      </div>

      <button class="status-toggle ${statusClass(order.status)}-btn" onclick="cycleChannelStatus('${order.id}')">
        ${escapeHtml(order.status)}
      </button>

      <div class="stats-row">
        <div class="mini-stat"><strong>${order.totalQty}</strong><span>總下單</span></div>
        <div class="mini-stat"><strong>${used}</strong><span>已登記</span></div>
        <div class="mini-stat"><strong>${remain}</strong><span>剩餘</span></div>
      </div>

      ${remain < 0 ? `<p class="warning">⚠️ 登記數量已超過總下單數</p>` : ""}
      ${order.note ? `<p class="muted">備註：${escapeHtml(order.note)}</p>` : ""}
      ${renderMarketUrlButton(order)}
      ${renderQuickDateButtons(order)}

      ${renderBuyerMiniList(order.id)}

      <div class="button-row">
        <button class="secondary-btn" onclick="promptBulkUpdateChannelAmounts('${order.id}')">💰 批量改金額</button>
        <button class="secondary-btn" onclick="openChannelOrderForm('${order.id}')">編輯</button>
        <button class="danger-btn" onclick="deleteChannelOrder('${order.id}')">刪除</button>
      </div>
    </div>
  `;
}

function getChannelTreeCollapsed() {
  try {
    return JSON.parse(localStorage.getItem(CHANNEL_TREE_COLLAPSE_KEY)) || {};
  } catch {
    return {};
  }
}

function saveChannelTreeCollapsed(data) {
  localStorage.setItem(CHANNEL_TREE_COLLAPSE_KEY, JSON.stringify(data));
}

function channelTreeKey(...parts) {
  return parts.map(part => encodeURIComponent(String(part || "unknown")).replace(/'/g, "%27").replace(/\"/g, "%22")).join("||");
}

function isChannelTreeCollapsed(collapsed, key, forceExpanded = false) {
  if (forceExpanded) return false;
  return Object.prototype.hasOwnProperty.call(collapsed, key) ? Boolean(collapsed[key]) : true;
}

function toggleChannelTreeNode(key) {
  const collapsed = getChannelTreeCollapsed();
  collapsed[key] = !isChannelTreeCollapsed(collapsed, key);
  saveChannelTreeCollapsed(collapsed);
  renderChannelOrders();
}

function channelTreeSummary(orders) {
  const totalQty = orders.reduce((sum, order) => sum + Number(order.totalQty || 0), 0);
  const registered = orders.reduce((sum, order) => sum + registeredQty(order.id), 0);
  return { count: orders.length, totalQty, registered, remain: totalQty - registered };
}

function groupChannelOrdersForTree(orders) {
  const artists = new Map();
  orders.forEach(order => {
    if (!artists.has(order.artistId)) {
      artists.set(order.artistId, { id: order.artistId, name: nameOf("artists", order.artistId), orders: [], channels: new Map() });
    }
    const artist = artists.get(order.artistId);
    artist.orders.push(order);

    if (!artist.channels.has(order.channelId)) {
      artist.channels.set(order.channelId, { id: order.channelId, name: channelDisplayName(order.channelId), orders: [], batches: new Map() });
    }
    const channel = artist.channels.get(order.channelId);
    channel.orders.push(order);

    const batchName = order.batch || "未分類批次";
    const batchKey = normalizeText(batchName) || "unbatched";
    if (!channel.batches.has(batchKey)) {
      channel.batches.set(batchKey, { id: batchKey, name: batchName, orders: [] });
    }
    channel.batches.get(batchKey).orders.push(order);
  });

  return [...artists.values()].sort((a, b) => compareDisplayNames(a.name, b.name));
}

function renderChannelTreeHeader(key, levelClass, icon, title, orders, collapsed, forceExpanded) {
  const summary = channelTreeSummary(orders);
  const isCollapsed = isChannelTreeCollapsed(collapsed, key, forceExpanded);
  return `
    <button class="tree-node-header ${levelClass}" onclick="toggleChannelTreeNode('${escapeAttr(key)}')">
      <span class="tree-node-title">${isCollapsed ? "▶" : "▼"} ${icon} ${escapeHtml(title)}</span>
      <span class="tree-node-count">${summary.count} 筆｜剩餘 ${summary.remain}</span>
    </button>
  `;
}

function renderChannelTree(orders, forceExpanded = false) {
  const collapsed = getChannelTreeCollapsed();
  const artists = groupChannelOrdersForTree(orders);
  return `
    <div class="channel-tree">
      ${artists.map(artist => {
        const artistKey = channelTreeKey("artist", artist.id);
        const artistCollapsed = isChannelTreeCollapsed(collapsed, artistKey, forceExpanded);
        return `
          <div class="tree-node">
            ${renderChannelTreeHeader(artistKey, "", "🎤", artist.name, artist.orders, collapsed, forceExpanded)}
            ${artistCollapsed ? "" : `<div class="tree-node-body">
              ${[...artist.channels.values()].sort((a, b) => compareDisplayNames(a.name, b.name)).map(channel => {
                const channelKey = channelTreeKey("artist", artist.id, "channel", channel.id);
                const channelCollapsed = isChannelTreeCollapsed(collapsed, channelKey, forceExpanded);
                return `<div class="tree-node tree-level-artist">
                  ${renderChannelTreeHeader(channelKey, "tree-level-artist-header", "🏪", channel.name, channel.orders, collapsed, forceExpanded)}
                  ${channelCollapsed ? "" : `<div class="tree-node-body">
                    ${[...channel.batches.values()].sort((a, b) => compareDisplayNames(a.name, b.name)).map(batch => {
                      const batchKey = channelTreeKey("artist", artist.id, "channel", channel.id, "batch", batch.id);
                      const batchCollapsed = isChannelTreeCollapsed(collapsed, batchKey, forceExpanded);
                      return `<div class="tree-node tree-level-channel">
                        ${renderChannelTreeHeader(batchKey, "tree-level-channel-header", "📦", batch.name, batch.orders, collapsed, forceExpanded)}
                        ${batchCollapsed ? "" : `<div class="tree-node-body tree-order-wrap">
                          ${[...batch.orders].sort((a, b) => compareDisplayNames(channelOrderLabel(a), channelOrderLabel(b))).map(order => renderSingleChannelOrderCard(order, true)).join("")}
                        </div>`}
                      </div>`;
                    }).join("")}
                  </div>`}
                </div>`;
              }).join("")}
            </div>`}
          </div>
        `;
      }).join("")}
    </div>
  `;
}

function renderChannelOrders() {
  const box = document.getElementById("channelOrderList");
  const q = document.getElementById("channelOrderSearch")?.value.trim() || "";
  if (!box) return;

  const filtered = db.channelOrders
    .filter(order => !selectedChannelArtistId || order.artistId === selectedChannelArtistId)
    .filter(order => includesText(channelOrderSearchText(order), q))
    .sort((a, b) => compareDisplayNames(channelOrderLabel(a), channelOrderLabel(b)));

  if (filtered.length === 0) {
    box.innerHTML = `<div class="card"><p class="muted">尚無通路訂單</p></div>`;
    return;
  }

  box.innerHTML = renderChannelTree(filtered, Boolean(q));
}


function getRecentChannelOrderIds() {
  try {
    return JSON.parse(localStorage.getItem(RECENT_CHANNEL_ORDERS_KEY)) || [];
  } catch {
    return [];
  }
}

function saveRecentChannelOrder(id) {
  if (!id) return;
  const order = byId("channelOrders", id);
  if (!order) return;

  const ids = getRecentChannelOrderIds().filter(itemId => itemId !== id);
  ids.unshift(id);
  localStorage.setItem(RECENT_CHANNEL_ORDERS_KEY, JSON.stringify(ids.slice(0, 8)));
}

function getLastChannelOrder() {
  const ids = getRecentChannelOrderIds();
  for (const id of ids) {
    const order = byId("channelOrders", id);
    if (order) return order;
  }
  return null;
}

function channelOrderSearchText(order) {
  if (!order) return "";
  const info = channelOrderShort(order);
  return [
    channelOrderLabel(order),
    info.artist,
    info.channel,
    info.type,
    info.batch,
    order.marketUrl || "",
    info.orderPeriod,
    info.date,
    info.time,
    order.status,
    order.note
  ].join(" ");
}

function scoreChannelOrder(order, query) {
  const q = normalizeText(query);
  if (!q) return 0;

  const label = normalizeText(channelOrderLabel(order));
  const text = normalizeText(channelOrderSearchText(order));

  if (label === q) return 100;
  if (label.startsWith(q)) return 80;
  if (label.includes(q)) return 60;
  if (text.includes(q)) return 40;

  const parts = q.split(" ").filter(Boolean);
  if (parts.length && parts.every(part => text.includes(part))) return 30;
  return 0;
}

function channelOrderSuggestionHtml(order, tag = "") {
  const used = registeredQty(order.id);
  const remain = Number(order.totalQty) - used;
  const tagHtml = tag ? `<span class="badge blue">${escapeHtml(tag)}</span>` : "";

  return `
    <div class="suggestion-item" onclick="selectChannelOrder('${order.id}')">
      <div class="suggestion-primary">${tagHtml}${escapeHtml(channelOrderLabel(order))}</div>
      <div class="suggestion-secondary">總 ${order.totalQty}｜已登記 ${used}｜剩餘 ${remain}｜${escapeHtml(order.status)}</div>
    </div>
  `;
}


let quickAddRowCounter = 0;
let quickPriceRuleCounter = 0;
let quickChannelGroupCounter = 0;

function getAvailableChannelOrders(selectedId = "") {
  return db.channelOrders
    .filter(order => order.id === selectedId || Number(order.totalQty) > registeredQty(order.id))
    .sort((a, b) => compareDisplayNames(channelOrderLabel(a), channelOrderLabel(b)));
}

function quickChannelOrderOptions(selectedId = "") {
  const orders = getAvailableChannelOrders(selectedId);
  if (orders.length === 0) return `<option value="">目前沒有未登記完成的通路訂單</option>`;
  return orders.map(order => {
    const remain = Number(order.totalQty) - registeredQty(order.id);
    return `<option value="${order.id}" ${order.id === selectedId ? "selected" : ""}>${escapeHtml(channelOrderLabel(order))}｜剩餘 ${remain}</option>`;
  }).join("");
}

function addQuickPriceRule(groupId, qty = "", amount = "") {
  const box = document.getElementById(`quickPriceRules_${groupId}`);
  if (!box) return;
  quickPriceRuleCounter += 1;
  const id = `qpr_${quickPriceRuleCounter}`;
  box.insertAdjacentHTML("beforeend", `
    <div class="quick-price-rule" data-price-rule-id="${id}">
      <label>數量<input class="quick-price-qty" type="number" min="1" step="1" value="${escapeAttr(qty)}" placeholder="例如 1" oninput="saveAndApplyQuickPriceRules('${groupId}')"></label>
      <span>＝</span>
      <label>金額<input class="quick-price-amount" type="number" min="0" step="1" value="${escapeAttr(amount)}" placeholder="例如 200" oninput="saveAndApplyQuickPriceRules('${groupId}')"></label>
      <button class="quick-price-remove" onclick="removeQuickPriceRule('${groupId}','${id}')">✕</button>
    </div>
  `);
}

function removeQuickPriceRule(groupId, id) {
  document.querySelector(`[data-price-rule-id="${id}"]`)?.remove();
  saveAndApplyQuickPriceRules(groupId);
}

function getQuickPriceRulesFromForm(groupId) {
  if (!groupId) return [];
  return [...document.querySelectorAll(`#quickPriceRules_${groupId} .quick-price-rule`)].map(row => {
    const qtyText = row.querySelector(".quick-price-qty")?.value ?? "";
    const amountText = row.querySelector(".quick-price-amount")?.value ?? "";
    if (qtyText === "" || amountText === "") return null;
    return { qty: Number(qtyText), amount: Number(amountText) };
  }).filter(rule => rule && Number.isInteger(rule.qty) && rule.qty > 0 && Number.isFinite(rule.amount) && rule.amount >= 0);
}

function saveAndApplyQuickPriceRules(groupId) {
  document.querySelectorAll(`.quick-add-row[data-group-id="${groupId}"]`).forEach(row => applyQuickPriceForRow(row.dataset.rowId));
}

function quickPriceForQty(qty, groupId = "") {
  return getQuickPriceRulesFromForm(groupId).find(rule => rule.qty === Number(qty))?.amount;
}

function applyQuickPriceForRow(rowId) {
  const qty = Number(document.getElementById(`quickQty_${rowId}`)?.value || 0);
  const groupId = document.querySelector(`.quick-add-row[data-row-id="${rowId}"]`)?.dataset.groupId || "";
  const amount = quickPriceForQty(qty, groupId);
  const input = document.getElementById(`quickAmount_${rowId}`);
  if (input && amount !== undefined) input.value = amount;
}

function stepQuickAddQty(rowId, delta) {
  const input = document.getElementById(`quickQty_${rowId}`);
  if (!input) return;
  input.value = Math.max(1, Number(input.value || 1) + Number(delta || 0));
  applyQuickPriceForRow(rowId);
}

function openQuickAddForm() {
  const availableOrders = getAvailableChannelOrders();
  if (availableOrders.length === 0) {
    alert("目前沒有尚未登記完成的通路訂單");
    return;
  }

  const lastChannelOrder = getLastChannelOrder();
  const defaultChannelOrder = availableOrders.find(order => order.id === lastChannelOrder?.id) || availableOrders[0];

  openModal("快速新增購買人訂單", `
    <div class="quick-add-tabs">
      <button id="quickModeSameChannel" class="quick-add-tab active" onclick="setQuickAddMode('sameChannel')">多人同通路</button>
      <button id="quickModeSameBuyer" class="quick-add-tab" onclick="setQuickAddMode('sameBuyer')">同一人多通路</button>
    </div>

    <div class="quick-entry-tabs">
      <button id="quickEntryFields" class="quick-entry-tab active" onclick="setQuickAddEntryMode('fields')">欄位新增</button>
      <button id="quickEntryPaste" class="quick-entry-tab" onclick="setQuickAddEntryMode('paste')">文字貼上</button>
    </div>

    <input type="hidden" id="quickAddMode" value="sameChannel">
    <input type="hidden" id="quickEntryMode" value="fields">

    <div id="quickSameChannelFields">
      <div id="quickSameChannelGroups" class="quick-channel-groups"></div>
      <button class="secondary-btn quick-channel-group-add" onclick="addQuickChannelGroup()">＋ 再新增一筆不同通路訂單</button>
    </div>

    <div id="quickSameBuyerFields" style="display:none;">
      <div class="form-field">
        <label>購買人</label>
        <input id="quickBuyerName" placeholder="輸入或選擇購買人" oninput="handleQuickCommonBuyerInput()" onfocus="renderQuickCommonBuyerSuggestions()">
        <input type="hidden" id="quickBuyerId" value="">
        <div id="quickBuyerSuggestionBox" class="suggestion-box"></div>
      </div>

      <div class="quick-field-entry">
        <div class="quick-add-grid-head"><span>通路訂單</span><span>數量</span><span>金額</span><span>備註</span><span></span></div>
        <div id="quickSameBuyerRows" class="quick-add-rows"></div>
        <button class="secondary-btn quick-add-row-button" onclick="addQuickAddRow('sameBuyer')">＋ 新增一列</button>
      </div>

      <div class="quick-paste-entry" style="display:none;">
        <div class="form-field">
          <label>貼上通路清單</label>
          <textarea id="quickRouteText" placeholder="JJ 2 $1800 # 指定B版&#10;MS 1 $900"></textarea>
          <p class="muted">每行：通路關鍵字 數量 $金額 # 備註。金額與備註可省略。</p>
        </div>
      </div>
    </div>

    <div class="quick-add-actions">
      <button class="secondary-btn" onclick="previewQuickAdd()">預覽</button>
      <button class="primary-btn" onclick="createQuickAddOrders()">一鍵建立（預設已付款）</button>
      <button id="quickCreateContinueButton" class="green-btn" onclick="createQuickAddOrders(true)">建立後繼續下一批</button>
    </div>
    <div id="quickAddPreview"></div>
  `);

  addQuickChannelGroup(defaultChannelOrder.id);
  addQuickAddRow("sameBuyer");
}

function quickChannelGroupHtml(groupId, selectedChannelOrderId = "") {
  const selectedOrder = byId("channelOrders", selectedChannelOrderId) || getAvailableChannelOrders()[0];
  return `
    <section class="quick-channel-group" data-group-id="${groupId}">
      <div class="quick-channel-group-heading">
        <strong class="quick-channel-group-title">通路訂單</strong>
        <button class="quick-channel-group-remove" onclick="removeQuickChannelGroup('${groupId}')">刪除此通路</button>
      </div>

      <div class="form-field">
        <label>對應通路訂單</label>
        <select id="quickChannelOrderId_${groupId}" onchange="handleQuickChannelSelect(this.value,'${groupId}')">
          ${quickChannelOrderOptions(selectedOrder?.id || "")}
        </select>
        <p class="muted">只顯示仍有剩餘數量、尚未登記完成的訂單。</p>
      </div>

      <details class="quick-price-panel" open>
        <summary>這筆通路的數量／金額設定</summary>
        <p class="muted">只套用在這個通路區塊，例如 1＝200、2＝350。</p>
        <div id="quickPriceRules_${groupId}"></div>
        <button class="secondary-btn" onclick="addQuickPriceRule('${groupId}')">＋ 新增價格規則</button>
      </details>

      <div class="quick-add-date-panel">
        <strong>這批訂單日期</strong>
        <div class="quick-date-grid">
          <label>購買日期（一至兩筆）
            <input id="quickPurchaseDates_${groupId}" placeholder="例如 0812 0815" value="${escapeAttr(monthDayRangeFromDates(selectedOrder?.orderStartDate, selectedOrder?.orderEndDate))}">
          </label>
          <label>簽售日期
            <input id="quickFansignDate_${groupId}" inputmode="numeric" placeholder="例如 0820" value="${escapeAttr(monthDayFromDate(selectedOrder?.fansignDate))}">
          </label>
        </div>
      </div>

      <div class="quick-field-entry">
        <div class="quick-add-grid-head"><span>購買人</span><span>數量</span><span>金額</span><span>備註</span><span></span></div>
        <div id="quickSameChannelRows_${groupId}" class="quick-add-rows"></div>
        <button class="secondary-btn quick-add-row-button" onclick="addQuickAddRow('sameChannel','${groupId}')">＋ 新增購買人</button>
      </div>

      <div class="quick-paste-entry" style="display:none;">
        <div class="form-field">
          <label>貼上名單</label>
          <textarea id="quickListText_${groupId}" placeholder="小美 2 $1800 # 合併寄送&#10;阿凱 1 $900"></textarea>
          <p class="muted">每行：姓名 數量 $金額 # 備註。金額與備註可省略。</p>
        </div>
      </div>
    </section>
  `;
}

function addQuickChannelGroup(selectedChannelOrderId = "") {
  const container = document.getElementById("quickSameChannelGroups");
  if (!container) return;
  const usedChannelOrderIds = new Set([...container.querySelectorAll(".quick-channel-group select")].map(select => select.value).filter(Boolean));
  const nextChannelOrder = getAvailableChannelOrders().find(order => !usedChannelOrderIds.has(order.id)) || getAvailableChannelOrders()[0];
  const initialChannelOrderId = selectedChannelOrderId || nextChannelOrder?.id || "";
  quickChannelGroupCounter += 1;
  const groupId = `qcg_${quickChannelGroupCounter}`;
  container.insertAdjacentHTML("beforeend", quickChannelGroupHtml(groupId, initialChannelOrderId));
  addQuickPriceRule(groupId, 1, "");
  addQuickAddRow("sameChannel", groupId);
  refreshQuickChannelGroupLabels();
  const entryMode = document.getElementById("quickEntryMode")?.value || "fields";
  container.lastElementChild.querySelectorAll(".quick-field-entry").forEach(item => item.style.display = entryMode === "fields" ? "" : "none");
  container.lastElementChild.querySelectorAll(".quick-paste-entry").forEach(item => item.style.display = entryMode === "paste" ? "" : "none");
}

function removeQuickChannelGroup(groupId) {
  const groups = document.querySelectorAll("#quickSameChannelGroups .quick-channel-group");
  if (groups.length <= 1) return alert("至少需要保留一筆通路訂單");
  document.querySelector(`.quick-channel-group[data-group-id="${groupId}"]`)?.remove();
  refreshQuickChannelGroupLabels();
  const preview = document.getElementById("quickAddPreview");
  if (preview) preview.innerHTML = "";
}

function refreshQuickChannelGroupLabels() {
  const groups = [...document.querySelectorAll("#quickSameChannelGroups .quick-channel-group")];
  groups.forEach((group, index) => {
    const title = group.querySelector(".quick-channel-group-title");
    const removeButton = group.querySelector(".quick-channel-group-remove");
    if (title) title.textContent = `通路訂單 ${index + 1}`;
    if (removeButton) removeButton.style.display = groups.length > 1 ? "" : "none";
  });
}

function setQuickAddMode(mode) {
  document.getElementById("quickAddMode").value = mode;
  document.getElementById("quickModeSameChannel").classList.toggle("active", mode === "sameChannel");
  document.getElementById("quickModeSameBuyer").classList.toggle("active", mode === "sameBuyer");
  document.getElementById("quickSameChannelFields").style.display = mode === "sameChannel" ? "" : "none";
  document.getElementById("quickSameBuyerFields").style.display = mode === "sameBuyer" ? "" : "none";
  const continueButton = document.getElementById("quickCreateContinueButton");
  if (continueButton) continueButton.style.display = mode === "sameChannel" ? "" : "none";
  continueButton?.parentElement?.classList.toggle("quick-add-actions-two", mode !== "sameChannel");
  document.getElementById("quickAddPreview").innerHTML = "";
  if (mode === "sameBuyer") renderQuickCommonBuyerSuggestions();
}

function handleQuickChannelSelect(channelOrderId, groupId = "") {
  saveRecentChannelOrder(channelOrderId);
  const order = byId("channelOrders", channelOrderId);
  const purchaseInput = document.getElementById(groupId ? `quickPurchaseDates_${groupId}` : "quickPurchaseDates");
  const fansignInput = document.getElementById(groupId ? `quickFansignDate_${groupId}` : "quickFansignDate");
  if (purchaseInput) purchaseInput.value = order ? monthDayRangeFromDates(order.orderStartDate, order.orderEndDate) : "";
  if (fansignInput) fansignInput.value = order ? monthDayFromDate(order.fansignDate) : "";
}

function applyQuickAddChannelDates() {
  if (document.getElementById("quickAddMode")?.value !== "sameChannel") return true;
  const groups = [...document.querySelectorAll("#quickSameChannelGroups .quick-channel-group")];
  for (const group of groups) {
    const groupId = group.dataset.groupId;
    const channelOrderId = document.getElementById(`quickChannelOrderId_${groupId}`)?.value || "";
    const order = byId("channelOrders", channelOrderId);
    if (!order) return false;

    const purchaseRaw = document.getElementById(`quickPurchaseDates_${groupId}`)?.value.trim() || "";
    const fansignRaw = document.getElementById(`quickFansignDate_${groupId}`)?.value.trim() || "";
    const purchaseDates = currentYearDatesFromMonthDayList(purchaseRaw);
    const fansignDate = currentYearDateFromMonthDay(fansignRaw);
    if ((purchaseRaw && !purchaseDates) || (fansignRaw && !fansignDate)) {
      alert("日期格式不正確；購買日期請輸入例如 0812 0815，簽售日期請輸入例如 0820");
      return false;
    }

    if (purchaseRaw) {
      order.orderStartDate = purchaseDates[0] || "";
      order.orderEndDate = purchaseDates[1] || "";
    }
    if (fansignRaw) order.fansignDate = fansignDate;
    if (purchaseRaw || fansignRaw) order.updatedAt = now();
  }
  return true;
}

function setQuickAddEntryMode(mode) {
  document.getElementById("quickEntryMode").value = mode;
  document.getElementById("quickEntryFields").classList.toggle("active", mode === "fields");
  document.getElementById("quickEntryPaste").classList.toggle("active", mode === "paste");
  document.querySelectorAll(".quick-field-entry").forEach(item => item.style.display = mode === "fields" ? "" : "none");
  document.querySelectorAll(".quick-paste-entry").forEach(item => item.style.display = mode === "paste" ? "" : "none");
  document.getElementById("quickAddPreview").innerHTML = "";
}

function quickAddRowHtml(mode, rowId, groupId = "") {
  const primaryCell = mode === "sameChannel"
    ? `<div class="quick-add-cell quick-add-primary-cell"><span class="quick-add-cell-label">購買人</span><input id="quickBuyer_${rowId}" placeholder="輸入或選擇購買人" oninput="handleQuickBuyerInput('${rowId}')" onfocus="renderQuickBuyerSuggestions('${rowId}')" onkeydown="handleQuickAddEnter(event)"><input type="hidden" id="quickBuyerId_${rowId}" value=""><div id="quickBuyerSuggestions_${rowId}" class="suggestion-box quick-row-suggestions"></div></div>`
    : `<div class="quick-add-cell quick-add-primary-cell"><span class="quick-add-cell-label">通路訂單</span><select id="quickChannelId_${rowId}" onchange="saveRecentChannelOrder(this.value)">${quickChannelOrderOptions()}</select></div>`;

  return `
    <div class="quick-add-row" data-row-id="${rowId}" data-mode="${mode}" data-group-id="${groupId}">
      ${primaryCell}
      <div class="quick-add-cell"><span class="quick-add-cell-label">數量</span><div class="qty-stepper"><button onclick="stepQuickAddQty('${rowId}',-1)">−</button><input id="quickQty_${rowId}" type="number" min="1" step="1" value="1" inputmode="numeric" oninput="applyQuickPriceForRow('${rowId}')" onkeydown="handleQuickAddEnter(event)"><button onclick="stepQuickAddQty('${rowId}',1)">＋</button></div></div>
      <div class="quick-add-cell"><span class="quick-add-cell-label">金額</span><input id="quickAmount_${rowId}" type="number" min="0" step="1" placeholder="0" inputmode="decimal" onkeydown="handleQuickAddEnter(event)"></div>
      <div class="quick-add-cell quick-add-note-cell"><span class="quick-add-cell-label">備註</span><input id="quickNote_${rowId}" placeholder="可不填" onkeydown="handleQuickAddEnter(event)"></div>
      <button class="quick-add-remove-btn" title="刪除這一列" onclick="removeQuickAddRow('${rowId}')">✕</button>
    </div>
  `;
}

function addQuickAddRow(mode, groupId = "") {
  const container = document.getElementById(mode === "sameBuyer" ? "quickSameBuyerRows" : `quickSameChannelRows_${groupId}`);
  if (!container) return;
  quickAddRowCounter += 1;
  const rowId = `qa_${quickAddRowCounter}`;
  container.insertAdjacentHTML("beforeend", quickAddRowHtml(mode, rowId, groupId));
  applyQuickPriceForRow(rowId);
}

function removeQuickAddRow(rowId) {
  document.querySelector(`.quick-add-row[data-row-id="${rowId}"]`)?.remove();
  document.getElementById("quickAddPreview").innerHTML = "";
}

function handleQuickAddEnter(event) {
  if (event.key !== "Enter" || event.isComposing) return;
  event.preventDefault();

  const row = event.target.closest(".quick-add-row");
  if (!row) return;
  const inputs = [...row.querySelectorAll("input:not([type='hidden'])")];
  const currentIndex = inputs.indexOf(event.target);
  if (currentIndex >= 0 && currentIndex < inputs.length - 1) {
    inputs[currentIndex + 1].focus();
    return;
  }

  const container = row.parentElement;
  const rows = [...container.querySelectorAll(".quick-add-row")];
  const rowIndex = rows.indexOf(row);
  if (rowIndex < rows.length - 1) {
    rows[rowIndex + 1].querySelector("input:not([type='hidden'])")?.focus();
    return;
  }

  addQuickAddRow(row.dataset.mode, row.dataset.groupId || "");
  container.lastElementChild?.querySelector("input:not([type='hidden'])")?.focus();
}

function renderQuickBuyerPicker(inputId, hiddenId, boxId) {
  const input = document.getElementById(inputId);
  const box = document.getElementById(boxId);
  if (!input || !box) return;

  const q = input.value.trim();
  const matched = db.buyers
    .filter(buyer => includesText(buyer.name, q))
    .sort((a, b) => compareDisplayNames(a.name, b.name));
  let html = matched.map(buyer => `<div class="suggestion-item" onclick="selectQuickBuyer('${inputId}','${hiddenId}','${boxId}','${jsString(buyer.name)}','${buyer.id}')"><div class="suggestion-primary">${escapeHtml(buyer.name)}</div></div>`).join("");

  if (q && !db.buyers.some(buyer => sameText(buyer.name, q))) {
    html += `<div class="suggestion-item" onclick="selectQuickBuyer('${inputId}','${hiddenId}','${boxId}','${jsString(q)}','__new__')"><div class="suggestion-primary">＋ 使用「${escapeHtml(q)}」</div></div>`;
  }

  box.innerHTML = html || `<div class="suggestion-item"><div class="suggestion-secondary">尚無購買人，可直接輸入新名字</div></div>`;
}

function renderQuickBuyerSuggestions(rowId) {
  renderQuickBuyerPicker(`quickBuyer_${rowId}`, `quickBuyerId_${rowId}`, `quickBuyerSuggestions_${rowId}`);
}

function renderQuickCommonBuyerSuggestions() {
  renderQuickBuyerPicker("quickBuyerName", "quickBuyerId", "quickBuyerSuggestionBox");
}

function handleQuickBuyerInput(rowId) {
  const hidden = document.getElementById(`quickBuyerId_${rowId}`);
  if (hidden) hidden.value = "";
  renderQuickBuyerSuggestions(rowId);
}

function handleQuickCommonBuyerInput() {
  const hidden = document.getElementById("quickBuyerId");
  if (hidden) hidden.value = "";
  renderQuickCommonBuyerSuggestions();
}

function selectQuickBuyer(inputId, hiddenId, boxId, name, buyerId = "") {
  const input = document.getElementById(inputId);
  const hidden = document.getElementById(hiddenId);
  const box = document.getElementById(boxId);
  if (input) input.value = name;
  if (hidden) hidden.value = buyerId;
  if (box) box.innerHTML = "";
}

function renderQuickChannelPicker(inputId, hiddenId, boxId) {
  const input = document.getElementById(inputId);
  const hidden = document.getElementById(hiddenId);
  const box = document.getElementById(boxId);
  if (!input || !hidden || !box) return;

  const q = input.value.trim();
  const selected = byId("channelOrders", hidden.value);
  if (q && selected && !sameText(channelOrderLabel(selected), q)) hidden.value = "";

  const recentIds = getRecentChannelOrderIds();
  const orders = !q
    ? recentIds.map(id => byId("channelOrders", id)).filter(Boolean).slice(0, 8)
    : db.channelOrders.map(order => ({ order, score: scoreChannelOrder(order, q) })).filter(item => item.score > 0).sort((a, b) => b.score - a.score).slice(0, 12).map(item => item.order);

  if (orders.length === 0) {
    box.innerHTML = `<div class="suggestion-item"><div class="suggestion-secondary">${q ? "找不到通路訂單" : "開始輸入即可搜尋通路訂單"}</div></div>`;
    return;
  }

  box.innerHTML = orders.map(order => {
    const used = registeredQty(order.id);
    const remain = Number(order.totalQty) - used;
    const tag = recentIds.includes(order.id) ? `<span class="badge blue">最近</span>` : "";
    return `<div class="suggestion-item" onclick="selectQuickChannelPicker('${inputId}','${hiddenId}','${boxId}','${order.id}')"><div class="suggestion-primary">${tag}${escapeHtml(channelOrderLabel(order))}</div><div class="suggestion-secondary">總 ${order.totalQty}｜已登記 ${used}｜剩餘 ${remain}</div></div>`;
  }).join("");
}

function selectQuickChannelPicker(inputId, hiddenId, boxId, orderId) {
  const order = byId("channelOrders", orderId);
  if (!order) return;
  const input = document.getElementById(inputId);
  const hidden = document.getElementById(hiddenId);
  const box = document.getElementById(boxId);
  if (input) input.value = channelOrderLabel(order);
  if (hidden) hidden.value = order.id;
  if (box) box.innerHTML = "";
  if (hiddenId === "quickChannelOrderId") {
    const hint = document.getElementById("quickSelectedChannelHint");
    if (hint) hint.innerHTML = "目前選擇：" + escapeHtml(channelOrderLabel(order));
  }
  saveRecentChannelOrder(order.id);
}

function renderQuickRowChannelSuggestions(rowId) {
  renderQuickChannelPicker(`quickChannel_${rowId}`, `quickChannelId_${rowId}`, `quickChannelSuggestions_${rowId}`);
}

function handleQuickMainChannelInput() {
  const hidden = document.getElementById("quickChannelOrderId");
  const hint = document.getElementById("quickSelectedChannelHint");
  if (hidden) hidden.value = "";
  if (hint) hint.textContent = "尚未選擇通路訂單";
  renderQuickChannelSuggestions();
}

function handleQuickRowChannelInput(rowId) {
  const hidden = document.getElementById(`quickChannelId_${rowId}`);
  if (hidden) hidden.value = "";
  renderQuickRowChannelSuggestions(rowId);
}

function parseQtyAndNote(line) {
  const [mainRaw, ...noteParts] = String(line || "").split("#");
  const note = noteParts.join("#").trim();
  let main = mainRaw.trim();
  if (!main) return null;

  let amount = 0;
  const amountMatch = main.match(/(?:NT\$|TWD\s*|[$＄])\s*([\d,]+(?:\.\d+)?)/i);
  if (amountMatch) {
    amount = Number(amountMatch[1].replace(/,/g, ""));
    main = main.replace(amountMatch[0], " ").trim();
  }

  main = main.replace(/＋/g, "+").replace(/張/g, "").replace(/[xX＊*]/g, " x ");
  const plusMatch = main.match(/^(.+?)\s*\+\s*(\d+)$/);
  if (plusMatch) return { name: plusMatch[1].trim(), qty: Number(plusMatch[2]), amount, note };
  const xMatch = main.match(/^(.+?)\s+x\s+(\d+)$/i);
  if (xMatch) return { name: xMatch[1].trim(), qty: Number(xMatch[2]), amount, note };

  const parts = main.split(/\s+/).filter(Boolean);
  const last = parts[parts.length - 1];
  if (/^\d+$/.test(last)) {
    parts.pop();
    return { name: parts.join(" ").trim(), qty: Number(last), amount, note };
  }
  return { name: main.trim(), qty: 1, amount, note };
}

function findBestChannelOrder(keyword) {
  const q = normalizeText(keyword);
  if (!q) return null;

  const scored = getAvailableChannelOrders()
    .map(order => {
      const label = channelOrderLabel(order);
      const channel = nameOf("channels", order.channelId);
      const alias = aliasOf("channels", order.channelId);
      const artist = nameOf("artists", order.artistId);
      const batch = order.batch || "";
      const type = nameOf("albumTypes", order.albumTypeId);
      const text = `${label} ${channel} ${alias} ${artist} ${batch} ${type}`;
      let score = 0;
      if (normalizeText(channel) === q) score += 100;
      if (normalizeText(alias) === q) score += 120;
      if (normalizeText(batch) === q) score += 60;
      if (normalizeText(label).includes(q)) score += 30;
      if (normalizeText(text).includes(q)) score += 20;
      return { order, score };
    })
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored[0]?.order || null;
}

function parseQuickAddSameChannel() {
  return [...document.querySelectorAll("#quickSameChannelGroups .quick-channel-group")].flatMap(group => {
    const groupId = group.dataset.groupId;
    const channelOrderId = document.getElementById(`quickChannelOrderId_${groupId}`)?.value || "";
    const channelOrder = byId("channelOrders", channelOrderId);
    const lines = (document.getElementById(`quickListText_${groupId}`)?.value || "").split(/\n+/).map(l => l.trim()).filter(Boolean);
    return lines.map(line => {
      const parsed = parseQtyAndNote(line);
      return {
        buyerName: parsed?.name || "",
        selectedBuyerId: "__new__",
        channelOrderId,
        channelOrder,
        qty: parsed?.qty || 1,
        amount: parsed?.amount || 0,
        note: parsed?.note || "",
        priceGroupId: groupId,
        error: !channelOrder ? "尚未選擇通路訂單" : (!parsed?.name ? "缺少購買人名稱" : "")
      };
    });
  });
}

function parseQuickAddSameBuyer() {
  const buyerName = document.getElementById("quickBuyerName").value.trim();
  const lines = document.getElementById("quickRouteText").value.split(/\n+/).map(l => l.trim()).filter(Boolean);

  return lines.map(line => {
    const parsed = parseQtyAndNote(line);
    const channelOrder = findBestChannelOrder(parsed?.name || "");
    return {
      buyerName,
      selectedBuyerId: "__new__",
      channelOrderId: channelOrder?.id || "",
      channelOrder,
      qty: parsed?.qty || 1,
      amount: parsed?.amount || 0,
      note: parsed?.note || "",
      error: !buyerName && db.buyers.length === 0 ? "缺少購買人名稱" : (!channelOrder ? `找不到通路：${parsed?.name || ""}` : "")
    };
  });
}

function collectQuickAddFieldRows() {
  const mode = document.getElementById("quickAddMode").value;
  const commonBuyerName = document.getElementById("quickBuyerName")?.value.trim() || "";
  const commonBuyerId = document.getElementById("quickBuyerId")?.value || "";
  const actualSelector = mode === "sameBuyer" ? "#quickSameBuyerRows .quick-add-row" : "#quickSameChannelGroups .quick-add-row";

  return [...document.querySelectorAll(actualSelector)].map(row => {
    const rowId = row.dataset.rowId;
    const buyerName = mode === "sameBuyer" ? commonBuyerName : (document.getElementById(`quickBuyer_${rowId}`)?.value.trim() || "");
    const selectedBuyerId = mode === "sameBuyer" ? commonBuyerId : (document.getElementById(`quickBuyerId_${rowId}`)?.value || "");
    const groupId = row.dataset.groupId || "";
    const channelOrderId = mode === "sameBuyer"
      ? (document.getElementById(`quickChannelId_${rowId}`)?.value || "")
      : (document.getElementById(`quickChannelOrderId_${groupId}`)?.value || "");
    const channelOrder = byId("channelOrders", channelOrderId);
    const qtyText = document.getElementById(`quickQty_${rowId}`)?.value ?? "";
    const amountText = document.getElementById(`quickAmount_${rowId}`)?.value ?? "";
    const qty = Number(qtyText);
    const amount = amountText === "" ? 0 : Number(amountText);
    const note = document.getElementById(`quickNote_${rowId}`)?.value.trim() || "";
    const primaryValue = mode === "sameBuyer" ? channelOrderId : buyerName;

    if (!primaryValue && !note && amountText === "" && (qtyText === "" || qtyText === "1")) return null;

    const errors = [];
    if (!buyerName && db.buyers.length === 0) errors.push("缺少購買人");
    if (!channelOrder) errors.push("尚未選擇通路訂單");
    if (!Number.isInteger(qty) || qty < 1) errors.push("數量需為正整數");
    if (!Number.isFinite(amount) || amount < 0) errors.push("金額格式不正確");

    return { buyerName, selectedBuyerId, channelOrderId, channelOrder, qty, amount, note, priceGroupId: groupId, error: errors.join("、") };
  }).filter(Boolean);
}

function annotateQuickAddRows(rows) {
  const requestedByChannel = {};
  rows.forEach(row => {
    if (!row.channelOrderId || row.error) return;
    requestedByChannel[row.channelOrderId] = (requestedByChannel[row.channelOrderId] || 0) + Number(row.qty || 0);
  });

  return rows.map(row => {
    const warnings = [];
    if (!row.error && row.channelOrder) {
      const buyer = db.buyers.find(item => sameText(item.name, row.buyerName));
      const duplicate = buyer && db.buyerOrders.some(order => order.buyerId === buyer.id && order.channelOrderId === row.channelOrderId);
      if (duplicate) warnings.push("已有相同購買人／通路訂單");

      const remain = Number(row.channelOrder.totalQty) - registeredQty(row.channelOrderId);
      if ((requestedByChannel[row.channelOrderId] || 0) > remain) warnings.push(`合計超過剩餘 ${remain} 張`);
    }
    return { ...row, warning: warnings.join("、") };
  });
}

function getQuickAddRows() {
  const mode = document.getElementById("quickAddMode").value;
  const entryMode = document.getElementById("quickEntryMode")?.value || "fields";
  const rows = entryMode === "fields"
    ? collectQuickAddFieldRows()
    : (mode === "sameBuyer" ? parseQuickAddSameBuyer() : parseQuickAddSameChannel());
  const pricedRows = rows.map(row => {
    const ruleAmount = quickPriceForQty(row.qty, row.priceGroupId || "");
    return Number(row.amount || 0) === 0 && ruleAmount !== undefined ? { ...row, amount: ruleAmount } : row;
  });
  return annotateQuickAddRows(pricedRows);
}

function previewQuickAdd() {
  const rows = getQuickAddRows();
  const box = document.getElementById("quickAddPreview");

  if (rows.length === 0) {
    box.innerHTML = `<p class="quick-preview-warning">沒有可解析的資料</p>`;
    return;
  }

  const totalQty = rows.reduce((sum, row) => sum + Number(row.qty || 0), 0);
  const totalAmount = rows.reduce((sum, row) => sum + Number(row.amount || 0), 0);
  box.innerHTML = `
    <p class="muted">共 ${rows.length} 筆｜總數量 ${totalQty}｜總金額 ${money(totalAmount)}｜全部預設已付款</p>
    <div class="quick-preview-scroll">
      <table class="quick-preview-table">
        <thead>
          <tr>
            <th>購買人</th>
            <th>通路訂單</th>
            <th>數量</th>
            <th>金額</th>
            <th>備註</th>
            <th>狀態</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(row => `
            <tr>
              <td>${escapeHtml(row.buyerName)}</td>
              <td>${row.channelOrder ? escapeHtml(channelOrderLabel(row.channelOrder)) : "-"}</td>
              <td>${row.qty}</td>
              <td>${money(row.amount)}</td>
              <td>${escapeHtml(row.note || "")}</td>
              <td class="${row.error ? "quick-preview-warning" : (row.warning ? "quick-preview-notice" : "")}">${escapeHtml(row.error || row.warning || "可建立")}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function createQuickAddOrders(keepOpen = false) {
  const rows = getQuickAddRows();

  if (rows.length === 0) {
    alert("沒有可建立的資料");
    return;
  }

  const errors = rows.filter(row => row.error);
  if (errors.length > 0) {
    previewQuickAdd();
    alert("清單內還有錯誤，請先修正。");
    return;
  }

  if (!applyQuickAddChannelDates()) return;

  const warningRows = rows.filter(row => row.warning);
  if (warningRows.length > 0 && !confirm(`有 ${warningRows.length} 筆提醒（重複訂單或數量超過剩餘），仍要建立嗎？`)) {
    return;
  }

  createBackup("快速新增前自動備份", "manual");

  rows.forEach(row => {
    const resolvedBuyer = resolveBuyerForOrder(row.buyerName, row.selectedBuyerId || "");
    if (!resolvedBuyer) return;
    const buyer = resolvedBuyer.buyer;
    db.buyerOrders.push({
      id: uid("buyerOrder"),
      buyerId: buyer.id,
      channelOrderId: row.channelOrderId,
      qty: Number(row.qty || 1),
      amount: Number(row.amount || 0),
      paid: true,
      buyerNeedsConfirmation: resolvedBuyer.needsConfirmation,
      buyerInputText: resolvedBuyer.inputText,
      marketUrl: "",
      shipped: false,
      delivery: { market: false, ordered: false, packed: false, shipped: false },
      note: row.note || "",
      createdAt: now(),
      updatedAt: now()
    });
    saveRecentChannelOrder(row.channelOrderId);
  });

  const mode = document.getElementById("quickAddMode")?.value || "sameChannel";
  const currentChannelOrderId = document.querySelector("#quickSameChannelGroups .quick-channel-group select")?.value || "";
  saveData();
  renderAll();
  const totalQty = rows.reduce((sum, row) => sum + Number(row.qty || 0), 0);
  const totalAmount = rows.reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const summary = `已建立 ${rows.length} 筆訂單\n總數量：${totalQty}\n總金額：${money(totalAmount)}\n付款狀態：已付款`;

  if (keepOpen && mode === "sameChannel") {
    const availableOrders = getAvailableChannelOrders();
    if (availableOrders.length === 0) {
      closeModal();
      alert(`${summary}\n目前已沒有尚未登記完成的通路訂單。`);
      return;
    }

    const nextOrder = availableOrders.find(order => order.id === currentChannelOrderId) || availableOrders[0];
    const groupBox = document.getElementById("quickSameChannelGroups");
    const preview = document.getElementById("quickAddPreview");
    if (groupBox) groupBox.innerHTML = "";
    if (preview) preview.innerHTML = "";
    addQuickChannelGroup(nextOrder.id);
    alert(`${summary}\n可以繼續建立下一批。`);
    return;
  }

  closeModal();
  alert(summary);
}

function renderQuickChannelSuggestions() {
  renderQuickChannelPicker("quickChannelSearch", "quickChannelOrderId", "quickChannelSuggestionBox");
}

function selectQuickChannelOrder(id) {
  selectQuickChannelPicker("quickChannelSearch", "quickChannelOrderId", "quickChannelSuggestionBox", id);
}

function openBuyerOrderForm(editId = "") {
  if (db.channelOrders.length === 0) {
    alert("請先新增通路訂單");
    return;
  }

  const isEdit = Boolean(editId);
  const order = db.buyerOrders.find(o => o.id === editId) || {};
  const buyerName = order.buyerId ? nameOf("buyers", order.buyerId) : "";
  const lastChannelOrder = getLastChannelOrder();
  const selectedChannelOrder = isEdit
    ? (order.channelOrderId ? byId("channelOrders", order.channelOrderId) : null)
    : lastChannelOrder;

  const channelInputValue = isEdit && selectedChannelOrder ? channelOrderLabel(selectedChannelOrder) : "";
  const selectedHint = selectedChannelOrder
    ? `${isEdit ? "目前選擇" : "已套用最近使用"}：${channelOrderLabel(selectedChannelOrder)}`
    : "尚未選擇通路訂單";

  openModal(editId ? "編輯購買人訂單" : "新增購買人訂單", `
    <div class="form-field">
      <label>購買人</label>
      <input id="boBuyerSearch" placeholder="輸入或選擇購買人" value="${escapeAttr(buyerName)}" oninput="handleBuyerSearchInput()" onfocus="renderBuyerSuggestions()">
      <input type="hidden" id="boBuyerId" value="${escapeAttr(order.buyerId || "")}">
      <div id="buyerSuggestionBox" class="suggestion-box"></div>
      <p class="muted">輸入關鍵字會即時篩選；找不到會自動新增。</p>
    </div>

    <div class="form-field">
      <label>對應通路訂單</label>
      <input id="boChannelSearch" placeholder="搜尋藝人 / 通路 / 批次 / 日期" value="${escapeAttr(channelInputValue)}" oninput="renderChannelOrderSuggestions()" onfocus="renderChannelOrderSuggestions()">
      <input type="hidden" id="boChannelOrderId" value="${selectedChannelOrder ? selectedChannelOrder.id : ""}">
      <div id="channelOrderSuggestionBox" class="suggestion-box"></div>
      <div id="selectedChannelHint" class="selected-hint">${escapeHtml(selectedHint)}</div>
      <p class="muted">新增時搜尋框會保持空白；可直接用最近使用，或輸入關鍵字更換通路。</p>
    </div>

    <div class="form-field">
      <label>數量</label>
      <input id="boQty" type="number" min="1" value="${order.qty ?? ""}" placeholder="例如 2">
    </div>

    <div class="form-field">
      <label>金額</label>
      <input id="boAmount" type="number" min="0" value="${order.amount ?? ""}" placeholder="可不填，例如 1500">
    </div>

    <div class="form-field">
      <label>付款狀態</label>
      <select id="boPaid">
        <option value="false" ${order.paid ? "" : "selected"}>❌ 未付款</option>
        <option value="true" ${order.paid ? "selected" : ""}>✅ 已付款</option>
      </select>
    </div>

    <div class="form-field">
      <label>備註</label>
      <textarea id="boNote">${escapeHtml(order.note || "")}</textarea>
    </div>

    <button class="primary-btn" onclick="saveBuyerOrder('${editId}')">儲存</button>
  `);

  renderBuyerSuggestions();
  renderChannelOrderSuggestions();
}

function renderBuyerSuggestions() {
  const input = document.getElementById("boBuyerSearch");
  const box = document.getElementById("buyerSuggestionBox");
  if (!input || !box) return;

  const q = input.value.trim();
  const matched = db.buyers
    .filter(b => includesText(b.name, q))
    .sort((a, b) => compareDisplayNames(a.name, b.name))
    .slice(0, 10);

  let html = "";

  matched.forEach(buyer => {
    html += `
      <div class="suggestion-item" onclick="selectBuyerName('${jsString(buyer.name)}','${buyer.id}')">
        <div class="suggestion-primary">${escapeHtml(buyer.name)}</div>
      </div>
    `;
  });

  if (q && !db.buyers.some(b => sameText(b.name, q))) {
    html += `
      <div class="suggestion-item" onclick="selectBuyerName('${jsString(q)}','__new__')">
        <div class="suggestion-primary">＋ 新增「${escapeHtml(q)}」</div>
      </div>
    `;
  }

  box.innerHTML = html || `<div class="suggestion-item"><div class="suggestion-secondary">沒有符合資料</div></div>`;
}

function handleBuyerSearchInput() {
  const hidden = document.getElementById("boBuyerId");
  if (hidden) hidden.value = "";
  renderBuyerSuggestions();
}

function selectBuyerName(name, buyerId = "") {
  const input = document.getElementById("boBuyerSearch");
  if (!input) return;
  input.value = name;
  const hidden = document.getElementById("boBuyerId");
  if (hidden) hidden.value = buyerId;
  const box = document.getElementById("buyerSuggestionBox");
  if (box) box.innerHTML = "";
}

function renderChannelOrderSuggestions() {
  const input = document.getElementById("boChannelSearch");
  const box = document.getElementById("channelOrderSuggestionBox");
  if (!input || !box) return;

  const q = input.value.trim();
  const recentIds = getRecentChannelOrderIds();

  if (!q) {
    const recentOrders = recentIds.map(id => byId("channelOrders", id)).filter(Boolean).slice(0, 5);

    if (recentOrders.length === 0) {
      box.innerHTML = `<div class="suggestion-item"><div class="suggestion-secondary">開始輸入即可搜尋通路訂單</div></div>`;
      return;
    }

    box.innerHTML = `
      <div class="suggestion-item"><div class="suggestion-secondary">最近使用</div></div>
      ${recentOrders.map(order => channelOrderSuggestionHtml(order, "最近使用")).join("")}
    `;
    return;
  }

  const matched = db.channelOrders
    .map(order => ({ order, score: scoreChannelOrder(order, q) }))
    .filter(item => item.score > 0)
    .sort((a, b) => {
      const aRecent = recentIds.indexOf(a.order.id);
      const bRecent = recentIds.indexOf(b.order.id);
      if (aRecent !== -1 && bRecent === -1) return -1;
      if (aRecent === -1 && bRecent !== -1) return 1;
      if (a.score !== b.score) return b.score - a.score;
      return compareDisplayNames(channelOrderLabel(a.order), channelOrderLabel(b.order));
    })
    .slice(0, 12);

  if (matched.length === 0) {
    box.innerHTML = `<div class="suggestion-item"><div class="suggestion-secondary">找不到通路訂單</div></div>`;
    return;
  }

  box.innerHTML = matched.map(item => {
    const tag = recentIds.includes(item.order.id) ? "最近使用" : "";
    return channelOrderSuggestionHtml(item.order, tag);
  }).join("");
}

function selectChannelOrder(id) {
  const order = byId("channelOrders", id);
  if (!order) return;

  const label = channelOrderLabel(order);
  document.getElementById("boChannelOrderId").value = id;
  document.getElementById("boChannelSearch").value = label;
  document.getElementById("selectedChannelHint").innerHTML = escapeHtml(`目前選擇：${label}`);
  renderChannelOrderSuggestions();
}

function findOrCreateBuyer(name) {
  const clean = name.trim().replace(/\s+/g, " ");
  let buyer = db.buyers.find(b => sameText(b.name, clean));

  if (!buyer) {
    buyer = {
      id: uid("buyer"),
      name: clean,
      note: "",
      createdAt: now(),
      updatedAt: now()
    };

    db.buyers.push(buyer);
  }

  return buyer;
}

function resolveBuyerForOrder(inputName, selectedBuyerId = "") {
  const typedName = String(inputName || "").trim().replace(/\s+/g, " ");

  if (selectedBuyerId && selectedBuyerId !== "__new__") {
    const selected = byId("buyers", selectedBuyerId);
    if (selected) return { buyer: selected, needsConfirmation: false, inputText: typedName };
  }

  if (selectedBuyerId === "__new__" && typedName) {
    return { buyer: findOrCreateBuyer(typedName), needsConfirmation: false, inputText: typedName };
  }

  const exact = typedName ? db.buyers.find(buyer => sameText(buyer.name, typedName)) : null;
  if (exact) return { buyer: exact, needsConfirmation: false, inputText: typedName };

  const matches = [...db.buyers]
    .filter(buyer => includesText(buyer.name, typedName))
    .sort((a, b) => compareDisplayNames(a.name, b.name));

  if (matches.length > 0) {
    return { buyer: matches[0], needsConfirmation: true, inputText: typedName };
  }

  if (typedName) return { buyer: findOrCreateBuyer(typedName), needsConfirmation: false, inputText: typedName };
  return null;
}

function saveBuyerOrder(editId = "") {
  const buyerName = document.getElementById("boBuyerSearch").value.trim();
  const selectedBuyerId = document.getElementById("boBuyerId")?.value || "";
  const channelOrderId = document.getElementById("boChannelOrderId").value;
  const qty = Number(document.getElementById("boQty").value || 0);
  const paid = document.getElementById("boPaid").value === "true";
  const amount = Number(document.getElementById("boAmount")?.value || 0);
  const note = document.getElementById("boNote").value.trim();

  if (!channelOrderId || !qty) {
    alert("通路訂單、數量都要填");
    return;
  }

  const resolvedBuyer = resolveBuyerForOrder(buyerName, selectedBuyerId);
  if (!resolvedBuyer) {
    alert("目前沒有可帶入的購買人，請先輸入或新增姓名");
    return;
  }

  const channelOrder = byId("channelOrders", channelOrderId);
  const currentUsed = registeredQty(channelOrderId, editId);
  const remain = channelOrder.totalQty - currentUsed;

  if (qty > remain && !confirm(`目前剩餘只有 ${remain} 張，確定仍要新增 ${qty} 張嗎？`)) {
    return;
  }

  const buyer = resolvedBuyer.buyer;

  const data = {
    id: editId || uid("buyerOrder"),
    buyerId: buyer.id,
    channelOrderId,
    qty,
    amount,
    paid,
    buyerNeedsConfirmation: resolvedBuyer.needsConfirmation,
    buyerInputText: resolvedBuyer.inputText,
    marketUrl: editId ? (byId("buyerOrders", editId).marketUrl || "") : "",
    shipped: editId ? Boolean(byId("buyerOrders", editId).shipped) : false,
    delivery: editId ? (byId("buyerOrders", editId).delivery || { market: false, ordered: false, packed: Boolean(byId("buyerOrders", editId).shipped), shipped: Boolean(byId("buyerOrders", editId).shipped) }) : { market: false, ordered: false, packed: false, shipped: false },
    note,
    createdAt: editId ? byId("buyerOrders", editId).createdAt : now(),
    updatedAt: now()
  };

  if (editId) db.buyerOrders = db.buyerOrders.map(o => o.id === editId ? data : o);
  else db.buyerOrders.push(data);

  saveRecentChannelOrder(channelOrderId);
  saveData();
  closeModal();
  renderAll();
}


function ensureDelivery(order) {
  if (!order.delivery) {
    order.delivery = {
      market: false,
      ordered: false,
      packed: Boolean(order.shipped),
      shipped: Boolean(order.shipped)
    };
  }

  if (order.shipped && order.delivery) {
    order.delivery.shipped = true;
  }

  return order.delivery;
}

function deliveryState(order) {
  const delivery = ensureDelivery(order);
  return {
    market: Boolean(delivery.market),
    ordered: Boolean(delivery.ordered),
    packed: Boolean(delivery.packed || delivery.shipped),
    shipped: Boolean(delivery.shipped)
  };
}

function isDeliveryComplete(order) {
  const state = deliveryState(order);
  return state.market && state.ordered && state.shipped;
}

function toggleDeliveryStep(id, step) {
  const order = byId("buyerOrders", id);
  if (!order) return;

  const delivery = ensureDelivery(order);
  delivery[step] = !delivery[step];

  if (step === "shipped") {
    order.shipped = Boolean(delivery.shipped);
    if (delivery.shipped) delivery.packed = true;
  }

  order.updatedAt = now();
  saveData();
  renderAll();
  if (step === "shipped" && delivery.shipped) openCompletionAssignmentPrompt();
}

function renderDeliveryChecklist(order, compact = false, hideShipped = false) {
  const state = deliveryState(order);
  const labels = [
    ["market", "建立賣場"],
    ["ordered", "下單"],
    ["shipped", "出貨"]
  ].filter(([key]) => !hideShipped || key !== "shipped");

  return `
    <div class="delivery-checklist">
      ${labels.map(([key, label]) => `
        <button class="delivery-step-btn ${state[key] ? "done" : ""}" onclick="toggleDeliveryStep('${order.id}', '${key}')">
          ${state[key] ? "✅" : "☐"} ${compact ? label.slice(0, 2) : label}
        </button>
      `).join("")}
    </div>
  `;
}

function buyerDeliveryStage(order) {
  const state = deliveryState(order);
  if (!state.market) return "market";
  if (!state.ordered) return "ordered";
  if (!state.shipped) return "shipped";
  return "complete";
}

function setBuyerDeliveryStageFilter(stage) {
  if (!["market", "ordered", "shipped"].includes(stage)) return;
  buyerDeliveryStageFilter = stage;
  renderBuyerDeliveryStage();
}

function renderBuyerDeliveryStage() {
  const box = document.getElementById("buyerDeliveryStageList");
  if (!box) return;

  const stageLabels = {
    market: "建立賣場",
    ordered: "下單",
    shipped: "出貨"
  };
  const stageButtonIds = {
    market: "deliveryStageMarket",
    ordered: "deliveryStageOrdered",
    shipped: "deliveryStageShipped"
  };
  const counts = { market: 0, ordered: 0, shipped: 0 };

  db.buyerOrders.forEach(order => {
    const stage = buyerDeliveryStage(order);
    if (Object.prototype.hasOwnProperty.call(counts, stage)) counts[stage] += 1;
  });

  const summaryCount = document.getElementById("deliveryStageSummaryCount");
  if (summaryCount) {
    const pendingCount = counts.market + counts.ordered + counts.shipped;
    summaryCount.textContent = `待處理 ${pendingCount} 筆`;
  }

  Object.entries(stageButtonIds).forEach(([stage, id]) => {
    const button = document.getElementById(id);
    if (!button) return;
    button.classList.toggle("active", stage === buyerDeliveryStageFilter);
    button.textContent = `${stageLabels[stage]} ${counts[stage]}`;
  });

  const orders = db.buyerOrders
    .filter(order => buyerDeliveryStage(order) === buyerDeliveryStageFilter)
    .sort((a, b) => {
      const buyerCompare = compareDisplayNames(nameOf("buyers", a.buyerId), nameOf("buyers", b.buyerId));
      if (buyerCompare !== 0) return buyerCompare;
      const aChannelOrder = byId("channelOrders", a.channelOrderId);
      const bChannelOrder = byId("channelOrders", b.channelOrderId);
      return compareDisplayNames(
        aChannelOrder ? channelOrderLabel(aChannelOrder) : "",
        bChannelOrder ? channelOrderLabel(bChannelOrder) : ""
      );
    });

  if (orders.length === 0) {
    box.innerHTML = `<p class="muted delivery-stage-empty">目前沒有等待「${stageLabels[buyerDeliveryStageFilter]}」的訂單。</p>`;
    return;
  }

  box.innerHTML = `
    <div class="delivery-stage-list">
      ${orders.map(order => {
        const channelOrder = byId("channelOrders", order.channelOrderId);
        return `
          <div class="delivery-stage-order">
            <div class="delivery-stage-order-info">
              <strong>👤 ${escapeHtml(nameOf("buyers", order.buyerId))}</strong>
              <span>${channelOrder ? escapeHtml(channelOrderLabel(channelOrder)) : "通路訂單不存在"}</span>
              <small>${order.qty} 張｜${money(order.amount)}</small>
            </div>
            ${renderDeliveryChecklist(order)}
          </div>
        `;
      }).join("")}
    </div>
  `;
}

function setBuyerOrderPacked(orderId, packed) {
  const order = byId("buyerOrders", orderId);
  if (!order) return;
  const delivery = ensureDelivery(order);
  delivery.packed = Boolean(packed);
  order.updatedAt = now();
  saveData();
  renderAll();
}

function setBuyerBundlePacked(bundleId, packed) {
  const bundle = byId("buyerBundles", bundleId);
  if (!bundle) return;
  const orders = buyerBundleOrders(bundle).filter(order => !deliveryState(order).shipped);
  if (orders.length === 0) return;
  orders.forEach(order => {
    ensureDelivery(order).packed = Boolean(packed);
    order.updatedAt = now();
  });
  bundle.updatedAt = now();
  saveData();
  renderAll();
}

function readyShippingItems() {
  const usedOrderIds = new Set((db.buyerBundles || []).flatMap(bundle => bundle.buyerOrderIds || []));
  const items = [];

  (db.buyerBundles || []).forEach(bundle => {
    const allOrders = buyerBundleOrders(bundle);
    const hasBundleMarket = Boolean(normalizeExternalUrl(bundle.marketUrl || ""));
    const orders = allOrders.filter(order => {
      const state = deliveryState(order);
      return !state.shipped && (state.market || hasBundleMarket);
    });
    if (orders.length === 0) return;
    items.push({
      id: `bundle_${bundle.id}`,
      type: "bundle",
      buyerId: bundle.buyerId,
      bundle,
      orders,
      packed: orders.every(order => deliveryState(order).packed),
      searchText: `${bundle.name} ${bundle.note || ""} ${nameOf("buyers", bundle.buyerId)} ${orders.map(buyerOrderSearchText).join(" ")}`
    });
  });

  db.buyerOrders.forEach(order => {
    if (usedOrderIds.has(order.id)) return;
    const state = deliveryState(order);
    if (!state.market || state.shipped) return;
    items.push({
      id: `order_${order.id}`,
      type: "single",
      buyerId: order.buyerId,
      order,
      orders: [order],
      packed: state.packed,
      searchText: `${nameOf("buyers", order.buyerId)} ${buyerOrderSearchText(order)} ${order.note || ""}`
    });
  });

  return items.sort((a, b) => {
    const buyerCompare = compareDisplayNames(nameOf("buyers", a.buyerId), nameOf("buyers", b.buyerId));
    if (buyerCompare !== 0) return buyerCompare;
    return compareDisplayNames(a.searchText, b.searchText);
  });
}

function packingSummaryHtml(orders) {
  const uniqueOrders = [...new Map(orders.map(order => [order.id, order])).values()];
  const albumGroups = new Map();
  const benefitGroups = new Map();
  const noteItems = [];

  uniqueOrders.forEach(order => {
    const channelOrder = byId("channelOrders", order.channelOrderId);
    if (!channelOrder) return;
    const qty = Number(order.qty || 0);
    const artist = nameOf("artists", channelOrder.artistId);
    const version = channelOrder.albumVersionId ? nameOf("albumVersions", channelOrder.albumVersionId) : "未設定版本";
    const albumKey = `${channelOrder.artistId}||${channelOrder.albumVersionId || ""}`;
    const benefitKey = `${channelOrder.artistId}||${channelOrder.channelId}||${channelOrder.batch || ""}||${channelOrder.albumVersionId || ""}`;
    const album = albumGroups.get(albumKey) || { label: `${artist}｜${version}`, qty: 0 };
    album.qty += qty;
    albumGroups.set(albumKey, album);
    const benefit = benefitGroups.get(benefitKey) || {
      label: `${artist}｜${channelDisplayName(channelOrder.channelId)}｜${channelOrder.batch || "未設定批次"}｜${version}`,
      qty: 0
    };
    benefit.qty += qty;
    benefitGroups.set(benefitKey, benefit);
    if (order.note || channelOrder.note) {
      noteItems.push(`${nameOf("buyers", order.buyerId)}：${order.note || channelOrder.note}`);
    }
  });

  const totalQty = uniqueOrders.reduce((sum, order) => sum + Number(order.qty || 0), 0);
  const buyerCount = new Set(uniqueOrders.map(order => order.buyerId)).size;
  const listHtml = groups => [...groups.values()]
    .sort((a, b) => compareDisplayNames(a.label, b.label))
    .map(item => `<div class="packing-summary-row"><span>${escapeHtml(item.label)}</span><strong>${item.qty} 張</strong></div>`)
    .join("");

  if (uniqueOrders.length === 0) return `<p class="muted">目前沒有待包裝數量。</p>`;
  return `
    <div class="packing-overview-stats">
      <div><strong>${buyerCount}</strong><span>購買人</span></div>
      <div><strong>${uniqueOrders.length}</strong><span>原始訂單</span></div>
      <div><strong>${totalQty}</strong><span>專輯／特典</span></div>
    </div>
    <div class="packing-summary-columns">
      <section><h3>💿 專輯準備</h3>${listHtml(albumGroups)}</section>
      <section><h3>🎁 特典準備（預設 1:1）</h3>${listHtml(benefitGroups)}</section>
    </div>
    ${noteItems.length ? `<details class="packing-note-alert"><summary>⚠️ ${noteItems.length} 筆訂單有備註</summary>${noteItems.map(note => `<p>${escapeHtml(note)}</p>`).join("")}</details>` : ""}
  `;
}

function readyShippingItemHtml(item) {
  const packed = item.packed;
  if (item.type === "bundle") {
    const bundle = item.bundle;
    const qty = item.orders.reduce((sum, order) => sum + Number(order.qty || 0), 0);
    return `
      <article class="ready-shipping-card bundle-ready-card">
        <div class="ready-shipping-card-heading">
          <div><strong>👤 ${escapeHtml(nameOf("buyers", bundle.buyerId))}｜${escapeHtml(bundle.name)}</strong><small>匯集訂單｜${item.orders.length} 筆｜${qty} 張</small></div>
          <span class="badge ${packed ? "green" : "orange"}">${packed ? "已包裝" : "待包裝"}</span>
        </div>
        ${bundle.note ? `<div class="buyer-bundle-note"><strong>📝 備註</strong><p>${escapeHtml(bundle.note)}</p></div>` : ""}
        <div class="ready-shipping-order-lines">${item.orders.map(order => {
          const channelOrder = byId("channelOrders", order.channelOrderId);
          return `<div>${channelOrderIdentityHtml(channelOrder)}<small>${order.qty} 張${order.note ? `｜備註：${escapeHtml(order.note)}` : ""}</small></div>`;
        }).join("")}</div>
        <div class="ready-shipping-actions">
          ${renderBuyerBundleMarketButton(bundle)}
          <button class="${packed ? "secondary-btn" : "primary-btn"}" onclick="setBuyerBundlePacked('${bundle.id}', ${packed ? "false" : "true"})">${packed ? "↩️ 取消已包裝" : "📦 統一標記已包裝"}</button>
        </div>
        ${renderBuyerBundleShippingControl(bundle, buyerBundleOrders(bundle))}
      </article>
    `;
  }

  const order = item.order;
  const channelOrder = byId("channelOrders", order.channelOrderId);
  return `
    <article class="ready-shipping-card">
      <div class="ready-shipping-card-heading">
        <div><strong>👤 ${escapeHtml(nameOf("buyers", order.buyerId))}</strong><small>單人訂單｜${order.qty} 張｜${money(order.amount)}</small></div>
        <span class="badge ${packed ? "green" : "orange"}">${packed ? "已包裝" : "待包裝"}</span>
      </div>
      ${channelOrderIdentityHtml(channelOrder)}
      ${order.note ? `<p class="muted">備註：${escapeHtml(order.note)}</p>` : ""}
      <div class="ready-shipping-actions">
        ${renderBuyerOrderMarketButton(order)}
        <button class="${packed ? "secondary-btn" : "primary-btn"}" onclick="setBuyerOrderPacked('${order.id}', ${packed ? "false" : "true"})">${packed ? "↩️ 取消已包裝" : "📦 標記已包裝"}</button>
      </div>
      ${renderDeliveryChecklist(order)}
    </article>
  `;
}

function renderReadyShipping() {
  const allItems = readyShippingItems();
  const pendingItems = allItems.filter(item => !item.packed);
  const packedItems = allItems.filter(item => item.packed);
  const pendingOrders = pendingItems.flatMap(item => item.orders.filter(order => !deliveryState(order).packed));
  const totalPendingQty = pendingOrders.reduce((sum, order) => sum + Number(order.qty || 0), 0);
  const portalCount = document.getElementById("readyShippingPortalCount");
  if (portalCount) portalCount.textContent = allItems.length ? `${pendingItems.length} 組待包裝｜${packedItems.length} 組待出貨` : "目前沒有待處理訂單";

  const pendingBox = document.getElementById("readyPackingList");
  const packedBox = document.getElementById("readyPackedList");
  const summaryBox = document.getElementById("readyShippingPackingSummary");
  if (!pendingBox || !packedBox || !summaryBox) return;
  const query = document.getElementById("readyShippingSearch")?.value.trim() || "";
  const filteredPending = pendingItems.filter(item => includesText(item.searchText, query));
  const filteredPacked = packedItems.filter(item => includesText(item.searchText, query));

  const summaryCount = document.getElementById("readyShippingSummaryCount");
  const pendingCount = document.getElementById("readyPackingCount");
  const packedCount = document.getElementById("readyPackedCount");
  if (summaryCount) summaryCount.textContent = `${totalPendingQty} 張`;
  if (pendingCount) pendingCount.textContent = `${pendingItems.length} 組`;
  if (packedCount) packedCount.textContent = `${packedItems.length} 組`;
  summaryBox.innerHTML = packingSummaryHtml(pendingOrders);
  pendingBox.innerHTML = filteredPending.length ? filteredPending.map(readyShippingItemHtml).join("") : `<p class="muted">目前沒有符合的待包裝訂單。</p>`;
  packedBox.innerHTML = filteredPacked.length ? filteredPacked.map(readyShippingItemHtml).join("") : `<p class="muted">目前沒有符合的已包裝訂單。</p>`;
}

function togglePaid(id) {
  const order = byId("buyerOrders", id);
  if (!order) return;
  order.paid = !order.paid;
  order.updatedAt = now();
  saveData();
  renderAll();
}

function isBuyerOrderArchived(order) {
  return Boolean(order.paid && isDeliveryComplete(order));
}

function toggleShipped(id) {
  const order = byId("buyerOrders", id);
  if (!order) return;
  const delivery = ensureDelivery(order);
    delivery.shipped = !delivery.shipped;
    order.shipped = Boolean(delivery.shipped);
    if (delivery.shipped) delivery.packed = true;
  order.updatedAt = now();
  saveData();
  renderAll();
  if (delivery.shipped) openCompletionAssignmentPrompt();
}

function deleteBuyerOrder(id) {
  if (!confirm("確定刪除這筆購買人訂單嗎？")) return;
  db.buyerOrders = db.buyerOrders.filter(o => o.id !== id);
  db.buyerBundles = (db.buyerBundles || []).map(bundle => ({
    ...bundle,
    buyerOrderIds: (bundle.buyerOrderIds || []).filter(orderId => orderId !== id)
  })).filter(bundle => bundle.buyerOrderIds.length > 0);
  saveData();
  renderAll();
}

function setBuyerOrderFilter(filter) {
  buyerOrderFilter = filter;

  const map = {
    active: "buyerFilterActive",
    unpaid: "buyerFilterUnpaid",
    paid: "buyerFilterPaid",
    archived: "buyerFilterArchived",
    all: "buyerFilterAll"
  };

  Object.values(map).forEach(id => {
    const btn = document.getElementById(id);
    if (btn) btn.classList.remove("active");
  });

  const active = document.getElementById(map[filter]);
  if (active) active.classList.add("active");

  renderBuyerOrders();
}

function goToUnpaidOrders() {
  const buttons = document.querySelectorAll(".bottom-nav button");
  if (buttons[2]) {
    switchPage("buyer-orders", buttons[2]);
  }
  setBuyerOrderFilter("unpaid");
}

function getCollapsedBuyerGroups() {
  try {
    return JSON.parse(localStorage.getItem(BUYER_GROUP_COLLAPSE_KEY)) || {};
  } catch {
    return {};
  }
}

function saveCollapsedBuyerGroups(data) {
  localStorage.setItem(BUYER_GROUP_COLLAPSE_KEY, JSON.stringify(data));
}

function toggleBuyerGroup(buyerId) {
  const collapsed = getCollapsedBuyerGroups();
  collapsed[buyerId] = !collapsed[buyerId];
  saveCollapsedBuyerGroups(collapsed);
  renderBuyerOrders();
}

function buyerBundleOrders(bundle) {
  return (bundle?.buyerOrderIds || [])
    .map(orderId => byId("buyerOrders", orderId))
    .filter(order => order && order.buyerId === bundle.buyerId);
}

function isBuyerBundleArchived(bundle) {
  const orders = buyerBundleOrders(bundle);
  return orders.length > 0 && orders.every(order => deliveryState(order).shipped);
}

function setBuyerBundleShipped(bundleId, shipped) {
  const bundle = byId("buyerBundles", bundleId);
  const orders = buyerBundleOrders(bundle);
  if (!bundle || orders.length === 0) return;

  orders.forEach(order => {
    const delivery = ensureDelivery(order);
    delivery.shipped = Boolean(shipped);
    order.shipped = Boolean(shipped);
    if (shipped) delivery.packed = true;
    order.updatedAt = now();
  });

  bundle.updatedAt = now();
  saveData();
  renderAll();
  if (shipped) openCompletionAssignmentPrompt();
}

function setBuyerBundleMarket(bundleId, market) {
  const bundle = byId("buyerBundles", bundleId);
  const orders = buyerBundleOrders(bundle);
  if (!bundle || orders.length === 0) return;

  orders.forEach(order => {
    const delivery = ensureDelivery(order);
    delivery.market = Boolean(market);
    order.updatedAt = now();
  });

  bundle.updatedAt = now();
  saveData();
  renderAll();
}

function setBuyerBundleOrdered(bundleId, ordered) {
  const bundle = byId("buyerBundles", bundleId);
  const orders = buyerBundleOrders(bundle);
  if (!bundle || orders.length === 0) return;

  orders.forEach(order => {
    const delivery = ensureDelivery(order);
    delivery.ordered = Boolean(ordered);
    order.updatedAt = now();
  });

  bundle.updatedAt = now();
  saveData();
  renderAll();
}

function renderBuyerBundleShippingControl(bundle, orders) {
  const marketCount = orders.filter(order => deliveryState(order).market).length;
  const allMarket = orders.length > 0 && marketCount === orders.length;
  const orderedCount = orders.filter(order => deliveryState(order).ordered).length;
  const allOrdered = orders.length > 0 && orderedCount === orders.length;
  const shippedCount = orders.filter(order => deliveryState(order).shipped).length;
  const allShipped = orders.length > 0 && shippedCount === orders.length;
  return `
    <div class="buyer-bundle-shipping-control">
      <div class="buyer-bundle-progress-row">
        <span>賣場 ${marketCount}/${orders.length}</span>
        <button class="${allMarket ? "secondary-btn" : "primary-btn"}" onclick="setBuyerBundleMarket('${bundle.id}', ${allMarket ? "false" : "true"})">
          ${allMarket ? "↩️ 取消賣場" : "🏪 統一建立賣場"}
        </button>
      </div>
      <div class="buyer-bundle-progress-row">
        <span>下單 ${orderedCount}/${orders.length}</span>
        <button class="${allOrdered ? "secondary-btn" : "primary-btn"}" onclick="setBuyerBundleOrdered('${bundle.id}', ${allOrdered ? "false" : "true"})">
          ${allOrdered ? "↩️ 取消下單" : "🛒 統一下單"}
        </button>
      </div>
      <div class="buyer-bundle-progress-row">
        <span>出貨 ${shippedCount}/${orders.length}</span>
        <button class="${allShipped ? "secondary-btn" : "primary-btn"}" onclick="setBuyerBundleShipped('${bundle.id}', ${allShipped ? "false" : "true"})">
          ${allShipped ? "↩️ 取消出貨" : "📦 統一出貨"}
        </button>
      </div>
    </div>
  `;
}

function openBuyerBundleForm(options = {}) {
  const preferredBuyerId = String(options.buyerId || "");
  const preferredOrderIds = new Set(Array.isArray(options.orderIds) ? options.orderIds : []);
  const preferredName = String(options.name || "");
  const preferredNote = String(options.note || "");
  const buyerIds = [...new Set(db.buyerOrders
    .filter(order => !isBuyerOrderArchived(order))
    .map(order => order.buyerId)
    .filter(Boolean))]
    .sort((a, b) => compareDisplayNames(nameOf("buyers", a), nameOf("buyers", b)));
  if (buyerIds.length === 0) return alert("目前沒有尚未封存、可供匯集的購買人訂單");

  openModal("建立單人多通路訂單", `
    <div class="form-field">
      <label>購買人</label>
      <select id="buyerBundleBuyerId" onchange="handleBuyerBundleBuyerChange()">
        ${buyerIds.map(buyerId => `<option value="${buyerId}" ${buyerId === preferredBuyerId ? "selected" : ""}>${escapeHtml(nameOf("buyers", buyerId))}</option>`).join("")}
      </select>
    </div>
    <div class="form-field">
      <label>匯集訂單名稱</label>
      <input id="buyerBundleName" placeholder="例如 小明七月多通路" value="${escapeAttr(preferredName)}" />
    </div>
    <div class="form-field">
      <label>備註</label>
      <textarea id="buyerBundleNote" placeholder="可不填">${escapeHtml(preferredNote)}</textarea>
    </div>
    <p class="muted">請至少選擇兩筆不同通路的訂單。原始訂單仍會保留在原本 Tree View。</p>
    <div id="buyerBundleOrderChoices" class="buyer-bundle-choices"></div>
    <button class="primary-btn" onclick="createBuyerBundle()">建立匯集訂單</button>
  `);
  renderBuyerBundleOrderChoices(preferredOrderIds);
}

function handleBuyerBundleBuyerChange() {
  const nameInput = document.getElementById("buyerBundleName");
  if (nameInput) nameInput.value = "";
  renderBuyerBundleOrderChoices();
}

function renderBuyerBundleOrderChoices(preferredOrderIds = new Set()) {
  const buyerId = document.getElementById("buyerBundleBuyerId")?.value || "";
  const box = document.getElementById("buyerBundleOrderChoices");
  if (!box) return;
  const preferredIds = preferredOrderIds instanceof Set ? preferredOrderIds : new Set(preferredOrderIds || []);

  const usedIds = new Set((db.buyerBundles || []).flatMap(bundle => bundle.buyerOrderIds || []));
  const orders = db.buyerOrders
    .filter(order => order.buyerId === buyerId && !isBuyerOrderArchived(order))
    .sort((a, b) => compareDisplayNames(buyerOrderSearchText(a), buyerOrderSearchText(b)));

  box.innerHTML = orders.length ? orders.map(order => {
    const channelOrder = byId("channelOrders", order.channelOrderId);
    const alreadyUsed = usedIds.has(order.id);
    return `
      <label class="buyer-bundle-choice ${alreadyUsed ? "disabled" : ""}">
        <input type="checkbox" name="buyerBundleOrder" value="${order.id}" ${alreadyUsed ? "disabled" : ""} ${!alreadyUsed && preferredIds.has(order.id) ? "checked" : ""}>
        <span class="buyer-bundle-choice-content">
          ${channelOrderIdentityHtml(channelOrder)}
          <small>${order.qty} 張｜${money(order.amount)}${alreadyUsed ? "｜已加入其他匯集訂單" : ""}</small>
        </span>
      </label>
    `;
  }).join("") : `<p class="muted">這位購買人目前沒有尚未封存、可供選擇的訂單。</p>`;
}

function createBuyerBundle() {
  const buyerId = document.getElementById("buyerBundleBuyerId")?.value || "";
  const name = document.getElementById("buyerBundleName")?.value.trim() || "";
  const note = document.getElementById("buyerBundleNote")?.value.trim() || "";
  const buyerOrderIds = [...document.querySelectorAll("input[name='buyerBundleOrder']:checked")].map(input => input.value);
  const orders = buyerOrderIds.map(orderId => byId("buyerOrders", orderId)).filter(Boolean);
  const distinctChannels = new Set(orders.map(order => order.channelOrderId));

  if (!name) {
    alert("請輸入匯集訂單名稱");
    document.getElementById("buyerBundleName")?.focus();
    return;
  }

  if (!buyerId || orders.length < 2 || distinctChannels.size < 2) {
    alert("請選擇同一位購買人的至少兩筆不同通路訂單");
    return;
  }

  db.buyerBundles.push({
    id: uid("buyerBundle"),
    buyerId,
    name,
    buyerOrderIds,
    marketUrl: "",
    note,
    createdAt: now(),
    updatedAt: now()
  });
  saveData();
  closeModal();
  renderAll();
}

function deleteBuyerBundle(bundleId) {
  if (!confirm("確定刪除這個匯集訂單嗎？原始訂單不會被刪除。")) return;
  db.buyerBundles = (db.buyerBundles || []).filter(bundle => bundle.id !== bundleId);
  saveData();
  renderAll();
}

function promptBuyerBundleMarketUrl(bundleId) {
  const bundle = byId("buyerBundles", bundleId);
  if (!bundle) return;
  const input = prompt("請輸入這筆匯集訂單的賣貨便賣場連結", bundle.marketUrl || "");
  if (input === null) return;
  const marketUrl = normalizeExternalUrl(input);
  if (!marketUrl) return alert("賣貨便連結格式不正確");
  bundle.marketUrl = marketUrl;
  bundle.updatedAt = now();
  saveData();
  renderAll();
}

function promptBuyerOrderMarketUrl(orderId) {
  const order = byId("buyerOrders", orderId);
  if (!order) return;
  const input = prompt("請輸入這筆單人訂單的賣貨便賣場連結", order.marketUrl || "");
  if (input === null) return;
  const marketUrl = normalizeExternalUrl(input);
  if (!marketUrl) return alert("賣貨便連結格式不正確");
  order.marketUrl = marketUrl;
  ensureDelivery(order).market = true;
  order.updatedAt = now();
  saveData();
  renderAll();
}

async function copyBuyerOrderMarketUrl(orderId) {
  const order = byId("buyerOrders", orderId);
  const url = normalizeExternalUrl(order?.marketUrl || "");
  if (!url) return alert("這筆單人訂單沒有可複製的賣貨便連結");
  try {
    await navigator.clipboard.writeText(url);
    alert("賣貨便連結已複製");
  } catch {
    prompt("請複製賣貨便連結", url);
  }
}

function renderBuyerOrderMarketButton(order) {
  return order.marketUrl
    ? `<button class="market-link" onclick="copyBuyerOrderMarketUrl('${order.id}')">📋 複製賣貨便連結</button>`
    : `<button class="market-link market-link-empty" onclick="promptBuyerOrderMarketUrl('${order.id}')">＋ 新增賣貨便連結</button>`;
}

async function copyBuyerBundleMarketUrl(bundleId) {
  const bundle = byId("buyerBundles", bundleId);
  const url = normalizeExternalUrl(bundle?.marketUrl || "");
  if (!url) return alert("這筆匯集訂單沒有可複製的賣貨便連結");
  try {
    await navigator.clipboard.writeText(url);
    alert("賣貨便連結已複製");
  } catch {
    prompt("請複製賣貨便連結", url);
  }
}

function renderBuyerBundleMarketButton(bundle) {
  return bundle.marketUrl
    ? `<button class="market-link" onclick="copyBuyerBundleMarketUrl('${bundle.id}')">📋 複製賣貨便連結</button>`
    : `<button class="market-link market-link-empty" onclick="promptBuyerBundleMarketUrl('${bundle.id}')">＋ 新增賣貨便連結</button>`;
}

function openBuyerBundleNoteForm(bundleId) {
  const bundle = byId("buyerBundles", bundleId);
  if (!bundle) return;
  openModal("匯集訂單備註", `
    <div class="form-field">
      <label>備註</label>
      <textarea id="buyerBundleNoteEditor" placeholder="輸入這筆匯集訂單的備註">${escapeHtml(bundle.note || "")}</textarea>
    </div>
    <button class="primary-btn" onclick="saveBuyerBundleNote('${bundle.id}')">儲存備註</button>
  `);
}

function saveBuyerBundleNote(bundleId) {
  const bundle = byId("buyerBundles", bundleId);
  const input = document.getElementById("buyerBundleNoteEditor");
  if (!bundle || !input) return;
  bundle.note = input.value.trim();
  bundle.updatedAt = now();
  saveData();
  closeModal();
  renderAll();
}

function renderBuyerBundleNote(bundle) {
  return bundle.note
    ? `<div class="buyer-bundle-note"><strong>📝 備註</strong><p>${escapeHtml(bundle.note)}</p></div>`
    : "";
}

function renderBuyerBundles() {
  const box = document.getElementById("buyerBundleList");
  const archiveBox = document.getElementById("buyerBundleArchiveList");
  if (!box || !archiveBox) return;
  const q = document.getElementById("buyerBundleSearch")?.value.trim() || "";
  const archiveQuery = document.getElementById("buyerBundleArchiveSearch")?.value.trim() || "";
  const allBundles = [...(db.buyerBundles || [])]
    .map(bundle => ({ bundle, orders: buyerBundleOrders(bundle) }))
    .filter(item => item.orders.length > 0)
    .sort((a, b) => compareDisplayNames(`${nameOf("buyers", a.bundle.buyerId)} ${a.bundle.name}`, `${nameOf("buyers", b.bundle.buyerId)} ${b.bundle.name}`));
  const activeBundles = allBundles
    .filter(({ bundle }) => !isBuyerBundleArchived(bundle))
    .filter(({ bundle, orders }) => includesText(`${bundle.name} ${bundle.note || ""} ${nameOf("buyers", bundle.buyerId)} ${orders.map(buyerOrderSearchText).join(" ")}`, q));
  const archivedBundles = allBundles
    .filter(({ bundle }) => isBuyerBundleArchived(bundle))
    .filter(({ bundle, orders }) => includesText(`${bundle.name} ${bundle.note || ""} ${nameOf("buyers", bundle.buyerId)} ${orders.map(buyerOrderSearchText).join(" ")}`, archiveQuery));

  const archiveCount = document.getElementById("buyerBundleArchiveCount");
  if (archiveCount) archiveCount.textContent = `${allBundles.filter(({ bundle }) => isBuyerBundleArchived(bundle)).length} 筆`;

  const bundleCardHtml = ({ bundle, orders }, archived = false) => `
    <details class="buyer-bundle-card ${archived ? "archived" : ""}">
      <summary>
        <span>${archived ? "🗄️" : "👤"} ${escapeHtml(nameOf("buyers", bundle.buyerId))}｜${escapeHtml(bundle.name)}</span>
        <span class="tree-node-count">${orders.length} 筆</span>
      </summary>
      <div class="buyer-bundle-body">
        ${archived ? `<p class="archived-note">所有匯集訂單皆已出貨，已自動封存。</p>` : ""}
        <div class="buyer-bundle-actions">
          ${renderBuyerBundleMarketButton(bundle)}
          <button class="secondary-btn" onclick="openBuyerBundleNoteForm('${bundle.id}')">${bundle.note ? "✏️ 修改備註" : "＋ 新增備註"}</button>
        </div>
        ${renderBuyerBundleNote(bundle)}
        ${renderBuyerBundleShippingControl(bundle, orders)}
        <div class="tree-order-wrap">${orders.map(order => renderBuyerOrderCard(order, true, true)).join("")}</div>
        <button class="danger-btn" onclick="deleteBuyerBundle('${bundle.id}')">刪除匯集訂單</button>
      </div>
    </details>
  `;

  if (activeBundles.length === 0) {
    box.innerHTML = `<p class="muted">目前沒有符合的單人多通路匯集訂單。</p>`;
  } else {
    box.innerHTML = activeBundles.map(item => bundleCardHtml(item)).join("");
  }

  archiveBox.innerHTML = archivedBundles.length
    ? archivedBundles.map(item => bundleCardHtml(item, true)).join("")
    : `<p class="muted">目前沒有符合的已封存匯集訂單。</p>`;
}

function renderBuyerArrivalAlerts() {
  const box = document.getElementById("buyerArrivalAlertList");
  const count = document.getElementById("buyerArrivalAlertCount");
  const section = document.querySelector(".buyer-arrival-alert-section");
  if (!box || !count || !section) return;

  const groups = new Map();
  db.buyerOrders.forEach(order => {
    const channelOrder = byId("channelOrders", order.channelOrderId);
    if (!channelOrder || !order.buyerId || !channelOrder.artistId) return;
    const key = `${order.buyerId}||${channelOrder.artistId}`;
    if (!groups.has(key)) {
      groups.set(key, {
        buyerId: order.buyerId,
        artistId: channelOrder.artistId,
        orders: []
      });
    }
    groups.get(key).orders.push(order);
  });

  const bundleMarketOrderIds = new Set((db.buyerBundles || [])
    .filter(bundle => Boolean(normalizeExternalUrl(bundle.marketUrl || "")))
    .flatMap(bundle => bundle.buyerOrderIds || []));
  const usedBundleOrderIds = new Set((db.buyerBundles || []).flatMap(bundle => bundle.buyerOrderIds || []));

  const alerts = [...groups.values()]
    .filter(group => group.orders.length > 0)
    .filter(group => group.orders.every(order => {
      const channelOrder = byId("channelOrders", order.channelOrderId);
      return channelOrder && ["已到貨", "已完成"].includes(channelOrder.status);
    }))
    .filter(group => group.orders.every(order => {
      const delivery = deliveryState(order);
      return !delivery.market && !delivery.ordered && !delivery.shipped && !bundleMarketOrderIds.has(order.id);
    }))
    .map(group => {
      const channels = [...new Set(group.orders.map(order => {
        const channelOrder = byId("channelOrders", order.channelOrderId);
        return channelOrder ? channelDisplayName(channelOrder.channelId) : "通路訂單不存在";
      }))].sort(compareDisplayNames);
      return {
        ...group,
        channels,
        qty: group.orders.reduce((sum, order) => sum + Number(order.qty || 0), 0),
        availableOrderIds: group.orders.filter(order => !usedBundleOrderIds.has(order.id)).map(order => order.id),
        availableChannelCount: new Set(group.orders
          .filter(order => !usedBundleOrderIds.has(order.id))
          .map(order => order.channelOrderId)).size
      };
    })
    .sort((a, b) => {
      const buyerCompare = compareDisplayNames(nameOf("buyers", a.buyerId), nameOf("buyers", b.buyerId));
      return buyerCompare || compareDisplayNames(nameOf("artists", a.artistId), nameOf("artists", b.artistId));
    });

  count.textContent = `${alerts.length} 組`;
  section.classList.toggle("has-alerts", alerts.length > 0);
  box.innerHTML = alerts.length ? alerts.map(alert => `
    <div class="buyer-arrival-alert-item">
      <div class="buyer-arrival-alert-heading">
        <strong>🔔 ${escapeHtml(nameOf("buyers", alert.buyerId))}｜${escapeHtml(nameOf("artists", alert.artistId))}</strong>
        ${alert.availableChannelCount >= 2 ? `
          <button class="primary-btn buyer-arrival-quick-bundle" onclick="quickCreateBuyerBundleFromArrival('${alert.buyerId}', '${alert.artistId}')">＋ 快速建立匯集訂單</button>
        ` : ""}
      </div>
      <span>通路：${alert.channels.map(escapeHtml).join("、")}</span>
      <small>${alert.orders.length} 筆｜${alert.qty} 張｜全部到貨，尚未下單與出貨</small>
      ${alert.availableChannelCount < 2 ? `<small class="buyer-arrival-bundle-note">可用的不同通路不足 2 筆，暫時無法建立匯集訂單。</small>` : ""}
    </div>
  `).join("") : `<p class="muted">目前沒有需要提醒的訂單。</p>`;
}

function quickCreateBuyerBundleFromArrival(buyerId, artistId) {
  const usedIds = new Set((db.buyerBundles || []).flatMap(bundle => bundle.buyerOrderIds || []));
  const orders = db.buyerOrders
    .filter(order => order.buyerId === buyerId && !usedIds.has(order.id) && !isBuyerOrderArchived(order))
    .filter(order => {
      const channelOrder = byId("channelOrders", order.channelOrderId);
      const delivery = deliveryState(order);
      return channelOrder
        && channelOrder.artistId === artistId
        && ["已到貨", "已完成"].includes(channelOrder.status)
        && !delivery.market
        && !delivery.ordered
        && !delivery.shipped;
    });
  const distinctChannels = new Set(orders.map(order => order.channelOrderId));
  if (orders.length < 2 || distinctChannels.size < 2) {
    alert("目前可用的不同通路訂單不足 2 筆，無法快速建立匯集訂單。");
    renderBuyerArrivalAlerts();
    return;
  }

  const buyerName = nameOf("buyers", buyerId);
  const artistName = nameOf("artists", artistId);
  openBuyerBundleForm({
    buyerId,
    orderIds: orders.map(order => order.id),
    name: `${buyerName}｜${artistName} 全數到貨`
  });
}

function renderBuyerOrderCard(order, compact = false, hideShipped = false) {
  const co = byId("channelOrders", order.channelOrderId);

  return `
    <div class="order-card ${compact ? "compact-buyer-order" : ""}">
      <div class="order-title">👤 ${escapeHtml(nameOf("buyers", order.buyerId))}</div>
      <p class="order-subtitle">${co ? escapeHtml(channelOrderLabel(co)) : "通路訂單不存在"}</p>
      ${channelOrderDateSummary(co)}
      ${renderMarketUrlButton(co)}
      <span class="badge blue">${order.qty} 張</span>
      <span class="badge amount-badge">${money(order.amount)}</span>
      ${order.buyerNeedsConfirmation ? `<p class="buyer-warning">⚠️ 姓名由系統自動帶入${order.buyerInputText ? `（輸入：${escapeHtml(order.buyerInputText)}）` : ""}，請確認購買人是否正確。</p>` : ""}

      <div class="button-row">
        <button class="pay-toggle ${order.paid ? "primary-btn" : "danger-btn"}" onclick="togglePaid('${order.id}')">
          ${order.paid ? "✅ 已付款" : "❌ 未付款"}
        </button>
      </div>

      <strong>配送流程</strong>
      ${renderDeliveryChecklist(order, false, hideShipped)}

      ${isBuyerOrderArchived(order) ? `<p class="archived-note">已付款且配送流程完成，已進入封存</p>` : ""}
      ${order.note ? `<p class="muted">備註：${escapeHtml(order.note)}</p>` : ""}

      <div class="button-row">
        <button class="secondary-btn" onclick="openBuyerOrderForm('${order.id}')">編輯</button>
        <button class="danger-btn" onclick="deleteBuyerOrder('${order.id}')">刪除</button>
      </div>
    </div>
  `;
}


function getBuyerTreeCollapsed() {
  try {
    if (localStorage.getItem(BUYER_TREE_COLLAPSE_VERSION_KEY) !== "v5") {
      localStorage.removeItem(BUYER_TREE_COLLAPSE_KEY);
      localStorage.setItem(BUYER_TREE_COLLAPSE_VERSION_KEY, "v5");
    }
    return JSON.parse(localStorage.getItem(BUYER_TREE_COLLAPSE_KEY)) || {};
  } catch {
    return {};
  }
}

function saveBuyerTreeCollapsed(data) {
  localStorage.setItem(BUYER_TREE_COLLAPSE_KEY, JSON.stringify(data));
}

function toggleBuyerTreeNode(key) {
  const collapsed = getBuyerTreeCollapsed();
  const current = Object.prototype.hasOwnProperty.call(collapsed, key) ? Boolean(collapsed[key]) : true;
  collapsed[key] = !current;
  saveBuyerTreeCollapsed(collapsed);
  renderBuyerOrders();
}

function buyerTreeKey(...parts) {
  return parts.map(part => String(part || "unknown")).join("||");
}

function buyerOrderSearchText(order) {
  const co = byId("channelOrders", order.channelOrderId);
  const buyer = nameOf("buyers", order.buyerId);
  return `${buyer} ${co ? channelOrderLabel(co) : ""} ${order.note || ""}`;
}

function shouldShowBuyerOrderByFilter(order) {
  const archived = isBuyerOrderArchived(order);

  if (buyerOrderFilter === "active" && archived) return false;
  if (buyerOrderFilter === "unpaid" && (order.paid || archived)) return false;
  if (buyerOrderFilter === "paid" && (!order.paid || archived)) return false;
  if (buyerOrderFilter === "archived" && !archived) return false;

  return true;
}

function groupBuyerOrdersForTree(orders) {
  const root = new Map();

  orders.forEach(order => {
    const channelOrder = byId("channelOrders", order.channelOrderId);
    const buyerId = order.buyerId || "unknown_buyer";
    const buyerName = nameOf("buyers", buyerId);
    const artistId = channelOrder?.artistId || "unknown_artist";
    const artistName = channelOrder ? nameOf("artists", artistId) : "未設定藝人";
    const channelId = channelOrder?.channelId || "unknown_channel";
    const channelName = channelOrder ? channelDisplayName(channelId) : "未設定通路";
    const detailId = channelOrder?.id || "unknown_detail";
    const detailName = channelOrder ? channelOrderLabel(channelOrder) : "通路訂單不存在";

    if (!root.has(buyerId)) {
      root.set(buyerId, {
        id: buyerId,
        name: buyerName,
        count: 0,
        artists: new Map()
      });
    }

    const buyerNode = root.get(buyerId);
    buyerNode.count += 1;

    if (!buyerNode.artists.has(artistId)) {
      buyerNode.artists.set(artistId, {
        id: artistId,
        name: artistName,
        count: 0,
        channels: new Map()
      });
    }

    const artistNode = buyerNode.artists.get(artistId);
    artistNode.count += 1;

    if (!artistNode.channels.has(channelId)) {
      artistNode.channels.set(channelId, {
        id: channelId,
        name: channelName,
        count: 0,
        details: new Map()
      });
    }

    const channelNode = artistNode.channels.get(channelId);
    channelNode.count += 1;

    if (!channelNode.details.has(detailId)) {
      channelNode.details.set(detailId, {
        id: detailId,
        name: detailName,
        count: 0,
        orders: []
      });
    }

    const detailNode = channelNode.details.get(detailId);
    detailNode.count += 1;
    detailNode.orders.push(order);
  });

  return [...root.values()].sort((a, b) => compareDisplayNames(a.name, b.name));
}

function isBuyerTreeCollapsed(collapsed, key, forceExpanded = false) {
  if (forceExpanded) return false;
  return Object.prototype.hasOwnProperty.call(collapsed, key) ? Boolean(collapsed[key]) : true;
}

function renderTreeHeader(key, levelClass, icon, title, count, forceExpanded = false) {
  const collapsed = getBuyerTreeCollapsed();
  const isCollapsed = isBuyerTreeCollapsed(collapsed, key, forceExpanded);
  return `
    <button class="tree-node-header ${levelClass}" onclick="toggleBuyerTreeNode('${escapeAttr(key)}')">
      <span class="tree-node-title">${isCollapsed ? "▶" : "▼"} ${icon} ${escapeHtml(title)}</span>
      <span class="tree-node-count">${count} 筆</span>
    </button>
  `;
}

function renderBuyerTree(orders, forceExpanded = false) {
  const collapsed = getBuyerTreeCollapsed();
  const buyers = groupBuyerOrdersForTree(orders);

  if (buyers.length === 0) {
    return `<div class="card"><p class="muted">沒有符合條件的購買人訂單。</p></div>`;
  }

  return `
    <div class="buyer-tree">
      ${buyers.map(buyer => {
        const buyerKey = buyerTreeKey("buyer", buyer.id);
        const buyerCollapsed = isBuyerTreeCollapsed(collapsed, buyerKey, forceExpanded);

        return `
          <div class="tree-node">
            ${renderTreeHeader(buyerKey, "", "👤", buyer.name, buyer.count, forceExpanded)}
            ${buyerCollapsed ? "" : `
              <div class="tree-node-body">
                ${[...buyer.artists.values()].sort((a, b) => compareDisplayNames(a.name, b.name)).map(artist => {
                  const artistKey = buyerTreeKey("buyer", buyer.id, "artist", artist.id);
                  const artistCollapsed = isBuyerTreeCollapsed(collapsed, artistKey, forceExpanded);

                  return `
                    <div class="tree-node tree-level-artist">
                      ${renderTreeHeader(artistKey, "tree-level-artist-header", "🎤", artist.name, artist.count, forceExpanded)}
                      ${artistCollapsed ? "" : `
                        <div class="tree-node-body">
                          ${[...artist.channels.values()].sort((a, b) => compareDisplayNames(a.name, b.name)).map(channel => {
                            const channelKey = buyerTreeKey("buyer", buyer.id, "artist", artist.id, "channel", channel.id);
                            const channelCollapsed = isBuyerTreeCollapsed(collapsed, channelKey, forceExpanded);

                            return `
                              <div class="tree-node tree-level-channel">
                                ${renderTreeHeader(channelKey, "tree-level-channel-header", "🏪", channel.name, channel.count, forceExpanded)}
                                ${channelCollapsed ? "" : `
                                  <div class="tree-node-body">
                                    ${[...channel.details.values()].sort((a, b) => compareDisplayNames(a.name, b.name)).map(detail => {
                                      const detailKey = buyerTreeKey("buyer", buyer.id, "artist", artist.id, "channel", channel.id, "detail", detail.id);
                                      const detailCollapsed = isBuyerTreeCollapsed(collapsed, detailKey, forceExpanded);

                                      return `
                                        <div class="tree-detail-card tree-level-detail">
                                          <button class="tree-detail-header" onclick="toggleBuyerTreeNode('${escapeAttr(detailKey)}')">
                                            ${detailCollapsed ? "▶" : "▼"} 📦 ${escapeHtml(detail.name)}
                                            <span class="tree-node-count">${detail.count} 筆</span>
                                          </button>
                                          ${detailCollapsed ? "" : `
                                            <div class="tree-order-wrap">
                                              ${[...detail.orders].sort((a, b) => compareDisplayNames(buyerOrderSearchText(a), buyerOrderSearchText(b))).map(order => renderBuyerOrderCard(order, true)).join("")}
                                            </div>
                                          `}
                                        </div>
                                      `;
                                    }).join("")}
                                  </div>
                                `}
                              </div>
                            `;
                          }).join("")}
                        </div>
                      `}
                    </div>
                  `;
                }).join("")}
              </div>
            `}
          </div>
        `;
      }).join("")}
    </div>
  `;
}

function renderBuyerOrders() {
  const box = document.getElementById("buyerOrderList");
  if (!box) return;

  const q = document.getElementById("buyerOrderSearch")?.value.trim() || "";

  const filtered = db.buyerOrders.filter(order => {
    if (!shouldShowBuyerOrderByFilter(order)) return false;
    return includesText(buyerOrderSearchText(order), q);
  });

  box.innerHTML = renderBuyerTree(filtered, Boolean(q));
}

function renderHome() {
  const currentDate = new Date();
  const today = currentDate.toISOString().slice(0, 10);
  const currentMonth = today.slice(0, 7);
  const homeHero = db.homeHero || DEFAULT_HOME_HERO;
  const homeGreetings = homeHero.greetings || DEFAULT_HOME_HERO.greetings;

  const unpaidOrders = db.buyerOrders.filter(o => !o.paid);
  const totalAmount = db.buyerOrders.reduce((sum, o) => sum + Number(o.amount || 0), 0);
  const unpaidAmount = unpaidOrders.reduce((sum, o) => sum + Number(o.amount || 0), 0);
  const greeting = currentDate.getHours() < 5
    ? homeGreetings.lateNight
    : currentDate.getHours() < 12
      ? homeGreetings.morning
      : currentDate.getHours() < 18
        ? homeGreetings.afternoon
        : homeGreetings.evening;

  const eyebrowEl = document.getElementById("homeEyebrow");
  const greetingEl = document.getElementById("homeGreeting");
  const greetingMessageEl = document.getElementById("homeGreetingMessage");
  const dateEl = document.getElementById("homeDate");
  const summaryEl = document.getElementById("homeSummary");
  const versionEl = document.getElementById("appVersionLabel");
  if (eyebrowEl) eyebrowEl.textContent = homeHero.eyebrow;
  if (greetingEl) greetingEl.textContent = greeting;
  if (greetingMessageEl) greetingMessageEl.textContent = homeHero.message;
  if (dateEl) {
    dateEl.textContent = currentDate.toLocaleDateString("zh-TW", {
      month: "long",
      day: "numeric",
      weekday: "short"
    });
  }
  if (summaryEl) summaryEl.textContent = `${db.buyerOrders.length} 筆訂單 · ${unpaidOrders.length} 筆待付款`;
  if (versionEl) versionEl.textContent = `V${APP_VERSION.split(".")[0]}`;

  document.getElementById("statOrders").textContent = db.buyerOrders.length;
  document.getElementById("statUnpaid").textContent = unpaidOrders.length;
  document.getElementById("statNotOrdered").textContent = db.channelOrders.filter(o => o.status === "未下單").length;
  document.getElementById("statNotArrived").textContent = db.channelOrders.filter(o => o.status === "未到貨").length;
  document.getElementById("statTodayFansign").textContent = db.channelOrders.filter(o => o.fansignDate === today).length;
  document.getElementById("statMonthFansign").textContent = db.channelOrders.filter(o => (o.fansignDate || "").slice(0, 7) === currentMonth).length;

  const totalAmountEl = document.getElementById("statTotalAmount");
  const unpaidAmountEl = document.getElementById("statUnpaidAmount");
  if (totalAmountEl) totalAmountEl.textContent = money(totalAmount);
  if (unpaidAmountEl) unpaidAmountEl.textContent = money(unpaidAmount);
  renderReceiptStats();

  const alerts = document.getElementById("homeAlerts");
  const unpaid = unpaidOrders.length;
  const notOrdered = db.channelOrders.filter(o => o.status === "未下單").length;
  const notArrived = db.channelOrders.filter(o => o.status === "未到貨").length;
  const archived = db.buyerOrders.filter(o => isBuyerOrderArchived(o)).length;
  const unshipped = db.buyerOrders.filter(o => !isDeliveryComplete(o) && !isBuyerOrderArchived(o)).length;

  alerts.innerHTML = `
    <p><span class="badge red clickable-badge" onclick="goToUnpaidOrders()">未付款 ${unpaid}</span></p>
    <p><span class="badge orange">未下單通路 ${notOrdered}</span></p>
    <p><span class="badge blue">未到貨通路 ${notArrived}</span></p>
    <p><span class="badge orange">未出貨 ${unshipped}</span></p>
    <p><span class="badge green">已封存 ${archived}</span></p>
  `;

  renderUpcomingFansigns();
  renderChannelTimeline();
}

function renderReceiptStats() {
  const box = document.getElementById("buyerPurchaseStats");
  const receivedAmount = db.buyerOrders.filter(order => order.paid).reduce((sum, order) => sum + Number(order.amount || 0), 0);
  const buyerIds = [...new Set(db.buyerOrders.map(order => order.buyerId).filter(Boolean))];
  const paidBuyerIds = [...new Set(db.buyerOrders.filter(order => order.paid).map(order => order.buyerId).filter(Boolean))];

  const receivedEl = document.getElementById("statReceivedAmount");
  const paidBuyerEl = document.getElementById("statPaidBuyerCount");
  const buyerEl = document.getElementById("statBuyerCount");
  if (receivedEl) receivedEl.textContent = money(receivedAmount);
  if (paidBuyerEl) paidBuyerEl.textContent = paidBuyerIds.length;
  if (buyerEl) buyerEl.textContent = buyerIds.length;
  if (!box) return;

  if (buyerIds.length === 0) {
    box.innerHTML = `<p class="muted">尚無購買人訂單</p>`;
    return;
  }

  const rows = buyerIds.map(buyerId => {
    const orders = db.buyerOrders.filter(order => order.buyerId === buyerId);
    return {
      buyerId,
      name: nameOf("buyers", buyerId),
      orderCount: orders.length,
      qty: orders.reduce((sum, order) => sum + Number(order.qty || 0), 0),
      paidCount: orders.filter(order => order.paid).length,
      received: orders.filter(order => order.paid).reduce((sum, order) => sum + Number(order.amount || 0), 0)
    };
  }).sort((a, b) => compareDisplayNames(a.name, b.name));

  box.innerHTML = `
    <div class="receipt-table-wrap">
      <table class="receipt-table">
        <thead><tr><th>購買人</th><th>購買筆數</th><th>總數量</th><th>已付款</th><th>已收金額</th></tr></thead>
        <tbody>${rows.map(row => `
          <tr>
            <td>${escapeHtml(row.name)}</td>
            <td>${row.orderCount}</td>
            <td>${row.qty}</td>
            <td>${row.paidCount}/${row.orderCount}</td>
            <td>${money(row.received)}</td>
          </tr>
        `).join("")}</tbody>
      </table>
    </div>
  `;
}

function renderUpcomingFansigns() {
  const box = document.getElementById("upcomingFansigns");
  if (!box) return;

  const today = new Date().toISOString().slice(0, 10);
  const upcoming = db.channelOrders
    .filter(o => o.fansignDate && o.fansignDate >= today)
    .sort((a, b) => `${a.fansignDate} ${a.fansignTime}`.localeCompare(`${b.fansignDate} ${b.fansignTime}`))
    .slice(0, 5);

  if (upcoming.length === 0) {
    box.innerHTML = `<p class="muted">尚無即將到來的簽售</p>`;
    return;
  }

  box.innerHTML = upcoming.map(o => `
    <div class="list-item" style="grid-template-columns: 1fr;">
      <strong>${escapeHtml(channelOrderLabel(o))}</strong>
    </div>
  `).join("");
}

function renderSearch() {
  const box = document.getElementById("searchResults");
  const input = document.getElementById("globalSearch");
  const exclusiveChannelOnly = document.getElementById("exclusiveChannelOnly")?.checked;
  if (!box || !input) return;

  const q = input.value.trim();
  box.innerHTML = "";

  if (!q) {
    box.innerHTML = `<div class="card"><p class="muted">輸入關鍵字開始搜尋</p></div>`;
    return;
  }

  if (exclusiveChannelOnly) {
    const matchedChannels = db.channels
      .filter(channel => includesText(`${channel.name || ""} ${channel.alias || ""}`, q))
      .sort((a, b) => compareDisplayNames(a.name, b.name));

    if (matchedChannels.length === 0) {
      box.innerHTML = `
        <div class="card">
          <p class="muted">找不到符合「${escapeHtml(q)}」的通路，請輸入通路名稱或別稱。</p>
        </div>
      `;
      return;
    }

    const matchedChannelIds = new Set(matchedChannels.map(channel => channel.id));
    const ordersByBuyer = new Map();
    const batchPositions = new Map(db.batches.map((batch, index) => [normalizeText(batch.name), index]));
    const albumTypePositions = new Map(db.albumTypes.map((type, index) => [type.id, index]));

    db.buyerOrders.forEach(order => {
      if (!order.buyerId) return;
      if (!ordersByBuyer.has(order.buyerId)) ordersByBuyer.set(order.buyerId, []);
      ordersByBuyer.get(order.buyerId).push(order);
    });

    const exclusiveBuyers = [...ordersByBuyer.entries()]
      .map(([buyerId, orders]) => {
        const matchedOrders = orders.filter(order => {
          const channelOrder = byId("channelOrders", order.channelOrderId);
          return channelOrder && matchedChannelIds.has(channelOrder.channelId);
        });
        const hasOtherChannelOrder = orders.some(order => {
          const channelOrder = byId("channelOrders", order.channelOrderId);
          return !channelOrder || !matchedChannelIds.has(channelOrder.channelId);
        });

        if (matchedOrders.length === 0 || hasOtherChannelOrder) return null;

        return {
          buyerId,
          name: nameOf("buyers", buyerId),
          orderCount: matchedOrders.length,
          qty: matchedOrders.reduce((sum, order) => sum + Number(order.qty || 0), 0),
          amount: matchedOrders.reduce((sum, order) => sum + Number(order.amount || 0), 0),
          batches: [...new Set(matchedOrders.map(order => {
            const channelOrder = byId("channelOrders", order.channelOrderId);
            return String(channelOrder?.batch || "未設定批次").trim();
          }).filter(Boolean))].sort((a, b) => {
            const aPosition = batchPositions.get(normalizeText(a)) ?? Number.MAX_SAFE_INTEGER;
            const bPosition = batchPositions.get(normalizeText(b)) ?? Number.MAX_SAFE_INTEGER;
            return aPosition - bPosition || compareDisplayNames(a, b);
          }),
          albumTypes: [...new Map(matchedOrders.map(order => {
            const channelOrder = byId("channelOrders", order.channelOrderId);
            const albumTypeId = channelOrder?.albumTypeId || "";
            return [albumTypeId || `missing_${order.id}`, {
              id: albumTypeId,
              name: albumTypeId ? nameOf("albumTypes", albumTypeId) : "未設定專輯類型"
            }];
          })).values()].sort((a, b) => {
            const aPosition = albumTypePositions.get(a.id) ?? Number.MAX_SAFE_INTEGER;
            const bPosition = albumTypePositions.get(b.id) ?? Number.MAX_SAFE_INTEGER;
            return aPosition - bPosition || compareDisplayNames(a.name, b.name);
          })
        };
      })
      .filter(Boolean)
      .sort((a, b) => compareDisplayNames(a.name, b.name));

    box.innerHTML = `
      <div class="card exclusive-channel-results">
        <div class="exclusive-channel-summary">
          <div>
            <span class="badge blue">僅此通路</span>
            <strong>${matchedChannels.map(channel => escapeHtml(channelDisplayName(channel.id))).join("、")}</strong>
          </div>
          <span class="muted">符合 ${exclusiveBuyers.length} 人</span>
        </div>
        ${exclusiveBuyers.length ? exclusiveBuyers.map(item => `
          <div class="exclusive-channel-buyer">
            <div class="exclusive-channel-buyer-main">
              <strong>👤 ${escapeHtml(item.name)}</strong>
              <small>📦 批次：${item.batches.map(batch => escapeHtml(batch)).join("、")}</small>
              <small>💿 專輯類型：${item.albumTypes.map(type => escapeHtml(type.name)).join("、")}</small>
            </div>
            <span>${item.orderCount} 筆｜${item.qty} 張｜${money(item.amount)}</span>
          </div>
        `).join("") : `<p class="muted">目前沒有只在這個通路有訂單的購買人。</p>`}
      </div>
    `;
    return;
  }

  const results = [];

  db.buyers.forEach(b => {
    if (includesText(b.name, q)) results.push(`👤 ${b.name}`);
  });

  db.channelOrders.forEach(o => {
    const label = channelOrderLabel(o);
    if (includesText(label, q)) results.push(`📦 ${label}`);
  });

  db.buyerOrders.forEach(o => {
    const co = byId("channelOrders", o.channelOrderId);
    const text = `${nameOf("buyers", o.buyerId)} ${co ? channelOrderLabel(co) : ""}`;
    if (includesText(text, q)) results.push(`🛒 ${text}`);
  });

  box.innerHTML = `
    <div class="card">
      ${results.length ? results.map(r => `<p>${escapeHtml(r)}</p>`).join("") : "<p class='muted'>找不到結果</p>"}
    </div>
  `;
}

function renderAutoBackups() {
  const box = document.getElementById("autoBackupList");
  if (!box) return;

  const backups = getAutoBackups();

  if (backups.length === 0) {
    box.innerHTML = `<p class="muted">目前還沒有自動備份</p>`;
    return;
  }

  box.innerHTML = backups.map(item => `
    <div class="backup-item">
      <div class="backup-time">${escapeHtml(item.time)}</div>
      <div class="backup-actions">
        <button class="secondary-btn" onclick="restoreAutoBackup('${item.id}')">還原</button>
        <button class="danger-btn" onclick="deleteAutoBackup('${item.id}')">刪除</button>
      </div>
    </div>
  `).join("");
}

function renderChannelTimeline() {
  const box = document.getElementById("channelTimeline");
  const count = document.getElementById("channelTimelineCount");
  if (!box) return;

  const orders = [...db.channelOrders]
    .filter(order => !selectedChannelArtistId || order.artistId === selectedChannelArtistId)
    .filter(o => o.fansignDate)
    .sort((a, b) => `${a.fansignDate} ${a.fansignTime}`.localeCompare(`${b.fansignDate} ${b.fansignTime}`));

  if (count) count.textContent = `${orders.length} 筆`;

  if (orders.length === 0) {
    box.innerHTML = `<p class="muted">尚無簽售時間資料</p>`;
    return;
  }

  box.innerHTML = orders.map(order => `
    <div class="timeline-item">
      <div class="timeline-date">${escapeHtml(order.fansignDate)} ${escapeHtml(order.fansignTime || "")}</div>
      <div>${escapeHtml(channelOrderLabel(order))}</div>
      <div class="muted">狀態：${escapeHtml(order.status)}｜總下單 ${order.totalQty}｜已登記 ${registeredQty(order.id)}</div>
    </div>
  `).join("");
}

function ensureOrderConfirmation(order) {
  if (!order.confirmation) {
    order.confirmation = {
      paymentConfirmedAt: "",
      qtyConfirmed: false,
      amountConfirmed: false
    };
  }
  return order.confirmation;
}

function toggleOrderConfirmation(orderId, field) {
  const order = byId("buyerOrders", orderId);
  if (!order) return;
  const confirmation = ensureOrderConfirmation(order);

  if (field === "payment") {
    confirmation.paymentConfirmedAt = confirmation.paymentConfirmedAt ? "" : now();
    if (confirmation.paymentConfirmedAt) order.paid = true;
  } else if (field === "qty") {
    confirmation.qtyConfirmed = !confirmation.qtyConfirmed;
  } else if (field === "amount") {
    confirmation.amountConfirmed = !confirmation.amountConfirmed;
  }

  order.updatedAt = now();
  saveData();
  renderAll();
}

function confirmationTimeLabel(value) {
  if (!value) return "確認付款時間";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "✓ 已確認付款時間" : `✓ ${date.toLocaleString("zh-TW", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })}`;
}

function isOrderConfirmationComplete(order) {
  const confirmation = ensureOrderConfirmation(order);
  return Boolean(confirmation.paymentConfirmedAt && confirmation.qtyConfirmed && confirmation.amountConfirmed);
}

function confirmationOrderHtml(order, options = {}) {
  const confirmation = ensureOrderConfirmation(order);
  const channelOrder = byId("channelOrders", order.channelOrderId);
  const completed = isOrderConfirmationComplete(order);
  const referenceTime = confirmation.paymentConfirmedAt || order.createdAt || "";
  return `
    <div class="confirmation-item ${completed ? "completed" : ""}">
      <div class="confirmation-title">
        <strong>${completed ? "✅" : "⏳"} ${escapeHtml(nameOf("buyers", order.buyerId))}</strong>
        <span>${channelOrder ? escapeHtml(channelOrderLabel(channelOrder)) : "通路訂單不存在"}</span>
      </div>
      <div class="confirmation-values">
        <span>數量：${order.qty}</span>
        <span>金額：${money(order.amount)}</span>
        <span>付款：${order.paid ? "已付款" : "未付款"}</span>
      </div>
      ${options.showReferenceTime ? `<p class="muted">比對時間：${escapeHtml(confirmationTimeLabel(referenceTime).replace(/^✓ /, ""))}${options.matchNote ? `｜${escapeHtml(options.matchNote)}` : ""}</p>` : ""}
      <div class="confirmation-actions">
        <button class="confirmation-btn ${confirmation.paymentConfirmedAt ? "done" : ""}" onclick="toggleOrderConfirmation('${order.id}','payment')">${confirmationTimeLabel(confirmation.paymentConfirmedAt)}</button>
        <button class="confirmation-btn ${confirmation.qtyConfirmed ? "done" : ""}" onclick="toggleOrderConfirmation('${order.id}','qty')">${confirmation.qtyConfirmed ? "✓ 數量已確認" : "確認數量"}</button>
        <button class="confirmation-btn ${confirmation.amountConfirmed ? "done" : ""}" onclick="toggleOrderConfirmation('${order.id}','amount')">${confirmation.amountConfirmed ? "✓ 金額已確認" : "確認金額"}</button>
      </div>
      ${options.showEdit ? `<button class="secondary-btn" onclick="openBuyerOrderForm('${order.id}')">開啟這筆訂單</button>` : ""}
    </div>
  `;
}

function renderConfirmationCenter() {
  const box = document.getElementById("orderConfirmationCenter");
  if (!box) return;
  const orders = db.buyerOrders
    .filter(order => !isOrderConfirmationComplete(order))
    .sort((a, b) => compareDisplayNames(nameOf("buyers", a.buyerId), nameOf("buyers", b.buyerId)));
  box.innerHTML = orders.length
    ? `<div class="confirmation-list">${orders.map(order => confirmationOrderHtml(order)).join("")}</div>`
    : `<p class="muted">目前沒有待確認訂單。</p>`;
  renderConfirmationArchive();
}

function findConfirmationMatches() {
  const box = document.getElementById("confirmationMatchResults");
  if (!box) return;
  const name = document.getElementById("confirmationFindName")?.value.trim() || "";
  const timeValue = document.getElementById("confirmationFindTime")?.value || "";
  const qtyValue = document.getElementById("confirmationFindQty")?.value || "";
  const amountValue = document.getElementById("confirmationFindAmount")?.value || "";
  if (!name && !timeValue && qtyValue === "" && amountValue === "") {
    box.innerHTML = `<p class="quick-preview-warning">請至少輸入一項收款資料。</p>`;
    return;
  }

  const targetTime = timeValue ? new Date(timeValue).getTime() : null;
  const targetQty = qtyValue === "" ? null : Number(qtyValue);
  const targetAmount = amountValue === "" ? null : Number(amountValue);
  const ranked = db.buyerOrders.map(order => {
    const confirmation = ensureOrderConfirmation(order);
    const orderTime = new Date(confirmation.paymentConfirmedAt || order.createdAt || 0).getTime();
    const timeDiff = targetTime === null || Number.isNaN(orderTime) ? Number.POSITIVE_INFINITY : Math.abs(orderTime - targetTime);
    let score = 0;
    if (name) {
      const buyerName = nameOf("buyers", order.buyerId);
      if (sameText(buyerName, name)) score += 60;
      else if (includesText(buyerName, name)) score += 30;
      else score -= 30;
    }
    if (targetQty !== null) score += Number(order.qty) === targetQty ? 25 : -10;
    if (targetAmount !== null) score += Number(order.amount) === targetAmount ? 25 : -10;
    const matchNote = [
      targetQty === null ? "" : (Number(order.qty) === targetQty ? "數量相符" : "數量不同"),
      targetAmount === null ? "" : (Number(order.amount) === targetAmount ? "金額相符" : "金額不同")
    ].filter(Boolean).join("、");
    return { order, score, timeDiff, matchNote };
  }).sort((a, b) => {
    if (targetTime !== null && a.timeDiff !== b.timeDiff) return a.timeDiff - b.timeDiff;
    if (a.score !== b.score) return b.score - a.score;
    return compareDisplayNames(nameOf("buyers", a.order.buyerId), nameOf("buyers", b.order.buyerId));
  }).slice(0, 12);

  box.innerHTML = ranked.length
    ? `<div class="confirmation-match-heading">最可能的對應訂單（時間優先）</div><div class="confirmation-list">${ranked.map(item => confirmationOrderHtml(item.order, { showReferenceTime: true, showEdit: true, matchNote: item.matchNote })).join("")}</div>`
    : `<p class="muted">找不到可能的訂單。</p>`;
}

function renderConfirmationArchive() {
  const box = document.getElementById("confirmationArchiveList");
  if (!box) return;
  const q = document.getElementById("confirmationArchiveSearch")?.value.trim() || "";
  const orders = db.buyerOrders
    .filter(isOrderConfirmationComplete)
    .filter(order => {
      const confirmation = ensureOrderConfirmation(order);
      const channelOrder = byId("channelOrders", order.channelOrderId);
      return includesText(`${nameOf("buyers", order.buyerId)} ${channelOrder ? channelOrderLabel(channelOrder) : ""} ${order.qty} ${order.amount} ${confirmation.paymentConfirmedAt}`, q);
    })
    .sort((a, b) => String(ensureOrderConfirmation(b).paymentConfirmedAt).localeCompare(String(ensureOrderConfirmation(a).paymentConfirmedAt)));
  box.innerHTML = orders.length
    ? `<div class="confirmation-list">${orders.map(order => confirmationOrderHtml(order)).join("")}</div>`
    : `<p class="muted">目前沒有符合的已確認封存訂單。</p>`;
}

function isChannelOrderCompletionEligible(order) {
  if (!order || Number(order.totalQty || 0) <= 0) return false;
  const relatedOrders = buyerOrdersForChannel(order.id);
  if (relatedOrders.length === 0) return false;
  const registrationComplete = registeredQty(order.id) >= Number(order.totalQty || 0);
  const allShipped = relatedOrders.every(buyerOrder => deliveryState(buyerOrder).shipped);
  return registrationComplete && allShipped;
}

function completionGroupedOrderIds() {
  return new Set((db.completionGroups || []).flatMap(group => group.channelOrderIds || []));
}

function getUngroupedEligibleCompletionOrders() {
  const groupedIds = completionGroupedOrderIds();
  return db.channelOrders
    .filter(order => !groupedIds.has(order.id) && isChannelOrderCompletionEligible(order))
    .sort((a, b) => compareDisplayNames(channelOrderLabel(a), channelOrderLabel(b)));
}

function toggleCompletionPromptNewGroup() {
  const select = document.getElementById("completionPromptGroup");
  const field = document.getElementById("completionPromptNewNameField");
  if (field) field.style.display = select?.value === "__new__" ? "" : "none";
}

function openCompletionAssignmentPrompt() {
  const eligible = getUngroupedEligibleCompletionOrders();
  if (eligible.length === 0) return;
  const groups = [...(db.completionGroups || [])].sort((a, b) => compareDisplayNames(a.name, b.name));
  const defaultToNew = groups.length === 0;

  openModal("⚠️ 有完成訂單尚未分類", `
    <p class="muted">以下通路訂單已登記完成且全部出貨，請選擇要放入的完成群組。</p>
    <div class="completion-selector completion-prompt-list">
      ${eligible.map(order => `<label><input type="checkbox" name="completionPromptOrder" value="${order.id}" checked> <span>${channelOrderIdentityHtml(order)}</span></label>`).join("")}
    </div>
    <div class="form-field">
      <label>放入群組</label>
      <select id="completionPromptGroup" onchange="toggleCompletionPromptNewGroup()">
        ${groups.map(group => `<option value="${group.id}">${escapeHtml(group.name)}</option>`).join("")}
        <option value="__new__" ${defaultToNew ? "selected" : ""}>＋ 建立新群組</option>
      </select>
    </div>
    <div id="completionPromptNewNameField" class="form-field" style="display:${defaultToNew ? "block" : "none"}">
      <label>新群組名稱</label>
      <input id="completionPromptNewName" placeholder="例如 Yuju 七月場">
    </div>
    <button class="primary-btn" onclick="assignCompletionPromptOrders()">確認放入群組</button>
  `);
}

function assignCompletionPromptOrders() {
  const selectedIds = [...document.querySelectorAll("input[name='completionPromptOrder']:checked")].map(item => item.value);
  const groupValue = document.getElementById("completionPromptGroup")?.value || "";
  if (selectedIds.length === 0) return alert("請至少選擇一筆通路訂單");

  const eligibleIds = new Set(getUngroupedEligibleCompletionOrders().map(order => order.id));
  const validIds = selectedIds.filter(id => eligibleIds.has(id));
  if (validIds.length !== selectedIds.length) return alert("部分訂單已不符合完成條件，請重新開啟提醒");

  let group;
  if (groupValue === "__new__") {
    const name = document.getElementById("completionPromptNewName")?.value.trim().replace(/\s+/g, " ") || "";
    if (!name) return alert("請輸入新群組名稱");
    group = { id: uid("completionGroup"), name, channelOrderIds: [], createdAt: now(), updatedAt: now() };
    db.completionGroups.push(group);
  } else {
    group = (db.completionGroups || []).find(item => item.id === groupValue);
    if (!group) return alert("找不到選擇的完成群組");
  }

  group.channelOrderIds = [...new Set([...(group.channelOrderIds || []), ...validIds])];
  group.updatedAt = now();
  validIds.forEach(id => {
    const order = byId("channelOrders", id);
    if (order) {
      order.status = "已完成";
      order.updatedAt = now();
    }
  });
  saveData();
  closeModal();
  renderAll();
}

function createCompletionGroup() {
  const input = document.getElementById("completionGroupName");
  const name = input?.value.trim().replace(/\s+/g, " ") || "";
  const selectedIds = [...document.querySelectorAll("input[name='completionOrder']:checked")].map(item => item.value);

  if (!name) return alert("請輸入完成群組名稱");
  if (selectedIds.length === 0) return alert("請至少選擇一筆通路訂單");

  const validIds = selectedIds.filter(id => isChannelOrderCompletionEligible(byId("channelOrders", id)));
  if (validIds.length !== selectedIds.length) {
    alert("部分訂單已不符合完成條件，請重新選擇");
    renderCompletionCenter();
    return;
  }

  db.completionGroups.push({
    id: uid("completionGroup"),
    name,
    channelOrderIds: validIds,
    createdAt: now(),
    updatedAt: now()
  });
  validIds.forEach(id => {
    const order = byId("channelOrders", id);
    if (order) {
      order.status = "已完成";
      order.updatedAt = now();
    }
  });
  if (input) input.value = "";
  saveData();
  renderAll();
}

function deleteCompletionGroup(groupId) {
  const group = (db.completionGroups || []).find(item => item.id === groupId);
  if (!group || !confirm(`確定刪除完成群組「${group.name}」嗎？`)) return;
  db.completionGroups = db.completionGroups.filter(item => item.id !== groupId);
  saveData();
  renderAll();
}

function renderCompletionCenter() {
  const eligibleBox = document.getElementById("completionEligibleOrders");
  const groupBox = document.getElementById("completionGroupList");
  if (!eligibleBox || !groupBox) return;

  const eligible = getUngroupedEligibleCompletionOrders();

  eligibleBox.innerHTML = eligible.length
    ? `<div class="completion-selector"><strong>可加入完成群組</strong>${eligible.map(order => `
        <label><input type="checkbox" name="completionOrder" value="${order.id}"> <span>${channelOrderIdentityHtml(order)}</span></label>
      `).join("")}</div>`
    : `<p class="muted">目前沒有「登記完成且全部出貨」的通路訂單。</p>`;

  const groups = [...(db.completionGroups || [])].sort((a, b) => compareDisplayNames(a.name, b.name));
  groupBox.innerHTML = groups.length ? `
    <div class="completion-groups">
      ${groups.map(group => {
        const orders = (group.channelOrderIds || []).map(id => byId("channelOrders", id)).filter(Boolean).sort((a, b) => compareDisplayNames(channelOrderLabel(a), channelOrderLabel(b)));
        const channelNames = [...new Set(orders.map(order => channelDisplayName(order.channelId)))];
        const channelSummary = channelNames.length ? `｜通路：${channelNames.join("、")}` : "";
        return `<details class="completion-tree-group">
          <summary>🏁 ${escapeHtml(group.name)}${escapeHtml(channelSummary)} <span>${orders.length} 筆</span></summary>
          <div class="completion-tree-body">
            ${orders.length ? orders.map(order => `<div class="completion-order-row">${channelOrderIdentityHtml(order)}<small>總數 ${order.totalQty}｜已登記 ${registeredQty(order.id)}</small></div>`).join("") : `<p class="muted">群組中的通路訂單已不存在</p>`}
            <button class="danger-btn" onclick="deleteCompletionGroup('${group.id}')">刪除這個群組</button>
          </div>
        </details>`;
      }).join("")}
    </div>
  ` : `<p class="muted">尚未建立完成群組。</p>`;
}

function exportBackup() {
  const item = createBackup("JSON 匯出備份", "manual");
  const box = document.getElementById("backupBox");
  if (box) box.value = item.data;
  renderBackupCenter();
  alert(`JSON 備份已產生，並已存入備份中心：${item.name}`);
}

function downloadBackupFile() {
  const item = createBackup("JSON 檔案備份", "manual");
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const filename = `fansign-manager-backup-${timestamp}.json`;
  const blob = new Blob([item.data], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  renderBackupCenter();

  const status = document.getElementById("backupExportStatus");
  if (status) status.textContent = `已下載備份檔案：${filename}`;
}

function importBackup() {
  try {
    const raw = document.getElementById("backupBox").value.trim();
    if (!raw) return alert("請貼上備份資料");
    createBackup("匯入前自動備份", "manual");
    isRestoringBackup = true;
    db = normalizeLoadedData({ ...structuredClone(defaultData), ...JSON.parse(raw) });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    isRestoringBackup = false;
    renderAll();
    alert("還原成功");
  } catch (error) {
    alert("還原失敗，請確認格式");
  }
}

function clearAll() {
  if (!confirm("確定清空全部資料嗎？這不能復原。")) return;
  createBackup("清空前自動備份", "manual");
  isRestoringBackup = true;
  db = structuredClone(defaultData);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  isRestoringBackup = false;
  renderAll();
}

function renderHomeHeroSettings() {
  const homeHero = db.homeHero || DEFAULT_HOME_HERO;
  const greetings = homeHero.greetings || DEFAULT_HOME_HERO.greetings;
  const values = {
    homeEyebrowInput: homeHero.eyebrow,
    homeGreetingLateNightInput: greetings.lateNight,
    homeGreetingMorningInput: greetings.morning,
    homeGreetingAfternoonInput: greetings.afternoon,
    homeGreetingEveningInput: greetings.evening,
    homeGreetingMessageInput: homeHero.message
  };

  Object.entries(values).forEach(([id, value]) => {
    const input = document.getElementById(id);
    if (input) input.value = value;
  });
}

function saveHomeHeroSettings() {
  const readValue = (id, fallback) => document.getElementById(id)?.value.trim() || fallback;
  db.homeHero = {
    eyebrow: readValue("homeEyebrowInput", DEFAULT_HOME_HERO.eyebrow),
    message: readValue("homeGreetingMessageInput", DEFAULT_HOME_HERO.message),
    greetings: {
      lateNight: readValue("homeGreetingLateNightInput", DEFAULT_HOME_HERO.greetings.lateNight),
      morning: readValue("homeGreetingMorningInput", DEFAULT_HOME_HERO.greetings.morning),
      afternoon: readValue("homeGreetingAfternoonInput", DEFAULT_HOME_HERO.greetings.afternoon),
      evening: readValue("homeGreetingEveningInput", DEFAULT_HOME_HERO.greetings.evening)
    }
  };
  saveData();
  renderHome();
  renderHomeHeroSettings();
  const status = document.getElementById("homeCopySettingsStatus");
  if (status) status.textContent = "首頁文字已更新，可回首頁查看。";
}

function resetHomeHeroSettings() {
  if (!confirm("確定要把首頁文字恢復成預設內容嗎？")) return;
  db.homeHero = structuredClone(DEFAULT_HOME_HERO);
  saveData();
  renderHome();
  renderHomeHeroSettings();
  const status = document.getElementById("homeCopySettingsStatus");
  if (status) status.textContent = "首頁文字已恢復預設。";
}

function renderAll() {
  try {
    renderHome();
    renderHomeHeroSettings();
  } catch (error) {
    console.warn("renderHome error", error);
  }

  try {
    renderMasterList("artists", "artistList");
    renderMasterList("channels", "channelList");
    renderMasterList("albumTypes", "albumTypeList");
    renderMasterList("albumVersions", "albumVersionList");
    renderMasterList("batches", "batchList");
    renderMasterList("buyers", "buyerList");
  } catch (error) {
    console.warn("renderMasterList error", error);
  }

  try {
    renderChannelArtistPortals();
    renderChannelOrders();
    renderBuyerOrders();
    renderBuyerBundles();
    renderBuyerArrivalAlerts();
    renderBuyerDeliveryStage();
    renderReadyShipping();
    renderSearch();
    renderChannelTimeline();
    renderBackupCenter();
    renderConfirmationCenter();
    renderCompletionCenter();
  } catch (error) {
    console.warn("render page error", error);
  }

  bindSubviewNavigationButtons();
  saveData();
}

function forceRenderSettingsLists() {
  renderMasterList("artists", "artistList");
  renderMasterList("channels", "channelList");
  renderMasterList("albumTypes", "albumTypeList");
  renderMasterList("albumVersions", "albumVersionList");
  renderMasterList("batches", "batchList");
  renderMasterList("buyers", "buyerList");
}

document.addEventListener("DOMContentLoaded", () => {
  renderAll();
  forceRenderSettingsLists();
});

renderAll();
