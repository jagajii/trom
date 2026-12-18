"use strict";

const CANDIDATES = window.TROM_CANDIDATES;
const SETS = window.TROM_SETS || [];
const GENRES = window.TROM_GENRES || {};
const SLOT_LABELS = { morning: "朝", lunch: "昼", dinner: "夜" };
const HISTORY_KEY = "trom.history.v1";
const THEME_KEY = "trom.theme";
// Paul Tolのvibrant paletteを基にした配色。色覚異常のある人にも区別しやすい。
const SEGMENT_COLORS = [
  { bg: "#EE7733", text: "#1c1c1c" },
  { bg: "#0077BB", text: "#ffffff" },
  { bg: "#DDCC77", text: "#1c1c1c" },
  { bg: "#EE3377", text: "#ffffff" },
  { bg: "#009988", text: "#ffffff" },
  { bg: "#CC3311", text: "#ffffff" },
  { bg: "#33BBEE", text: "#1c1c1c" },
  { bg: "#AA4499", text: "#ffffff" },
];
// Heroicons (MIT License)
const ICONS = {
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M12 3v2.25m6.364.386-1.591 1.591M21 12h-2.25m-.386 6.364-1.591-1.591M12 18.75V21m-4.773-4.227-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0"/></svg>',
};

const wheel = document.getElementById("wheel");
const resultEl = document.getElementById("result");
const spinButton = document.getElementById("spinButton");
const shareButton = document.getElementById("shareButton");
const shareLabel = document.getElementById("shareLabel");
const excludeNote = document.getElementById("excludeNote");
const calendarEl = document.getElementById("calendar");
const weekTitle = document.getElementById("weekTitle");
const deleteAllButton = document.getElementById("deleteAll");
const themeToggle = document.getElementById("themeToggle");
const confirmDialog = document.getElementById("confirmDialog");
const confirmMessage = document.getElementById("confirmMessage");

let currentSlot = slotForHour(new Date().getHours());
let currentResult = null;
let rotation = 0;
let spinning = false;
let weekOffset = 0;
let wheelItems = CANDIDATES;

function slotForHour(hour) {
  if (hour >= 5 && hour < 11) return "morning";
  if (hour >= 11 && hour < 17) return "lunch";
  return "dinner";
}

// 1日の切り替えは朝5時。深夜0時から4時59分は前日として扱う。
function effectiveDate(now = new Date()) {
  return toDateKey(new Date(now.getTime() - 5 * 60 * 60 * 1000));
}

function toDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseDateKey(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function addDays(key, days) {
  const date = parseDateKey(key);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function loadHistory() {
  try {
    const parsed = JSON.parse(localStorage.getItem(HISTORY_KEY));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveHistory(history) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch {
    // 保存できない環境では、そのまま使う。
  }
}

function recordResult(candidate, slot, dateKey) {
  const history = loadHistory();
  history[dateKey] = history[dateKey] || {};
  history[dateKey][slot] = candidate.setId
    ? { id: candidate.id, setId: candidate.setId, name: candidate.name }
    : { id: candidate.id, name: candidate.name };
  saveHistory(history);
}

function excludedIds(slot, dateKey) {
  const history = loadHistory();
  const ids = new Set();
  // 今日と直近3日の、朝・昼・夜すべての結果を除外する。
  for (let i = 0; i <= 3; i += 1) {
    const day = history[addDays(dateKey, -i)] || {};
    Object.values(day).forEach((entry) => {
      if (entry?.id) ids.add(entry.id);
    });
  }
  return ids;
}

function drawCandidate(slot, dateKey) {
  const excluded = excludedIds(slot, dateKey);
  const allowed = CANDIDATES.filter((c) => !excluded.has(c.id));
  const pool = allowed.length > 0 ? allowed : CANDIDATES;
  return pool[Math.floor(Math.random() * pool.length)];
}

function buildWheel(items = CANDIDATES) {
  wheelItems = items;
  const cx = 200;
  const cy = 200;
  const r = 196;
  const step = (Math.PI * 2) / items.length;
  const fontSize = items.length > 20 ? 11 : 15;
  const parts = [];

  items.forEach((candidate, i) => {
    const start = i * step - Math.PI / 2;
    const end = start + step;
    const x1 = cx + r * Math.cos(start);
    const y1 = cy + r * Math.sin(start);
    const x2 = cx + r * Math.cos(end);
    const y2 = cy + r * Math.sin(end);
    const color = SEGMENT_COLORS[i % SEGMENT_COLORS.length];
    parts.push(
      `<path d="M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z" fill="${color.bg}" stroke="var(--bg)" stroke-width="3"/>`
    );

    const mid = start + step / 2;
    const labelR = r * 0.68;
    const lx = cx + labelR * Math.cos(mid);
    const ly = cy + labelR * Math.sin(mid);
    let angle = (mid * 180) / Math.PI;
    if (angle > 90 && angle < 270) angle += 180;
    parts.push(
      `<text x="${lx.toFixed(2)}" y="${ly.toFixed(2)}" fill="${color.text}" font-size="${fontSize}" font-weight="700" text-anchor="middle" dominant-baseline="middle" transform="rotate(${angle.toFixed(2)} ${lx.toFixed(2)} ${ly.toFixed(2)})">${escapeHtml(candidate.name)}</text>`
    );
  });

  wheel.innerHTML = parts.join("");
}

function alignWheel(candidate, extraTurns = 0, items = wheelItems) {
  const index = items.findIndex((c) => c.id === candidate.id);
  if (index < 0) return;
  const step = 360 / items.length;
  const target = 360 - (index * step + step / 2);
  const current = ((rotation % 360) + 360) % 360;
  const delta = ((target - current) + 360) % 360;
  rotation += extraTurns * 360 + delta;
  wheel.style.transform = `rotate(${rotation}deg)`;
}

function showResult(candidate) {
  currentResult = candidate;
  resultEl.textContent = candidate ? candidate.name : "";
  shareButton.disabled = !candidate;
}

function syncResultFromHistory() {
  const entry = loadHistory()[effectiveDate()]?.[currentSlot];
  // 記録した表示名をそのまま出す。主菜だけに戻すとセット部分が消える。
  const candidate = entry
    ? { id: entry.id, setId: entry.setId, name: entry.name }
    : null;
  showResult(candidate);
  if (candidate && CANDIDATES.some((c) => c.id === candidate.id)) {
    buildWheel(CANDIDATES);
    wheel.style.transition = "none";
    alignWheel(candidate, 0, CANDIDATES);
    requestAnimationFrame(() => {
      wheel.style.transition = "";
    });
  }
}

function setSlot(slot, sync = true) {
  currentSlot = slot;
  document.querySelectorAll("[data-slot]").forEach((button) => {
    const active = button.dataset.slot === slot;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  excludeNote.textContent = "直近3日の結果は出ません。";
  if (sync && !spinning) syncResultFromHistory();
}

function updateResultUrl(candidate) {
  const url = new URL(window.location.href);
  url.searchParams.set("result", candidate.id);
  if (candidate.setId) url.searchParams.set("set", candidate.setId);
  else url.searchParams.delete("set");
  window.history.replaceState(null, "", url);
}

function allowedSets(candidate) {
  const group = candidate.setGroup || "either";
  const pool = SETS.filter((set) => group === "either" ? set.group !== "light" : set.group === group);
  return pool.length > 0 ? pool : SETS;
}

function drawSet(candidate) {
  const choices = allowedSets(candidate);
  return choices[Math.floor(Math.random() * choices.length)];
}

function secondStageItems(candidate) {
  if (candidate.type === "main") return allowedSets(candidate);
  if (candidate.type === "genre") return GENRES[candidate.id] || [];
  return [];
}

function spin() {
  if (spinning) return;
  const slot = currentSlot;
  const dateKey = effectiveDate();
  const candidate = drawCandidate(slot, dateKey);
  const secondItems = secondStageItems(candidate);
  const set = secondItems.length > 0
    ? secondItems[Math.floor(Math.random() * secondItems.length)]
    : null;
  const result = set
    ? {
        id: candidate.id,
        setId: set.id,
        name: candidate.type === "genre" ? set.name : `${candidate.name}と${set.name}`,
      }
    : candidate;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const finish = () => {
    wheel.style.transition = "";
    spinning = false;
    spinButton.disabled = false;
    spinButton.textContent = "回す";
    if (slot === currentSlot) showResult(result);
    recordResult(result, slot, dateKey);
    updateResultUrl(result);
  };

  buildWheel(CANDIDATES);

  if (reduced) {
    wheel.style.transition = "none";
    alignWheel(candidate, 0, CANDIDATES);
    requestAnimationFrame(() => {
      wheel.style.transition = "";
    });
    finish();
    return;
  }

  spinning = true;
  spinButton.disabled = true;
  alignWheel(candidate, 4, CANDIDATES);

  if (!set) {
    window.setTimeout(finish, 5250);
    return;
  }

  // 主菜やジャンルが出たら、2段階目を回す。
  window.setTimeout(() => {
    if (slot === currentSlot) showResult(candidate);
    buildWheel(secondItems);
    wheel.style.transition = "none";
    rotation = 0;
    wheel.style.transform = "rotate(0deg)";
    // リセットを描画に反映してから回さないと、2段階目がアニメーションしない。
    void wheel.getBoundingClientRect();
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        wheel.style.transition = "transform 5.2s cubic-bezier(0.16, 0.62, 0.12, 1)";
        alignWheel(set, 3, secondItems);
      });
    });
    window.setTimeout(finish, 5300);
  }, 5250);
}

async function shareResult() {
  if (!currentResult) return;
  const url = new URL(window.location.href);
  url.searchParams.set("result", currentResult.id);
  if (currentResult.setId) url.searchParams.set("set", currentResult.setId);
  else url.searchParams.delete("set");
  const text = `今日の${SLOT_LABELS[currentSlot]}は${currentResult.name}`;
  if (navigator.share) {
    try {
      await navigator.share({ title: "The Roulette of Meals", text, url: url.toString() });
    } catch {
      // 共有をやめた場合は何もしない。
    }
    return;
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url.toString()}`);
    shareLabel.textContent = "コピーしました";
  } catch {
    shareLabel.textContent = "コピーできませんでした";
  }
  window.setTimeout(() => {
    shareLabel.textContent = "共有";
  }, 1600);
}

function startOfWeek(key) {
  const date = parseDateKey(key);
  date.setDate(date.getDate() - date.getDay());
  return toDateKey(date);
}

function renderCalendar() {
  const history = loadHistory();
  const today = effectiveDate();
  const weekStart = addDays(startOfWeek(today), weekOffset * 7);
  const weekEnd = addDays(weekStart, 6);
  const format = (key) => {
    const d = parseDateKey(key);
    return `${d.getMonth() + 1}/${d.getDate()}`;
  };
  weekTitle.textContent = `${format(weekStart)} 〜 ${format(weekEnd)}`;
  deleteAllButton.disabled = Object.keys(history).length === 0;

  const weekdays = ["日", "月", "火", "水", "木", "金", "土"];
  const rows = [];
  for (let i = 0; i < 7; i += 1) {
    const key = addDays(weekStart, i);
    const date = parseDateKey(key);
    const meals = ["morning", "lunch", "dinner"].map((slot) => {
      const entry = history[key]?.[slot];
      const name = entry
        ? `<span>${escapeHtml(entry.name)}</span><button class="delete-one" type="button" data-delete-date="${key}" data-delete-slot="${slot}" aria-label="${format(key)}の${SLOT_LABELS[slot]}を削除">${ICONS.trash}</button>`
        : "<span>—</span>";
      return `<div class="meal"><div class="meal-label">${SLOT_LABELS[slot]}</div><div class="meal-name${entry ? "" : " is-empty"}">${name}</div></div>`;
    }).join("");

    rows.push(
      `<div class="day${key === today ? " is-today" : ""}"><div class="day-date">${format(key)}<span>${weekdays[date.getDay()]}曜日</span></div><div class="meals">${meals}</div></div>`
    );
  }
  calendarEl.innerHTML = rows.join("");
}

function setTab(name) {
  const isRoulette = name === "roulette";
  const tabRoulette = document.getElementById("tabRoulette");
  const tabCalendar = document.getElementById("tabCalendar");
  tabRoulette.classList.toggle("is-active", isRoulette);
  tabCalendar.classList.toggle("is-active", !isRoulette);
  tabRoulette.setAttribute("aria-selected", String(isRoulette));
  tabCalendar.setAttribute("aria-selected", String(!isRoulette));
  document.getElementById("panelRoulette").hidden = !isRoulette;
  document.getElementById("panelCalendar").hidden = isRoulette;
  if (isRoulette && !spinning) syncResultFromHistory();
  if (!isRoulette) renderCalendar();
}

function askConfirm(message) {
  return new Promise((resolve) => {
    confirmMessage.textContent = message;
    const onClose = () => {
      confirmDialog.removeEventListener("close", onClose);
      resolve(confirmDialog.returnValue === "ok");
    };
    confirmDialog.addEventListener("close", onClose);
    confirmDialog.returnValue = "";
    confirmDialog.showModal();
  });
}

function currentTheme() {
  return document.documentElement.dataset.theme
    || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
}

function renderThemeToggle() {
  const dark = currentTheme() === "dark";
  themeToggle.innerHTML = dark ? ICONS.sun : ICONS.moon;
  themeToggle.setAttribute("aria-label", dark ? "ライトモードに切り替える" : "ダークモードに切り替える");
}

document.querySelectorAll("[data-slot]").forEach((button) => {
  button.addEventListener("click", () => setSlot(button.dataset.slot));
});
spinButton.addEventListener("click", spin);
shareButton.addEventListener("click", shareResult);
document.getElementById("tabRoulette").addEventListener("click", () => setTab("roulette"));
document.getElementById("tabCalendar").addEventListener("click", () => setTab("calendar"));
document.getElementById("prevWeek").addEventListener("click", () => {
  weekOffset -= 1;
  renderCalendar();
});
document.getElementById("nextWeek").addEventListener("click", () => {
  weekOffset += 1;
  renderCalendar();
});
calendarEl.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-delete-date]");
  if (!button) return;
  if (!(await askConfirm("この記録を削除しますか？"))) return;
  const history = loadHistory();
  const day = history[button.dataset.deleteDate];
  if (day) {
    delete day[button.dataset.deleteSlot];
    if (Object.keys(day).length === 0) delete history[button.dataset.deleteDate];
    saveHistory(history);
    renderCalendar();
  }
});
deleteAllButton.addEventListener("click", async () => {
  if (!(await askConfirm("履歴をすべて削除しますか？"))) return;
  if (!(await askConfirm("本当にすべて削除しますか？"))) return;
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // 保存できない環境では何もしない。
  }
  renderCalendar();
});
document.getElementById("confirmCancel").addEventListener("click", () => {
  confirmDialog.close("cancel");
});
document.getElementById("confirmOk").addEventListener("click", () => {
  confirmDialog.close("ok");
});
themeToggle.addEventListener("click", () => {
  const next = currentTheme() === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    // 保存できない環境では、そのまま使う。
  }
  renderThemeToggle();
});
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", renderThemeToggle);

try {
  const storedTheme = localStorage.getItem(THEME_KEY);
  if (storedTheme === "light" || storedTheme === "dark") {
    document.documentElement.dataset.theme = storedTheme;
  }
} catch {
  // 保存できない環境では、OSやブラウザの設定に従う。
}

buildWheel();
renderThemeToggle();
setSlot(currentSlot, false);

const resultParams = new URL(window.location.href).searchParams;
const resultId = resultParams.get("result");
const resultCandidate = CANDIDATES.find((c) => c.id === resultId);
if (resultCandidate) {
  const resultSet = resultCandidate.type === "main"
    ? allowedSets(resultCandidate).find((set) => set.id === resultParams.get("set"))
    : null;
  wheel.style.transition = "none";
  alignWheel(resultCandidate, 0, CANDIDATES);
  requestAnimationFrame(() => {
    wheel.style.transition = "";
  });
  showResult(resultSet
    ? {
        id: resultCandidate.id,
        setId: resultSet.id,
        name: resultCandidate.type === "genre"
          ? resultSet.name
          : `${resultCandidate.name}と${resultSet.name}`,
      }
    : resultCandidate);
} else {
  syncResultFromHistory();
}
