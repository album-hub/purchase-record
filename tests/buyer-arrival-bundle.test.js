const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const projectRoot = path.resolve(__dirname, "..");

function storageMock() {
  const values = new Map();
  return {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key)
  };
}

function classListMock() {
  const values = new Set();
  return {
    add: value => values.add(value),
    remove: value => values.delete(value),
    toggle(value, force) {
      if (force === true) values.add(value);
      else if (force === false) values.delete(value);
      else if (values.has(value)) values.delete(value);
      else values.add(value);
    },
    contains: value => values.has(value)
  };
}

function createContext() {
  const elements = new Map();
  const arrivalSection = { classList: classListMock() };
  const document = {
    readyState: "loading",
    addEventListener() {},
    getElementById: id => elements.get(id) || null,
    querySelector: selector => selector === ".buyer-arrival-alert-section" ? arrivalSection : null,
    querySelectorAll: () => []
  };
  const context = vm.createContext({
    console: { ...console, warn() {} },
    document,
    localStorage: storageMock(),
    structuredClone,
    URL,
    Blob,
    navigator: { onLine: true, clipboard: { writeText: async () => {} } },
    alert() {},
    confirm: () => true,
    prompt: () => null,
    setTimeout,
    clearTimeout,
    setInterval: () => 1,
    clearInterval() {}
  });
  context.window = context;
  context.__elements = elements;
  context.__arrivalSection = arrivalSection;
  for (const file of ["js/config.js", "js/utils.js", "app.js"]) {
    vm.runInContext(fs.readFileSync(path.join(projectRoot, file), "utf8"), context, { filename: file });
  }
  return context;
}

function testData() {
  return {
    artists: [{ id: "artist-1", name: "Yerin" }],
    channels: [{ id: "channel-1", name: "A通路" }, { id: "channel-2", name: "B通路" }],
    albumTypes: [],
    albumVersions: [
      { id: "version-jewel", name: "Jewel Case" },
      { id: "version-photo", name: "Photobook" }
    ],
    batches: [],
    buyers: [{ id: "buyer-1", name: "小明" }],
    channelOrders: [
      { id: "channel-order-1", artistId: "artist-1", channelId: "channel-1", albumVersionId: "version-jewel", batch: "第一批", status: "已到貨" },
      { id: "channel-order-2", artistId: "artist-1", channelId: "channel-2", albumVersionId: "version-photo", batch: "第二批", status: "已完成" }
    ],
    buyerOrders: [
      { id: "buyer-order-1", buyerId: "buyer-1", channelOrderId: "channel-order-1", qty: 1, amount: 200, paid: true, delivery: { market: false, ordered: false, shipped: false } },
      { id: "buyer-order-2", buyerId: "buyer-1", channelOrderId: "channel-order-2", qty: 2, amount: 350, paid: true, delivery: { market: false, ordered: false, shipped: false } }
    ],
    buyerBundles: [],
    completionGroups: [],
    homeHero: {}
  };
}

function renderWith(context, data) {
  const list = { innerHTML: "" };
  const count = { textContent: "" };
  context.__elements.set("buyerArrivalAlertList", list);
  context.__elements.set("buyerArrivalAlertCount", count);
  context.__testDb = structuredClone(data);
  vm.runInContext("db = __testDb; renderBuyerArrivalAlerts();", context);
  return { list, count };
}

test("all-arrived reminder offers a prefilled quick bundle", () => {
  const context = createContext();
  const result = renderWith(context, testData());
  assert.equal(result.count.textContent, "1 組");
  assert.match(result.list.innerHTML, /快速建立匯集訂單/);

  vm.runInContext("__capturedBundleOptions = null; openBuyerBundleForm = options => { __capturedBundleOptions = options; }; quickCreateBuyerBundleFromArrival('buyer-1', 'artist-1');", context);
  const options = JSON.parse(vm.runInContext("JSON.stringify(__capturedBundleOptions)", context));
  assert.equal(options.buyerId, "buyer-1");
  assert.deepEqual(options.orderIds.sort(), ["buyer-order-1", "buyer-order-2"]);
  assert.match(options.name, /小明.*Yerin.*全數到貨/);
});

