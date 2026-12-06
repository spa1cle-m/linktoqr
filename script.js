const urlInput = document.getElementById("urlInput");
const generateBtn = document.getElementById("generateBtn");
const qrCanvas = document.getElementById("qrCanvas");
const qrPlaceholder = document.getElementById("qrPlaceholder");
const qrFrame = document.getElementById("qrFrame");
const downloadBtn = document.getElementById("downloadBtn");
const qrColor = document.getElementById("qrColor");
const qrSize = document.getElementById("qrSize");
const qrResolution = document.getElementById("qrResolution");

const navItems = document.querySelectorAll(".nav-item[data-view]");
const views = document.querySelectorAll(".view");

const historyList = document.getElementById("historyList");
const historyEmpty = document.getElementById("historyEmpty");
const clearHistoryBtn = document.getElementById("clearHistory");
const openSettingsBtn = document.getElementById("openSettings");

const toast = document.getElementById("toast");

const HISTORY_KEY = "link2qr_history";
const MAX_HISTORY = 20;

// Текущий QR-код: { value, matrix, moduleCount }
let currentQr = null;

/* ---------- Уведомления ---------- */

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.remove("show"), 2500);
}

function showError(message) {
  showToast(message);
  console.error(message);
  qrCanvas.classList.add("hidden");
  qrPlaceholder.classList.remove("hidden");
  qrFrame.classList.remove("has-qr");
  downloadBtn.classList.add("hidden");
  const ctx = qrCanvas.getContext("2d");
  ctx.clearRect(0, 0, qrCanvas.width, qrCanvas.height);
}

function showQr() {
  qrPlaceholder.classList.add("hidden");
  qrCanvas.classList.remove("hidden");
  qrFrame.classList.add("has-qr");
  downloadBtn.classList.remove("hidden");
}

/* ---------- Переключение разделов ---------- */

function switchView(name) {
  views.forEach((v) => v.classList.toggle("active", v.id === "view-" + name));
  navItems.forEach((n) => n.classList.toggle("active", n.dataset.view === name));
  if (name === "history") renderHistory();
}

navItems.forEach((n) => {
  n.addEventListener("click", (e) => {
    e.preventDefault();
    switchView(n.dataset.view);
  });
});

openSettingsBtn.addEventListener("click", () => switchView("settings"));

/* ---------- Генерация матрицы и отрисовка ---------- */

function buildMatrix(value) {
  const qr = qrcode(0, "M");
  qr.addData(value);
  qr.make();

  const n = qr.getModuleCount();
  const matrix = [];
  for (let r = 0; r < n; r++) {
    const row = [];
    for (let c = 0; c < n; c++) row.push(qr.isDark(r, c));
    matrix.push(row);
  }
  return { matrix, moduleCount: n };
}

