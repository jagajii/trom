"use strict";

// 実行: node --test tests/logic.test.js
// ブラウザなしで app.js のロジックを確認するためのテスト。

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const candidatesCode = fs.readFileSync(path.join(root, "candidates.js"), "utf8");
const appCode = fs.readFileSync(path.join(root, "app.js"), "utf8");

function makeElement() {
  return {
    style: {},
    dataset: {},
    classList: { toggle() {} },
    setAttribute() {},
    addEventListener() {},
    textContent: "",
    innerHTML: "",
    disabled: false,
    hidden: false,
  };
}

function loadApp({ storage = {}, href = "https://example.com/trom/" } = {}) {
  const elements = {};
  const slotButtons = ["morning", "lunch", "dinner"].map((slot) => {
    const el = makeElement();
    el.dataset.slot = slot;
    return el;
  });

  // dialog要素の代わり。Escで閉じると returnValue は変わらない、という
  // ブラウザの挙動を再現する。
  const dialog = makeElement();
  dialog.returnValue = "";
  dialog.listeners = {};
  dialog.addEventListener = (name, fn) => {
    dialog.listeners[name] = fn;
  };
  dialog.removeEventListener = (name) => {
    delete dialog.listeners[name];
  };
  dialog.showModal = () => {};
  dialog.close = (value) => {
    if (value !== undefined) dialog.returnValue = value;
    dialog.listeners.close?.();
  };
  dialog.pressEsc = () => {
    dialog.listeners.close?.();
  };
  elements.confirmDialog = dialog;

  const context = {
    console,
    URL,
    requestAnimationFrame: (fn) => fn(),
    setTimeout,
    localStorage: {
      getItem: (key) => storage[key] ?? null,
      setItem: (key, value) => {
        storage[key] = value;
      },
      removeItem: (key) => {
        delete storage[key];
      },
    },
    document: {
      getElementById: (id) => elements[id] ?? (elements[id] = makeElement()),
      querySelectorAll: () => slotButtons,
      documentElement: { dataset: {} },
    },
    navigator: {},
  };
  context.window = {
    location: { href },
    history: { replaceState() {} },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    setTimeout,
  };
  context.window.window = context.window;

  vm.createContext(context);
  vm.runInContext(candidatesCode, context);
  vm.runInContext(appCode, context);
  return { context, elements, storage, dialog };
}

test("朝・昼・夜の判定", () => {
  const { context } = loadApp();
  assert.equal(context.slotForHour(4), "dinner");
  assert.equal(context.slotForHour(5), "morning");
  assert.equal(context.slotForHour(10), "morning");
  assert.equal(context.slotForHour(11), "lunch");
  assert.equal(context.slotForHour(16), "lunch");
  assert.equal(context.slotForHour(17), "dinner");
  assert.equal(context.slotForHour(0), "dinner");
});

test("1日の切り替えは朝5時", () => {
  const { context } = loadApp();
  assert.equal(context.effectiveDate(new Date(2026, 11, 19, 2, 0)), "2026-12-18");
  assert.equal(context.effectiveDate(new Date(2026, 11, 19, 4, 59)), "2026-12-18");
  assert.equal(context.effectiveDate(new Date(2026, 11, 19, 5, 0)), "2026-12-19");
});

test("今日と直近3日の全ての結果を除外する", () => {
  const storage = {
    "trom.history.v1": JSON.stringify({
      "2026-12-18": { lunch: { id: "gyoza", name: "餃子" } },
      "2026-12-17": { dinner: { id: "curry", name: "カレー" } },
      "2026-12-16": { morning: { id: "karaage", name: "唐揚げ" } },
      "2026-12-15": { lunch: { id: "udon", name: "うどん" } },
      "2026-12-14": { dinner: { id: "onigiri", name: "おにぎり" } },
    }),
  };
  const { context } = loadApp({ storage });
  const excluded = context.excludedIds("dinner", "2026-12-18");
  assert.deepEqual(
    [...excluded].sort(),
    ["curry", "gyoza", "karaage", "udon"]
  );
  // 4日前のものは除外しない。
  assert.equal(excluded.has("onigiri"), false);

  for (let i = 0; i < 500; i += 1) {
    const drawn = context.drawCandidate("dinner", "2026-12-18");
    assert.equal(excluded.has(drawn.id), false);
  }
});

test("記録はその日最後の結果で上書きされる", () => {
  const { context, storage } = loadApp();
  context.recordResult({ id: "curry", name: "カレー" }, "dinner", "2026-12-18");
  context.recordResult({ id: "udon", name: "うどん" }, "dinner", "2026-12-18");
  const history = JSON.parse(storage["trom.history.v1"]);
  assert.equal(history["2026-12-18"].dinner.id, "udon");
});

test("結果入りURLを開くとその結果が表示される", () => {
  const { elements } = loadApp({ href: "https://example.com/trom/?result=ramen" });
  assert.equal(elements.result.textContent, "ラーメン");
});

test("主菜とセットの結果入りURLを開くと組み合わせが表示される", () => {
  const { elements } = loadApp({
    href: "https://example.com/trom/?result=karaage&set=rice-miso",
  });
  assert.equal(elements.result.textContent, "唐揚げとごはんと味噌汁");
});

test("サブ単体は候補に入らず、2段階目は全部セット", () => {
  const { context } = loadApp();
  const names = context.window.TROM_CANDIDATES.map((c) => c.name);
  for (const sub of ["サラダ", "スープ", "卵焼き", "パン", "おにぎり"]) {
    assert.equal(names.includes(sub), false);
  }
  for (const set of context.window.TROM_SETS) {
    assert.equal(set.name.includes("と"), true);
  }
});

test("主菜とセットの記録は開き直しても組み合わせのまま表示される", () => {
  const { context, elements, storage } = loadApp();
  const today = context.effectiveDate();
  for (const slot of ["morning", "lunch", "dinner"]) {
    context.recordResult(
      { id: "karaage", setId: "rice-miso", name: "唐揚げとごはんと味噌汁" },
      slot,
      today
    );
  }
  const history = JSON.parse(storage["trom.history.v1"]);
  assert.equal(history[today].dinner.setId, "rice-miso");
  context.syncResultFromHistory();
  assert.equal(elements.result.textContent, "唐揚げとごはんと味噌汁");
});

test("主菜に合わないセットの結果入りURLはセットを無視する", () => {
  const { elements } = loadApp({
    href: "https://example.com/trom/?result=gratin&set=bread-soup",
  });
  assert.equal(elements.result.textContent, "グラタン");
});

test("候補にない結果入りURLは無視される", () => {
  const { elements } = loadApp({ href: "https://example.com/trom/?result=unknown" });
  assert.equal(elements.result.textContent, "");
});

test("削除確認をEscで閉じても前回の選択が残らない", async () => {
  const { context, dialog } = loadApp();

  const first = context.askConfirm("削除しますか？");
  dialog.close("ok");
  assert.equal(await first, true);

  const second = context.askConfirm("本当に削除しますか？");
  dialog.pressEsc();
  assert.equal(await second, false);
});

test("スパゲッティはジャンルとして2段階目で種類が決まる", () => {
  const { context, elements } = loadApp({
    href: "https://example.com/trom/?result=spaghetti&set=carbonara",
  });
  assert.equal(elements.result.textContent, "カルボナーラ");
  const names = context.window.TROM_CANDIDATES.map((c) => c.name);
  assert.equal(names.includes("スパゲッティ"), true);
  assert.equal(names.includes("カルボナーラ"), false);
  assert.equal(context.window.TROM_GENRES.spaghetti.length, 8);
});
