const API_URL = "https://api.open-meteo.com/v1/forecast?latitude=25.012&longitude=121.465&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FTaipei&forecast_days=7";
const CURRENCY_API_URL = "https://open.er-api.com/v6/latest/TWD";
const TODO_API_URL = "https://script.google.com/macros/s/AKfycbx-J-x-71d7zAYShn6W_cQ8-n9zBbedUAYVvghaSH2jbSafoDXN28jIGYSlEBLeFpDWiA/exec";

const weatherMap = {
  0: ["晴朗", "☀︎"], 1: ["大致晴朗", "🌤"], 2: ["局部多雲", "⛅"], 3: ["多雲", "☁︎"],
  45: ["有霧", "🌫"], 48: ["霧凇", "🌫"], 51: ["細雨", "🌦"], 53: ["細雨", "🌦"], 55: ["細雨", "🌧"],
  61: ["小雨", "🌦"], 63: ["中雨", "🌧"], 65: ["大雨", "🌧"], 71: ["小雪", "🌨"], 73: ["降雪", "🌨"], 75: ["大雪", "❄︎"],
  80: ["陣雨", "🌦"], 81: ["陣雨", "🌧"], 82: ["強陣雨", "⛈"], 95: ["雷雨", "⛈"], 96: ["雷雨伴冰雹", "⛈"], 99: ["雷雨伴冰雹", "⛈"]
};

const $ = (id) => document.getElementById(id);
const dateFormatter = new Intl.DateTimeFormat("zh-TW", { year: "numeric", month: "long", day: "numeric" });
const weekdayFormatter = new Intl.DateTimeFormat("zh-TW", { weekday: "long" });
const shortWeekdayFormatter = new Intl.DateTimeFormat("zh-TW", { weekday: "short" });

function applyTheme(isDark) {
  document.body.classList.toggle("dark-theme", isDark);
  $("theme-toggle").setAttribute("aria-pressed", String(isDark));
  $("theme-toggle").setAttribute("aria-label", isDark ? "切換淺色模式" : "切換深色模式");
  $("theme-label").textContent = isDark ? "淺色模式" : "深色模式";
  $("theme-toggle").querySelector(".theme-toggle-icon").textContent = isDark ? "☀" : "☾";
}

const savedTheme = localStorage.getItem("dashboard-theme");
applyTheme(savedTheme === "dark");

function updateClock() {
  const now = new Date();
  $("clock").textContent = now.toLocaleTimeString("zh-TW", { hour12: false });
  $("today-date").textContent = dateFormatter.format(now);
  $("weekday").textContent = weekdayFormatter.format(now);
}

function getWeather(code) { return weatherMap[code] || ["天氣變化", "☁︎"]; }

function renderWeather(data) {
  const current = data.current;
  const [status, icon] = getWeather(current.weather_code);
  $("current-icon").textContent = icon;
  $("current-status").textContent = status;
  $("current-temp").textContent = Math.round(current.temperature_2m);
  $("feels-like").textContent = `${Math.round(current.apparent_temperature)}°C`;
  $("humidity").textContent = `${current.relative_humidity_2m}%`;
  $("wind-speed").textContent = `${Math.round(current.wind_speed_10m)} km/h`;
  $("rain-chance").textContent = `${data.daily.precipitation_probability_max[0] ?? 0}%`;
  $("last-updated").textContent = `更新於 ${new Date().toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit" })}`;

  $("forecast-grid").innerHTML = data.daily.time.map((date, index) => {
    const [dayStatus, dayIcon] = getWeather(data.daily.weather_code[index]);
    const isToday = index === 0;
    return `<article class="forecast-card ${isToday ? "today" : ""}" title="${dayStatus}">
      <div class="forecast-day">${isToday ? "今天" : shortWeekdayFormatter.format(new Date(`${date}T12:00:00`))}</div>
      <div class="forecast-icon" aria-hidden="true">${dayIcon}</div>
      <div class="forecast-temp">${Math.round(data.daily.temperature_2m_max[index])}° <span class="forecast-low">${Math.round(data.daily.temperature_2m_min[index])}°</span></div>
      <div class="forecast-rain">降雨 ${data.daily.precipitation_probability_max[index] ?? 0}%</div>
    </article>`;
  }).join("");
}

async function loadWeather() {
  const button = $("refresh-weather");
  button.disabled = true;
  try {
    const response = await fetch(API_URL);
    if (!response.ok) throw new Error("Weather request failed");
    renderWeather(await response.json());
  } catch (error) {
    $("current-status").textContent = "暫時無法取得資料";
    $("last-updated").textContent = "請稍後再試";
    $("forecast-grid").innerHTML = `<div class="loading-state">天氣資料暫時無法載入，請點擊右上角重新整理。</div>`;
  } finally { button.disabled = false; }
}

function formatCurrencyRate(value) {
  return Number.isFinite(value) ? value.toFixed(4) : "--";
}