test("orders with a marketplace step no longer appear in all-arrived reminders", () => {
  const context = createContext();
  const data = testData();
  data.buyerOrders[0].delivery.market = true;
  const result = renderWith(context, data);
  assert.equal(result.count.textContent, "0 組");
  assert.doesNotMatch(result.list.innerHTML, /快速建立匯集訂單/);
});

test("orders in a bundle with a marketplace URL no longer appear in reminders", () => {
  const context = createContext();
  const data = testData();
  data.buyerBundles.push({
    id: "bundle-1",
    buyerId: "buyer-1",
    buyerOrderIds: ["buyer-order-1", "buyer-order-2"],
    marketUrl: "https://myship.7-11.com.tw/example"
  });
  const result = renderWith(context, data);
  assert.equal(result.count.textContent, "0 組");
  assert.doesNotMatch(result.list.innerHTML, /快速建立匯集訂單/);
});

test("buyer bundle notes are normalized, saved, and rendered", () => {
  const context = createContext();
  const data = testData();
  data.buyerBundles.push({
    id: "bundle-1",
    buyerId: "buyer-1",
    name: "小明多通路",
    buyerOrderIds: ["buyer-order-1", "buyer-order-2"]
  });
  context.__testDb = structuredClone(data);
  vm.runInContext("db = normalizeLoadedData(__testDb);", context);
  assert.equal(vm.runInContext("db.buyerBundles[0].note", context), "");

  context.__elements.set("buyerBundleNoteEditor", { value: "請和下一批一起寄" });
  vm.runInContext("saveData = () => {}; closeModal = () => {}; renderAll = () => {}; saveBuyerBundleNote('bundle-1');", context);
  assert.equal(vm.runInContext("db.buyerBundles[0].note", context), "請和下一批一起寄");
  assert.match(vm.runInContext("renderBuyerBundleNote(db.buyerBundles[0])", context), /請和下一批一起寄/);
});

test("buyer bundle marketplace status updates every original order", () => {
  const context = createContext();
  const data = testData();
  data.buyerBundles.push({
    id: "bundle-1",
    buyerId: "buyer-1",
    name: "小明多通路",
    buyerOrderIds: ["buyer-order-1", "buyer-order-2"]
  });
  context.__testDb = structuredClone(data);
  vm.runInContext("db = normalizeLoadedData(__testDb); saveData = () => {}; renderAll = () => {}; setBuyerBundleMarket('bundle-1', true);", context);
  assert.deepEqual(JSON.parse(vm.runInContext("JSON.stringify(db.buyerOrders.map(order => order.delivery.market))", context)), [true, true]);
  assert.match(vm.runInContext("renderBuyerBundleShippingControl(db.buyerBundles[0], buyerBundleOrders(db.buyerBundles[0]))", context), /取消賣場/);

  vm.runInContext("setBuyerBundleMarket('bundle-1', false);", context);
  assert.deepEqual(JSON.parse(vm.runInContext("JSON.stringify(db.buyerOrders.map(order => order.delivery.market))", context)), [false, false]);
});

test("buyer bundle ordered status updates every original order", () => {
  const context = createContext();
  const data = testData();
  data.buyerBundles.push({
    id: "bundle-1",
    buyerId: "buyer-1",
    name: "小明多通路",
    buyerOrderIds: ["buyer-order-1", "buyer-order-2"]
  });
  context.__testDb = structuredClone(data);
  vm.runInContext("db = normalizeLoadedData(__testDb); saveData = () => {}; renderAll = () => {}; setBuyerBundleOrdered('bundle-1', true);", context);
  assert.deepEqual(JSON.parse(vm.runInContext("JSON.stringify(db.buyerOrders.map(order => order.delivery.ordered))", context)), [true, true]);
  assert.match(vm.runInContext("renderBuyerBundleShippingControl(db.buyerBundles[0], buyerBundleOrders(db.buyerBundles[0]))", context), /取消下單/);

  vm.runInContext("setBuyerBundleOrdered('bundle-1', false);", context);
  assert.deepEqual(JSON.parse(vm.runInContext("JSON.stringify(db.buyerOrders.map(order => order.delivery.ordered))", context)), [false, false]);
});

