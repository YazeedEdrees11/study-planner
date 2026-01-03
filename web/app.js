const storageKey = "studyplanner:v1";
let tasks = loadTasks();
let editingId = null;

const form = document.getElementById("taskForm");
const titleInput = document.getElementById("title");
const subjectInput = document.getElementById("subject");
const dueInput = document.getElementById("dueDate");
const estimateInput = document.getElementById("estimate");
const notesInput = document.getElementById("notes");
const submitBtn = document.getElementById("submitBtn");
const cancelEditBtn = document.getElementById("cancelEdit");
const fileInput = document.getElementById("fileInput");
const estimateResult = document.getElementById("estimateResult");
const applyEstimateBtn = document.getElementById("applyEstimate");
const searchInput = document.getElementById("searchInput");
const filterSelect = document.getElementById("filterSelect");
const sortSelect = document.getElementById("sortSelect");
const clearFiltersBtn = document.getElementById("clearFilters");
const taskList = document.getElementById("taskList");
const emptyState = document.getElementById("emptyState");
const resultCount = document.getElementById("resultCount");
const statsContainer = document.getElementById("stats");
const formMode = document.getElementById("formMode");
const formTitle = document.getElementById("formTitle");
let suggestedMinutes = null;

function loadTasks() {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (err) {
    console.warn("Failed to parse saved data", err);
    return [];
  }
}

function saveTasks() {
  localStorage.setItem(storageKey, JSON.stringify(tasks));
}

function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return "xxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function resetForm() {
  form.reset();
  editingId = null;
  submitBtn.textContent = "Add task";
  formMode.textContent = "Add task";
  formTitle.textContent = "New study task";
  cancelEditBtn.hidden = true;
  suggestedMinutes = null;
  if (fileInput) {
    fileInput.value = "";
  }
  estimateResult.textContent = "No file selected.";
  applyEstimateBtn.disabled = true;
}

function upsertTask(data) {
  if (editingId) {
    const idx = tasks.findIndex(t => t.id === editingId);
    if (idx >= 0) {
      tasks[idx] = { ...tasks[idx], ...data, updatedAt: new Date().toISOString() };
    }
  } else {
    const now = new Date().toISOString();
    tasks.push({
      id: uuid(),
      status: "PENDING",
      createdAt: now,
      updatedAt: now,
      ...data,
    });
  }
  saveTasks();
  render();
  resetForm();
}

form.addEventListener("submit", e => {
  e.preventDefault();
  const title = titleInput.value.trim();
  if (!title) return;
  const subject = subjectInput.value.trim();
  const dueDate = dueInput.value ? dueInput.value : null;
  const estimatedMinutes = estimateInput.value ? Number(estimateInput.value) : null;
  const notes = notesInput.value.trim();
  upsertTask({ title, subject, dueDate, estimatedMinutes, notes });
});

cancelEditBtn.addEventListener("click", resetForm);
fileInput.addEventListener("change", handleFileEstimate);
applyEstimateBtn.addEventListener("click", () => {
  if (suggestedMinutes != null) {
    estimateInput.value = suggestedMinutes;
    estimateInput.focus();
  }
});
searchInput.addEventListener("input", render);
filterSelect.addEventListener("change", render);
sortSelect.addEventListener("change", render);
clearFiltersBtn.addEventListener("click", () => {
  searchInput.value = "";
  filterSelect.value = "all";
  sortSelect.value = "due";
  render();
});

function matchesFilters(task) {
  const query = searchInput.value.trim().toLowerCase();
  if (query) {
    const hay = `${task.title} ${task.subject || ""} ${task.notes || ""}`.toLowerCase();
    if (!hay.includes(query)) return false;
  }

  const filter = filterSelect.value;
  const today = new Date();
  const taskDate = task.dueDate ? new Date(task.dueDate) : null;

  switch (filter) {
    case "pending":
      return task.status === "PENDING";
    case "done":
      return task.status === "DONE";
    case "today":
      return taskDate && isSameDay(taskDate, today);
    case "week":
      return taskDate && isWithin(taskDate, today, 7);
    case "upcoming":
      return taskDate && isWithin(taskDate, today, 30);
    default:
      return true;
  }
}

function sortTasks(list) {
  const sortBy = sortSelect.value;
  return [...list].sort((a, b) => {
    if (sortBy === "created") {
      return new Date(b.createdAt) - new Date(a.createdAt);
    }
    if (sortBy === "title") {
      return a.title.localeCompare ? a.title.localeCompare(b.title) : a.title < b.title ? -1 : 1;
    }
    // default: due
    return compareDue(a, b);
  });
}

function compareDue(a, b) {
  const aDate = a.dueDate ? new Date(a.dueDate) : null;
  const bDate = b.dueDate ? new Date(b.dueDate) : null;
  if (!aDate && !bDate) return new Date(b.createdAt) - new Date(a.createdAt);
  if (!aDate) return 1;
  if (!bDate) return -1;
  return aDate - bDate;
}

function isSameDay(a, b) {
  return a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
}

function isWithin(date, from, days) {
  const diff = (date - from) / (1000 * 60 * 60 * 24);
  return diff >= 0 && diff <= days;
}

function render() {
  const filtered = tasks.filter(matchesFilters);
  const sorted = sortTasks(filtered);
  resultCount.textContent = `${sorted.length} shown`;
  emptyState.hidden = sorted.length !== 0;
  taskList.innerHTML = "";
  sorted.forEach(task => taskList.appendChild(renderTask(task)));
  renderStats();
}