async function loadCurrency() {
  try {
    const response = await fetch(CURRENCY_API_URL);
    if (!response.ok) throw new Error("Currency request failed");
    const data = await response.json();
    const currencies = [
      { code: "USD", name: "美元", symbol: "$" },
      { code: "JPY", name: "日圓", symbol: "¥" },
      { code: "CNY", name: "人民幣", symbol: "¥" }
    ];
    $("currency-grid").innerHTML = currencies.map(({ code, name, symbol }) => {
      const rate = data.rates?.[code];
      const twdPerUnit = rate ? 1 / rate : NaN;
      return `<article class="currency-card">
        <div class="currency-card-top"><div class="currency-name"><span class="currency-symbol">${symbol}</span><span>${name}</span></div><span class="currency-code">${code}</span></div>
        <div class="currency-label">1 ${code} 約等於</div>
        <div class="currency-rate">NT$ ${formatCurrencyRate(twdPerUnit)}</div>
      </article>`;
    }).join("");
    const updated = data.time_last_update_utc ? new Date(data.time_last_update_utc) : new Date();
    $("currency-updated").textContent = `更新日期：${updated.toLocaleDateString("zh-TW", { year: "numeric", month: "2-digit", day: "2-digit" })}`;
  } catch (error) {
    $("currency-updated").textContent = "更新日期：暫無資料";
    $("currency-grid").innerHTML = `<div class="loading-state">外匯資料暫時無法載入，請稍後重新整理。</div>`;
  }
}

let todos = [];
let currentTodoFilter = "all";

async function todoApiRequest(payload) {
  const response = await fetch(TODO_API_URL, {
    method: "POST",
    body: JSON.stringify(payload)
  });
  if (!response.ok) throw new Error(`Google Sheet request failed: ${response.status}`);
  const data = await response.json();
  if (!data.success) throw new Error(data.message || "Google 試算表操作失敗");
  return data;
}

async function loadTodosFromGoogleSheet() {
  const response = await fetch(`${TODO_API_URL}?action=list`, { cache: "no-store" });
  if (!response.ok) throw new Error(`Google Sheet read failed: ${response.status}`);
  const data = await response.json();
  if (!data.success) throw new Error(data.message || "讀取 Google 試算表失敗");
  todos = (data.todos || []).map((todo) => ({
    id: todo.id,
    title: todo.title,
    dueDate: todo.dueDate,
    completed: todo.status === "已完成"
  }));
  renderTodos();
}
function renderTodos() {
  const completed = todos.filter((todo) => todo.completed).length;
  const progress = todos.length ? Math.round((completed / todos.length) * 100) : 0;
  $("todo-progress-percent").textContent = `${progress}%`;
  $("todo-progress-bar").style.width = `${progress}%`;
  $("todo-count").textContent = todos.length ? `${completed} / ${todos.length} 項已完成` : "目前沒有待辦事項";
  const visibleTodos = todos.filter((todo) => currentTodoFilter === "all" || (currentTodoFilter === "completed" ? todo.completed : !todo.completed));
  if (!visibleTodos.length) { $("todo-list").innerHTML = `<div class="todo-empty">${todos.length ? "這個分類目前沒有項目。" : "新增第一個待辦事項，開始安排今天的節奏吧。"}</div>`; return; }
  const today = new Date().toISOString().slice(0, 10);
  $("todo-list").innerHTML = visibleTodos.map((todo) => {
    const overdue = todo.dueDate && todo.dueDate < today && !todo.completed;
    const dueText = todo.dueDate ? `截止：${new Date(`${todo.dueDate}T12:00:00`).toLocaleDateString("zh-TW")}` : "未設定截止日";
    return `<div class="todo-item ${todo.completed ? "completed" : ""}">
      <input class="todo-check" type="checkbox" data-todo-toggle="${todo.id}" ${todo.completed ? "checked" : ""} aria-label="標記 ${todo.title} 完成">
      <div><p class="todo-item-title">${todo.title.replaceAll("<", "&lt;").replaceAll(">", "&gt;")}</p><div class="todo-item-meta ${overdue ? "overdue" : ""}">${dueText}${overdue ? " · 已逾期" : ""}</div></div>
      <button class="todo-delete" type="button" data-todo-delete="${todo.id}" aria-label="刪除 ${todo.title}">×</button>
    </div>`;
  }).join("");
}
$("todo-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const input = $("todo-input");
  const title = input.value.trim();
  if (!title) return;
  const button = event.target.querySelector(".todo-add-button");
  button.disabled = true;
  try {
    await todoApiRequest({
      action: "add",
      title,
      dueDate: $("todo-due-date").value
    });
    await loadTodosFromGoogleSheet();
    event.target.reset();
    input.focus();
  } catch (error) {
    console.error(error);
    alert("無法新增待辦事項，請確認 Apps Script 部署權限與網址。");
  } finally {
    button.disabled = false;
  }
});
$("todo-list").addEventListener("click", async (event) => {
  const toggleId = event.target.dataset.todoToggle;
  const deleteId = event.target.dataset.todoDelete;
  try {
    if (toggleId) {
      const todo = todos.find((item) => String(item.id) === toggleId);
      if (todo) {
        await todoApiRequest({
          action: "update",
          id: todo.id,
          status: todo.completed ? "進行中" : "已完成"
        });
      }
    }
    if (deleteId) {
      await todoApiRequest({ action: "delete", id: deleteId });
    }
    if (toggleId || deleteId) await loadTodosFromGoogleSheet();
  } catch (error) {
    console.error(error);
    alert("無法更新 Google 試算表中的待辦事項。");
    await loadTodosFromGoogleSheet().catch(() => {});
  }
});
document.querySelectorAll(".todo-filter").forEach((button) => button.addEventListener("click", () => {
  currentTodoFilter = button.dataset.filter;
  document.querySelectorAll(".todo-filter").forEach((item) => item.classList.toggle("active", item === button));
  renderTodos();
}));
loadTodosFromGoogleSheet().catch((error) => {
  console.error(error);
  $("todo-list").innerHTML = `<div class="todo-empty">無法讀取 Google 試算表資料，請確認 Apps Script Web App 權限。</div>`;
});

