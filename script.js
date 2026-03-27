const STORAGE_KEY = "taskflow_kanban_tasks";
const THEME_KEY = "taskflow_kanban_theme";

let tasks = [];
let draggedTaskId = null;

const searchInput = document.getElementById("searchInput");
const themeToggle = document.getElementById("themeToggle");
const openModalBtn = document.getElementById("openModalBtn");
const floatingAddBtn = document.getElementById("floatingAddBtn");
const closeModalBtn = document.getElementById("closeModalBtn");
const modalOverlay = document.getElementById("modalOverlay");
const taskModal = document.getElementById("taskModal");
const createTaskForm = document.getElementById("createTaskForm");

document.addEventListener("DOMContentLoaded", initApp);

function initApp() {
  loadTheme();
  loadTasks();
  bindGlobalEvents();
  bindCreateTaskForm();
  bindBoardDragEvents();
  renderTasks();
}

function loadTasks() {
  const savedTasks = localStorage.getItem(STORAGE_KEY);
  tasks = savedTasks ? JSON.parse(savedTasks) : [];
}

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function generateTaskId() {
  return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
}

function bindGlobalEvents() {
  searchInput.addEventListener("input", renderTasks);
  themeToggle.addEventListener("click", toggleTheme);

  openModalBtn.addEventListener("click", openTaskModal);
  floatingAddBtn.addEventListener("click", openTaskModal);
  closeModalBtn.addEventListener("click", closeTaskModal);
  modalOverlay.addEventListener("click", closeTaskModal);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeTaskModal();
    }
  });
}

function bindCreateTaskForm() {
  createTaskForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const title = document.getElementById("taskTitle").value.trim();
    const description = document.getElementById("taskDescription").value.trim();
    const fileName = document.getElementById("taskFileName").value.trim();

    if (!title) return;

    const newTask = {
      id: generateTaskId(),
      title,
      description,
      fileName,
      status: "todo",
      createdAt: new Date().toISOString()
    };

    tasks.push(newTask);
    saveTasks();
    renderTasks();
    createTaskForm.reset();
    closeTaskModal();
  });
}

function openTaskModal() {
  taskModal.classList.remove("hidden");
}

function closeTaskModal() {
  taskModal.classList.add("hidden");
}

function renderTasks() {
  const statuses = ["todo", "doing", "done"];
  const searchTerm = searchInput.value.trim().toLowerCase();

  statuses.forEach((status) => {
    const taskList = document.getElementById(status);
    taskList.innerHTML = "";

    let filteredTasks = tasks.filter((task) => task.status === status);

    if (searchTerm) {
      filteredTasks = filteredTasks.filter((task) => {
        const searchableText = `${task.title} ${task.description} ${task.fileName}`.toLowerCase();
        return searchableText.includes(searchTerm);
      });
    }

    if (filteredTasks.length === 0) {
      taskList.innerHTML = `<div class="empty-state">No tasks here</div>`;
    } else {
      filteredTasks.forEach((task) => {
        taskList.appendChild(createTaskCard(task));
      });
    }

    updateTaskCount(status);
  });
}

function createTaskCard(task) {
  const card = document.createElement("div");
  card.className = "task-card";
  card.draggable = true;
  card.dataset.id = task.id;

  const createdText = formatDate(task.createdAt);

  card.innerHTML = `
    <div class="task-view">
      <h3 class="task-title">${escapeHtml(task.title)}</h3>
      ${task.description ? `<p class="task-description">${escapeHtml(task.description)}</p>` : ""}
      ${task.fileName ? `<div class="file-badge">📄 ${escapeHtml(task.fileName)}</div>` : ""}
      <div class="task-footer">
        <span class="task-time">${createdText}</span>
        <div class="task-actions">
          <button class="task-action-btn edit-btn" data-action="edit">Edit</button>
          <button class="task-action-btn delete-btn" data-action="delete">Delete</button>
        </div>
      </div>
    </div>

    <div class="task-edit hidden">
      <input class="edit-input edit-title" type="text" value="${escapeHtmlAttribute(task.title)}" />
      <textarea class="edit-textarea edit-description" placeholder="Description">${escapeHtml(task.description || "")}</textarea>
      <input class="edit-input edit-file" type="text" value="${escapeHtmlAttribute(task.fileName || "")}" placeholder="File name" />
      <div class="task-actions">
        <button class="task-action-btn save-btn" data-action="save">Save</button>
        <button class="task-action-btn cancel-btn" data-action="cancel">Cancel</button>
      </div>
    </div>
  `;

  bindTaskCardEvents(card, task.id);
  return card;
}

function bindTaskCardEvents(card, taskId) {
  card.addEventListener("dragstart", () => {
    draggedTaskId = taskId;
    card.classList.add("dragging");
  });

  card.addEventListener("dragend", () => {
    draggedTaskId = null;
    card.classList.remove("dragging");
    removeColumnHighlights();
    renderTasks();
  });

  card.addEventListener("click", (event) => {
    const action = event.target.dataset.action;
    if (!action) return;

    if (action === "delete") {
      deleteTask(taskId);
    }

    if (action === "edit") {
      toggleEditMode(card, true);
    }

    if (action === "cancel") {
      toggleEditMode(card, false);
    }

    if (action === "save") {
      saveTaskEdits(card, taskId);
    }
  });
}