function renderStats() {
  const total = tasks.length;
  const pending = tasks.filter(t => t.status === "PENDING");
  const done = tasks.filter(t => t.status === "DONE");
  const pendingMinutes = pending.reduce((acc, t) => acc + (Number(t.estimatedMinutes) || 0), 0);
  const doneMinutes = done.reduce((acc, t) => acc + (Number(t.estimatedMinutes) || 0), 0);

  statsContainer.innerHTML = "";
  const cards = [
    { label: "Total", value: total },
    { label: "Pending", value: pending.length },
    { label: "Done", value: done.length },
    { label: "Est. Pending", value: pendingMinutes ? pendingMinutes + "m" : "-" },
    { label: "Est. Done", value: doneMinutes ? doneMinutes + "m" : "-" },
  ];
  cards.forEach(card => {
    const el = document.createElement("div");
    el.className = "stat-card";
    el.innerHTML = `<h3>${card.label}</h3><div class="value">${card.value}</div>`;
    statsContainer.appendChild(el);
  });
}

function renderTask(task) {
  const card = document.createElement("article");
  card.className = "task-card";

  const header = document.createElement("div");
  header.className = "task-header";

  const title = document.createElement("div");
  title.innerHTML = `<strong>${escapeHtml(task.title)}</strong>`;

  if (task.subject) {
    const subject = document.createElement("span");
    subject.className = "badge";
    subject.textContent = task.subject;
    header.appendChild(subject);
  }

  if (task.dueDate) {
    const due = document.createElement("span");
    due.className = "badge due";
    due.textContent = `Due ${formatDate(task.dueDate)}`;
    header.appendChild(due);
  }

  if (task.status === "DONE") {
    const done = document.createElement("span");
    done.className = "badge done";
    done.textContent = "Done";
    header.appendChild(done);
  }

  card.appendChild(title);
  card.appendChild(header);

  if (task.notes) {
    const body = document.createElement("div");
    body.className = "task-body";
    body.textContent = task.notes;
    card.appendChild(body);
  }

  const meta = document.createElement("div");
  meta.className = "task-meta";
  meta.innerHTML = [
    task.dueDate ? `📅 ${formatDate(task.dueDate)}` : "📅 No due date",
    task.estimatedMinutes ? `⏱️ ${task.estimatedMinutes}m` : "⏱️ n/a",
  ].join(" · ");
  card.appendChild(meta);

  const actions = document.createElement("div");
  actions.className = "task-actions";

  const toggleBtn = document.createElement("button");
  toggleBtn.className = "ghost small";
  toggleBtn.textContent = task.status === "DONE" ? "Mark pending" : "Mark done";
  toggleBtn.addEventListener("click", () => toggleStatus(task.id));

  const editBtn = document.createElement("button");
  editBtn.className = "ghost small";
  editBtn.textContent = "Edit";
  editBtn.addEventListener("click", () => startEdit(task.id));

  const delBtn = document.createElement("button");
  delBtn.className = "ghost small";
  delBtn.textContent = "Delete";
  delBtn.addEventListener("click", () => deleteTask(task.id));

  actions.appendChild(toggleBtn);
  actions.appendChild(editBtn);
  actions.appendChild(delBtn);
  card.appendChild(actions);

  return card;
}

function handleFileEstimate() {
  const file = fileInput.files?.[0];
  suggestedMinutes = null;
  applyEstimateBtn.disabled = true;
  if (!file) {
    estimateResult.textContent = "No file selected.";
    return;
  }
  const maxSize = 1_000_000; // ~1MB
  if (file.size > maxSize) {
    estimateResult.textContent = "File too large (limit ~1MB for quick estimate).";
    return;
  }
  const reader = new FileReader();
  reader.onerror = () => {
    estimateResult.textContent = "Could not read file.";
  };
  reader.onload = () => {
    try {
      const text = String(reader.result || "");
      const words = countWords(text);
      const minutes = Math.max(1, Math.ceil(words / 200));
      suggestedMinutes = minutes;
      estimateResult.textContent = `≈${minutes} min based on ${words} words @200 wpm.`;
      applyEstimateBtn.disabled = false;
    } catch (err) {
      estimateResult.textContent = "Unable to estimate.";
    }
  };
  reader.readAsText(file);
}

function countWords(text) {
  const matches = text.trim().match(/\S+/g);
  return matches ? matches.length : 0;
}

function toggleStatus(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;
  task.status = task.status === "DONE" ? "PENDING" : "DONE";
  task.updatedAt = new Date().toISOString();
  saveTasks();
  render();
}

function startEdit(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;
  editingId = id;
  titleInput.value = task.title;
  subjectInput.value = task.subject || "";
  dueInput.value = task.dueDate || "";
  estimateInput.value = task.estimatedMinutes ?? "";
  notesInput.value = task.notes || "";
  submitBtn.textContent = "Save changes";
  formMode.textContent = "Edit task";
  formTitle.textContent = "Update task";
  cancelEditBtn.hidden = false;
  titleInput.focus();
}

function deleteTask(id) {
  const ok = confirm("Delete this task?");
  if (!ok) return;
  tasks = tasks.filter(t => t.id !== id);
  saveTasks();
  render();
  if (editingId === id) resetForm();
}

function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));
}

render();