function drawQr(canvas, matrix, moduleCount, size, color) {
  const margin = 4; // белые поля вокруг QR-кода
  const total = moduleCount + margin * 2;
  const moduleSize = size / total;

  canvas.width = size;
  canvas.height = size;

  const ctx = canvas.getContext("2d");

  // Белый фон
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);

  // Кружки вместо квадратов
  ctx.fillStyle = color;
  const radius = (moduleSize / 2) * 0.9;

  for (let r = 0; r < moduleCount; r++) {
    for (let c = 0; c < moduleCount; c++) {
      if (matrix[r][c]) {
        const cx = (c + margin) * moduleSize + moduleSize / 2;
        const cy = (r + margin) * moduleSize + moduleSize / 2;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

/* ---------- Генерация QR ---------- */

function generateQr() {
  const value = urlInput.value.trim();

  if (!value) {
    showError("Пожалуйста, вставьте ссылку");
    return;
  }

  try {
    new URL(value);
  } catch {
    showError("Пожалуйста, введите корректную ссылку (начинающуюся с http:// или https://)");
    return;
  }

  if (typeof qrcode === "undefined") {
    showError("Библиотека QR-кода не загружена. Убедитесь, что файл qrcode-lib.js лежит рядом с index.html");
    return;
  }

  const color = qrColor.value || "#000000";
  const size = parseInt(qrSize.value, 10);

  generateBtn.disabled = true;
  const span = generateBtn.querySelector("span");
  span.textContent = "Генерируем...";

  try {
    const { matrix, moduleCount } = buildMatrix(value);
    drawQr(qrCanvas, matrix, moduleCount, size, color);

    currentQr = { value, matrix, moduleCount };

    showQr();
    addToHistory(value, color);
    showToast("QR-код готов");
  } catch (err) {
    console.error(err);
    showError("Не удалось создать QR-код: " + err.message);
  } finally {
    generateBtn.disabled = false;
    span.textContent = "Создать";
  }
}

/* ---------- История ---------- */

function getHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveHistory(list) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
  } catch {
    /* localStorage может быть недоступен */
  }
}

function addToHistory(value, color) {
  let list = getHistory();
  list = list.filter((item) => item.value !== value);
  list.unshift({ value, color, time: Date.now() });
  if (list.length > MAX_HISTORY) list = list.slice(0, MAX_HISTORY);
  saveHistory(list);
}

function removeFromHistory(value) {
  saveHistory(getHistory().filter((item) => item.value !== value));
}

function formatDate(ts) {
  try {
    return new Intl.DateTimeFormat("ru-RU", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toLocaleString();
  }
}

function renderHistory() {
  if (!historyList) return;

  const list = getHistory();
  historyList.innerHTML = "";

  if (list.length === 0) {
    historyEmpty.style.display = "block";
    return;
  }
  historyEmpty.style.display = "none";

  list.forEach((item) => {
    const row = document.createElement("div");
    row.className = "history-item";

    // Миниатюра
    const thumb = document.createElement("canvas");
    thumb.className = "history-thumb";
    try {
      const { matrix, moduleCount } = buildMatrix(item.value);
      drawQr(thumb, matrix, moduleCount, 120, item.color || "#000000");
    } catch {
      /* пропускаем битую запись */
    }

    // Информация
    const info = document.createElement("div");
    info.className = "history-info";

    const url = document.createElement("span");
    url.className = "history-url";
    url.textContent = item.value;

    const date = document.createElement("span");
    date.className = "history-date";
    date.textContent = formatDate(item.time);

    info.append(url, date);

    // Действия
    const actions = document.createElement("div");
    actions.className = "history-actions";

    const dlBtn = document.createElement("button");
    dlBtn.className = "btn-icon";
    dlBtn.title = "Скачать";
    dlBtn.innerHTML =
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';
    dlBtn.addEventListener("click", () => {
      try {
        const { matrix, moduleCount } = buildMatrix(item.value);
        downloadMatrix(matrix, moduleCount, item.color || "#000000");
      } catch (err) {
        console.error(err);
        showError("Не удалось скачать QR-код: " + err.message);
      }
    });

    const delBtn = document.createElement("button");
    delBtn.className = "btn-icon";
    delBtn.title = "Удалить";
    delBtn.innerHTML =
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>';
    delBtn.addEventListener("click", () => {
      removeFromHistory(item.value);
      renderHistory();
      showToast("Удалено из истории");
    });

    actions.append(dlBtn, delBtn);
    row.append(thumb, info, actions);
    historyList.append(row);
  });
}

clearHistoryBtn.addEventListener("click", () => {
  if (getHistory().length === 0) return;
  saveHistory([]);
  renderHistory();
  showToast("История очищена");
});

/* ---------- Скачивание в нужном разрешении ---------- */

function triggerDownload(url, filename) {
  const link = document.createElement("a");
  link.download = filename;
  link.href = url;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function downloadMatrix(matrix, moduleCount, color) {
  const resolution = parseInt(qrResolution.value, 10) || 1024;

  const offscreen = document.createElement("canvas");
  drawQr(offscreen, matrix, moduleCount, resolution, color || "#000000");

  const done = () => showToast("Скачано qr.png · " + resolution + "×" + resolution);

  if (typeof offscreen.toBlob === "function") {
    offscreen.toBlob((blob) => {
      if (!blob) {
        triggerDownload(offscreen.toDataURL("image/png"), "qr.png");
        done();
        return;
      }
      const url = URL.createObjectURL(blob);
      triggerDownload(url, "qr.png");
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      done();
    }, "image/png");
  } else {
    triggerDownload(offscreen.toDataURL("image/png"), "qr.png");
    done();
  }
}

downloadBtn.addEventListener("click", () => {
  if (!currentQr) {
    showError("Сначала создайте QR-код");
    return;
  }
  downloadMatrix(currentQr.matrix, currentQr.moduleCount, qrColor.value || "#000000");
});

/* ---------- Живое обновление настроек ---------- */

qrColor.addEventListener("input", () => {
  if (currentQr) {
    drawQr(qrCanvas, currentQr.matrix, currentQr.moduleCount, parseInt(qrSize.value, 10), qrColor.value);
  }
});

qrSize.addEventListener("change", () => {
  if (currentQr) {
    drawQr(qrCanvas, currentQr.matrix, currentQr.moduleCount, parseInt(qrSize.value, 10), qrColor.value);
  }
});

/* ---------- События ---------- */

generateBtn.addEventListener("click", generateQr);

urlInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    generateQr();
  }
});