test("ready-to-ship packing totals shrink when a single order is packed", () => {
  const context = createContext();
  const data = testData();
  data.buyerOrders.forEach(order => { order.delivery.market = true; });
  const ids = [
    "readyShippingPortalCount", "readyPackingList", "readyPackedList", "readyShippingPackingSummary",
    "readyShippingSearch", "readyShippingSummaryCount", "readyPackingCount", "readyPackedCount"
  ];
  ids.forEach(id => context.__elements.set(id, { innerHTML: "", textContent: "", value: "" }));
  context.__testDb = structuredClone(data);
  vm.runInContext("db = normalizeLoadedData(__testDb); saveData = () => {}; renderAll = () => renderReadyShipping(); renderReadyShipping();", context);
  assert.equal(context.__elements.get("readyShippingSummaryCount").textContent, "3 張");
  assert.match(context.__elements.get("readyShippingPackingSummary").innerHTML, /Jewel Case/);
  assert.match(context.__elements.get("readyShippingPackingSummary").innerHTML, /Photobook/);

  vm.runInContext("setBuyerOrderPacked('buyer-order-1', true);", context);
  assert.equal(context.__elements.get("readyShippingSummaryCount").textContent, "2 張");
  assert.equal(context.__elements.get("readyPackingCount").textContent, "1 組");
  assert.equal(context.__elements.get("readyPackedCount").textContent, "1 組");
});

test("ready-to-ship workspace shows a bundle once instead of duplicating its orders", () => {
  const context = createContext();
  const data = testData();
  data.buyerOrders.forEach(order => { order.delivery.market = true; });
  data.buyerBundles.push({
    id: "bundle-1",
    buyerId: "buyer-1",
    name: "小明多通路",
    buyerOrderIds: ["buyer-order-1", "buyer-order-2"]
  });
  context.__testDb = structuredClone(data);
  vm.runInContext("db = normalizeLoadedData(__testDb);", context);
  const items = JSON.parse(vm.runInContext("JSON.stringify(readyShippingItems().map(item => ({ type: item.type, count: item.orders.length })))", context));
  assert.deepEqual(items, [{ type: "bundle", count: 2 }]);
});

test("single ready-to-ship orders can save and render their own marketplace link", () => {
  const context = createContext();
  const data = testData();
  data.buyerOrders[0].delivery.market = true;
  context.__testDb = structuredClone(data);
  context.prompt = () => "myship.7-11.com.tw/single-order";
  vm.runInContext("db = normalizeLoadedData(__testDb); saveData = () => {}; renderAll = () => {}; promptBuyerOrderMarketUrl('buyer-order-1');", context);

  assert.equal(vm.runInContext("db.buyerOrders[0].marketUrl", context), "https://myship.7-11.com.tw/single-order");
  assert.equal(vm.runInContext("db.buyerOrders[0].delivery.market", context), true);
  assert.match(vm.runInContext("renderBuyerOrderMarketButton(db.buyerOrders[0])", context), /複製賣貨便連結/);
});

test("shipped legacy orders migrate as already packed", () => {
  const context = createContext();
  const data = testData();
  data.buyerOrders[0].shipped = true;
  data.buyerOrders[0].delivery = { market: true, ordered: true, shipped: true };
  context.__testDb = structuredClone(data);
  assert.equal(vm.runInContext("normalizeLoadedData(__testDb).buyerOrders[0].delivery.packed", context), true);
});

test("album version can be applied only to manually selected channel orders", () => {
  const context = createContext();
  const data = testData();
  data.albumTypes = [{ id: "type-1", name: "一般版" }];
  data.channelOrders = [
    { id: "co-1", artistId: "artist-1", channelId: "channel-1", albumTypeId: "type-1", albumVersionId: "version-photo", batch: "第一批" },
    { id: "co-2", artistId: "artist-1", channelId: "channel-2", albumTypeId: "type-1", albumVersionId: "", batch: "第一批" },
    { id: "co-3", artistId: "artist-1", channelId: "channel-2", albumTypeId: "type-1", albumVersionId: "version-photo", batch: "第二批" }
  ];
  context.__testDb = structuredClone(data);
  const result = vm.runInContext(`
    db = __testDb;
    JSON.stringify(applyAlbumVersionToOrders(["co-1", "co-3"], "version-jewel"));
  `, context);

  assert.deepEqual(JSON.parse(result), { selected: 2, changed: 2 });
  const versions = JSON.parse(vm.runInContext("JSON.stringify(db.channelOrders.map(order => order.albumVersionId))", context));
  assert.deepEqual(versions, ["version-jewel", "", "version-jewel"]);
});