function toggleEditMode(card, editing) {
  const view = card.querySelector(".task-view");
  const edit = card.querySelector(".task-edit");

  view.classList.toggle("hidden", editing);
  edit.classList.toggle("hidden", !editing);
}

function saveTaskEdits(card, taskId) {
  const title = card.querySelector(".edit-title").value.trim();
  const description = card.querySelector(".edit-description").value.trim();
  const fileName = card.querySelector(".edit-file").value.trim();

  if (!title) {
    alert("Task title cannot be empty.");
    return;
  }

  const task = tasks.find((item) => item.id === taskId);
  if (!task) return;

  task.title = title;
  task.description = description;
  task.fileName = fileName;

  saveTasks();
  renderTasks();
}

function deleteTask(taskId) {
  const confirmed = confirm("Are you sure you want to delete this task?");
  if (!confirmed) return;

  tasks = tasks.filter((task) => task.id !== taskId);
  saveTasks();
  renderTasks();
}

function bindBoardDragEvents() {
  const columns = document.querySelectorAll(".column");

  columns.forEach((column) => {
    const taskList = column.querySelector(".task-list");

    column.addEventListener("dragover", (event) => {
      event.preventDefault();
      column.classList.add("drag-over");

      const draggedElement = document.querySelector(".dragging");
      if (!draggedElement) return;

      const afterElement = getDragAfterElement(taskList, event.clientY);

      if (afterElement == null) {
        taskList.appendChild(draggedElement);
      } else {
        taskList.insertBefore(draggedElement, afterElement);
      }
    });

    column.addEventListener("dragleave", (event) => {
      if (!column.contains(event.relatedTarget)) {
        column.classList.remove("drag-over");
      }
    });

    column.addEventListener("drop", (event) => {
      event.preventDefault();
      column.classList.remove("drag-over");

      if (!draggedTaskId) return;

      const newStatus = taskList.dataset.status;
      const reorderedIds = [...taskList.querySelectorAll(".task-card")].map((card) => card.dataset.id);

      updateTaskStatusAndOrder(draggedTaskId, newStatus, reorderedIds);
      saveTasks();
      renderTasks();
    });
  });
}

function updateTaskStatusAndOrder(taskId, newStatus, reorderedIds) {
  const movedTask = tasks.find((task) => task.id === taskId);
  if (!movedTask) return;

  movedTask.status = newStatus;

  const newColumnTasks = tasks.filter(
    (task) => task.status === newStatus && task.id !== taskId
  );

  const otherTasks = tasks.filter(
    (task) => task.status !== newStatus && task.id !== taskId
  );

  const reorderedTasks = [];

  reorderedIds.forEach((id) => {
    if (id === taskId) {
      reorderedTasks.push(movedTask);
    } else {
      const matchedTask = newColumnTasks.find((task) => task.id === id);
      if (matchedTask) {
        reorderedTasks.push(matchedTask);
      }
    }
  });

  if (!reorderedTasks.some((task) => task.id === taskId)) {
    reorderedTasks.push(movedTask);
  }

  tasks = [...otherTasks, ...reorderedTasks];
}

function getDragAfterElement(container, mouseY) {
  const draggableCards = [...container.querySelectorAll(".task-card:not(.dragging)")];

  return draggableCards.reduce(
    (closest, child) => {
      const box = child.getBoundingClientRect();
      const offset = mouseY - box.top - box.height / 2;

      if (offset < 0 && offset > closest.offset) {
        return { offset, element: child };
      }

      return closest;
    },
    { offset: Number.NEGATIVE_INFINITY }
  ).element;
}

function removeColumnHighlights() {
  document.querySelectorAll(".column").forEach((column) => {
    column.classList.remove("drag-over");
  });
}

function updateTaskCount(status) {
  const countElement = document.getElementById(`count-${status}`);
  const count = tasks.filter((task) => task.status === status).length;
  countElement.textContent = `${count} task${count !== 1 ? "s" : ""}`;
}

function toggleTheme() {
  document.body.classList.toggle("dark-mode");
  const isDark = document.body.classList.contains("dark-mode");
  document.querySelector(".toggle-label").textContent = isDark ? "Dark Mode" : "Light Mode";
  localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
}

function loadTheme() {
  const savedTheme = localStorage.getItem(THEME_KEY);

  if (savedTheme === "dark") {
    document.body.classList.add("dark-mode");
    document.querySelector(".toggle-label").textContent = "Dark Mode";
  } else {
    document.querySelector(".toggle-label").textContent = "Light Mode";
  }
}

function formatDate(dateString) {
  const date = new Date(dateString);
  return date.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function escapeHtmlAttribute(value) {
  return escapeHtml(value);
}