let calculatorExpression = "";
let calculatorJustCalculated = false;
function updateCalculatorDisplay(value = calculatorExpression || "0") { $("calculator-display").textContent = value; }
function calculateExpression() {
  const expression = calculatorExpression.replaceAll("×", "*").replaceAll("÷", "/").replaceAll("−", "-").replaceAll("%", "/100");
  if (!/^[0-9+*/().\s-]+$/.test(expression)) throw new Error("Invalid expression");
  const result = Function(`"use strict"; return (${expression})`)();
  if (!Number.isFinite(result)) throw new Error("Invalid result");
  calculatorExpression = String(Number(result.toFixed(10)));
  calculatorJustCalculated = true;
  updateCalculatorDisplay();
}

$("calculator-keys").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  const { action, value } = button.dataset;
  if (action === "clear") { calculatorExpression = ""; calculatorJustCalculated = false; updateCalculatorDisplay(); return; }
  if (action === "backspace") { calculatorExpression = calculatorExpression.slice(0, -1); updateCalculatorDisplay(); return; }
  if (action === "equals") { try { calculateExpression(); } catch { calculatorExpression = ""; updateCalculatorDisplay("錯誤"); } return; }
  if (calculatorJustCalculated && /[0-9.]/.test(value)) calculatorExpression = "";
  calculatorJustCalculated = false;
  calculatorExpression += value;
  updateCalculatorDisplay();
});

const todayISO = new Date().toISOString().slice(0, 10);
$("date-start").value = todayISO;
$("date-end").value = todayISO;
$("date-base").value = todayISO;
document.querySelectorAll("[data-date-tab]").forEach((tab) => tab.addEventListener("click", () => {
  document.querySelectorAll("[data-date-tab]").forEach((item) => item.classList.toggle("active", item === tab));
  $("date-difference-panel").classList.toggle("hidden", tab.dataset.dateTab !== "difference");
  $("date-add-panel").classList.toggle("hidden", tab.dataset.dateTab !== "add");
  $("date-result").textContent = "選擇日期後開始計算";
}));

function parseLocalDate(value) { const [year, month, day] = value.split("-").map(Number); return new Date(year, month - 1, day); }
function formatDate(date) { return date.toLocaleDateString("zh-TW", { year: "numeric", month: "long", day: "numeric" }); }
$("calculate-difference").addEventListener("click", () => {
  const start = parseLocalDate($("date-start").value);
  const end = parseLocalDate($("date-end").value);
  const days = Math.round(Math.abs(end - start) / 86400000);
  $("date-result").textContent = `相差 ${days} 天`;
});
$("calculate-date").addEventListener("click", () => {
  const date = parseLocalDate($("date-base").value);
  const amount = Number($("date-amount").value) || 0;
  const direction = $("date-operation").value === "add" ? 1 : -1;
  const unit = $("date-unit").value;
  if (unit === "month") {
    const originalDay = date.getDate();
    date.setDate(1);
    date.setMonth(date.getMonth() + direction * amount);
    const lastDayOfMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    date.setDate(Math.min(originalDay, lastDayOfMonth));
  } else {
    const days = unit === "week" ? amount * 7 : amount;
    date.setDate(date.getDate() + direction * days);
  }
  $("date-result").textContent = formatDate(date);
});

updateClock();
setInterval(updateClock, 1000);
loadWeather();
loadCurrency();
$("refresh-weather").addEventListener("click", loadWeather);
$("theme-toggle").addEventListener("click", () => {
  const isDark = !document.body.classList.contains("dark-theme");
  applyTheme(isDark);
  localStorage.setItem("dashboard-theme", isDark ? "dark" : "light");
});
