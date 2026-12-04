
const API_URL = "https://jsonplaceholder.typicode.com/todos";

const taskForm = document.getElementById("taskForm");
const taskInput = document.getElementById("taskInput");
const taskList = document.getElementById("taskList");
const totalTasks = document.getElementById("totalTasks");
const remainingTasks = document.getElementById("remainingTasks");
const emptyMessage = document.getElementById("emptyMessage");
const loading = document.getElementById("loading");
const apiStatus = document.getElementById("apiStatus");
const clearCompleted = document.getElementById("clearCompleted");
const addBtn = document.getElementById("addBtn");

let tasks = [];
let currentFilter = "all";
let nextId = -1;

// Load saved favorites
let favorites = JSON.parse(
    localStorage.getItem("todoFavorites") || "[]"
);

document.getElementById("date").textContent =
    new Date().toLocaleDateString("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric"
    });

// Save favorites
function saveFavorites() {
    localStorage.setItem(
        "todoFavorites",
        JSON.stringify(favorites)
    );
}

// API request
async function apiRequest(url, options = {}) {
    const response = await fetch(url, options);

    if (!response.ok) {
        throw new Error("Request failed: " + response.status);
    }

    return response.json();
}

// Load tasks
async function loadTasks() {
    loading.style.display = "block";
    taskList.style.display = "none";

    try {
        const data = await apiRequest(API_URL + "?_limit=5");

        tasks = data.map(item => ({
            id: item.id,
            title: item.title,
            completed: item.completed
        }));

        apiStatus.textContent = "🟢 API Connected Successfully";

    } catch (error) {
        console.error(error);
        apiStatus.textContent = "🔴 API connection failed";
        tasks = [];

    } finally {
        loading.style.display = "none";
        taskList.style.display = "block";
        renderTasks();
    }
}

// Render tasks
function renderTasks() {
    taskList.innerHTML = "";

    const filteredTasks = tasks.filter(task => {
        if (currentFilter === "active") {
            return !task.completed;
        }

        if (currentFilter === "completed") {
            return task.completed;
        }

        if (currentFilter === "favorites") {
            return favorites.includes(task.id);
        }

        return true;
    });

    filteredTasks.forEach(task => {
        const li = document.createElement("li");
        li.className = "task-item";

        if (task.completed) {
            li.classList.add("completed");
        }

        // Checkbox
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = task.completed;

        checkbox.addEventListener("change", () => {
            toggleTask(task.id);
        });

        // Task title
        const span = document.createElement("span");
        span.className = "task-text";
        span.textContent = task.title;

        // Favorite button
        const favoriteBtn = document.createElement("button");
        favoriteBtn.className = "favorite-btn";

        const isFavorite = favorites.includes(task.id);

        favoriteBtn.textContent = isFavorite ? "★" : "☆";
        favoriteBtn.classList.toggle("active", isFavorite);

        favoriteBtn.setAttribute(
            "aria-label",
            isFavorite ? "Remove from favorites" : "Add to favorites"
        );

        favoriteBtn.addEventListener("click", () => {
            toggleFavorite(task.id);
        });

        // Delete button
        const deleteBtn = document.createElement("button");
        deleteBtn.className = "delete-btn";
        deleteBtn.textContent = "✕";

        deleteBtn.addEventListener("click", () => {
            deleteTask(task.id);
        });

        li.append(
            checkbox,
            span,
            favoriteBtn,
            deleteBtn
        );

        taskList.appendChild(li);
    });

    // Statistics
    const completedCount = tasks.filter(
        task => task.completed
    ).length;

    totalTasks.textContent = tasks.length;

    remainingTasks.textContent =
        (tasks.length - completedCount) + " tasks remaining";

    // Empty message
    if (filteredTasks.length === 0) {
        emptyMessage.style.display = "block";

        emptyMessage.querySelector("p").textContent =
            currentFilter === "favorites"
                ? "No favorite tasks yet. Add some ⭐"
                : tasks.length === 0
                    ? "No tasks yet. Add your first task!"
                    : "No tasks in this category.";
    } else {
        emptyMessage.style.display = "none";
    }
}

// Toggle favorite
function toggleFavorite(id) {
    if (favorites.includes(id)) {
        favorites = favorites.filter(item => item !== id);
    } else {
        favorites.push(id);
    }

    saveFavorites();
    renderTasks();
}

// Add task
taskForm.addEventListener("submit", async event => {
    event.preventDefault();

    const title = taskInput.value.trim();

    if (!title) return;

    addBtn.disabled = true;
    addBtn.textContent = "Adding...";

    try {
        const newTask = await apiRequest(API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                title: title,
                completed: false,
                userId: 1
            })
        });

        tasks.unshift({
            id: nextId--,
            title: newTask.title || title,
            completed: false
        });

        taskInput.value = "";
        currentFilter = "all";

        updateFilters();
        renderTasks();

    } catch (error) {
        console.error(error);
        alert("Unable to add task.");

    } finally {
        addBtn.disabled = false;
        addBtn.textContent = "+ Add";
    }
});

// Toggle completed
async function toggleTask(id) {
    const task = tasks.find(item => item.id === id);

    if (!task) return;

    const oldStatus = task.completed;
    task.completed = !oldStatus;

    renderTasks();

    try {
        if (id > 0) {
            await apiRequest(API_URL + "/" + id, {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    completed: task.completed
                })
            });
        }

    } catch (error) {
        console.error(error);

        task.completed = oldStatus;
        renderTasks();

        alert("Unable to update task.");
    }
}

// Delete task
async function deleteTask(id) {
    const index = tasks.findIndex(item => item.id === id);

    if (index === -1) return;

    const deletedTask = tasks[index];

    tasks.splice(index, 1);

    // Remove from favorites too
    favorites = favorites.filter(item => item !== id);
    saveFavorites();

    renderTasks();

    try {
        if (id > 0) {
            await apiRequest(API_URL + "/" + id, {
                method: "DELETE"
            });
        }

    } catch (error) {
        console.error(error);

        tasks.splice(index, 0, deletedTask);
        renderTasks();

        alert("Unable to delete task.");
    }
}

// Filter tasks
document.querySelectorAll(".filter").forEach(button => {
    button.addEventListener("click", () => {
        currentFilter = button.dataset.filter;

        updateFilters();
        renderTasks();
    });
});

// Update filter buttons
function updateFilters() {
    document.querySelectorAll(".filter").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.filter === currentFilter
        );
    });
}

// Clear completed
clearCompleted.addEventListener("click", async () => {
    const completedTasks = tasks.filter(
        task => task.completed
    );

    if (completedTasks.length === 0) return;

    const previousTasks = [...tasks];
    const previousFavorites = [...favorites];

    tasks = tasks.filter(task => !task.completed);

    const deletedIds = completedTasks.map(task => task.id);

    favorites = favorites.filter(
        id => !deletedIds.includes(id)
    );

    saveFavorites();
    renderTasks();

    try {
        await Promise.all(
            completedTasks
                .filter(task => task.id > 0)
                .map(task =>
                    apiRequest(API_URL + "/" + task.id, {
                        method: "DELETE"
                    })
                )
        );

    } catch (error) {
        console.error(error);

        tasks = previousTasks;
        favorites = previousFavorites;

        saveFavorites();
        renderTasks();

        alert("Unable to clear completed tasks.");
    }
});

// Start app
loadTasks();
