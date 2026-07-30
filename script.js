(function() {
    'use strict';

    // ============================================================
    //  AUTH SERVICE
    // ============================================================
    const AuthService = {
        _currentUser: null,

        getUsers() {
            return JSON.parse(localStorage.getItem('zentasks_users')) || [];
        },

        saveUsers(users) {
            localStorage.setItem('zentasks_users', JSON.stringify(users));
        },

        register(name, email, password) {
            let users = this.getUsers();
            if (users.find(u => u.email === email)) {
                return { success: false, message: 'Email already exists.' };
            }
            const newUser = {
                id: Date.now(),
                name: name.trim(),
                email: email.trim(),
                password: password
            };
            users.push(newUser);
            this.saveUsers(users);
            this._currentUser = newUser;
            localStorage.setItem('zentasks_current_user', JSON.stringify(newUser));
            return { success: true, user: newUser };
        },

        login(email, password) {
            let users = this.getUsers();
            const user = users.find(u => u.email === email && u.password === password);
            if (!user) {
                return { success: false, message: 'Invalid email or password.' };
            }
            this._currentUser = user;
            localStorage.setItem('zentasks_current_user', JSON.stringify(user));
            return { success: true, user };
        },

        logout() {
            this._currentUser = null;
            localStorage.removeItem('zentasks_current_user');
        },

        getCurrentUser() {
            if (this._currentUser) return this._currentUser;
            const userData = localStorage.getItem('zentasks_current_user');
            if (userData) {
                this._currentUser = JSON.parse(userData);
                return this._currentUser;
            }
            return null;
        }
    };

    // ============================================================
    //  QUOTES
    // ============================================================
    const QUOTES = [
        { text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
        { text: "Done is better than perfect.", author: "Sheryl Sandberg" },
        { text: "The best time to start was yesterday. The next best time is now.", author: "Unknown" },
        { text: "Success is the sum of small efforts repeated day in and day out.", author: "Robert Collier" },
        { text: "Start where you are. Use what you have. Do what you can.", author: "Arthur Ashe" },
        { text: "The only way to do great work is to love what you do.", author: "Steve Jobs" },
        { text: "Small daily improvements over time lead to stunning results.", author: "Robin Sharma" },
        { text: "Focus on being productive instead of busy.", author: "Tim Ferriss" },
        { text: "You don't have to be extreme, just consistent.", author: "Unknown" },
        { text: "Dream big. Start small. Act now.", author: "Robin Sharma" },
    ];

    // ============================================================
    //  DOM REFS
    // ============================================================
    const authPage = document.getElementById('authPage');
    const appPage = document.getElementById('appPage');
    const authError = document.getElementById('authError');
    const authTabs = document.querySelectorAll('.auth-tab');
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    const loginEmail = document.getElementById('loginEmail');
    const loginPassword = document.getElementById('loginPassword');
    const registerName = document.getElementById('registerName');
    const registerEmail = document.getElementById('registerEmail');
    const registerPassword = document.getElementById('registerPassword');
    const logoutBtn = document.getElementById('logoutBtn');
    const profileAvatar = document.getElementById('profileAvatar');
    const profileName = document.getElementById('profileName');
    const profileEmail = document.getElementById('profileEmail');

    const taskListEl = document.getElementById('taskList');
    const totalEl = document.getElementById('totalTasks');
    const completedEl = document.getElementById('completedTasks');
    const pendingEl = document.getElementById('pendingTasks');
    const progressFill = document.getElementById('progressFill');
    const progressText = document.getElementById('progressText');
    const searchInput = document.getElementById('searchInput');
    const filterBtns = document.querySelectorAll('.filter-btn');
    const addTaskBtn = document.getElementById('addTaskBtn');
    const clearCompletedBtn = document.getElementById('clearCompletedBtn');
    const modalOverlay = document.getElementById('modalOverlay');
    const modalClose = document.getElementById('modalClose');
    const modalCancelBtn = document.getElementById('modalCancelBtn');
    const taskForm = document.getElementById('taskForm');
    const taskTitleInput = document.getElementById('taskTitleInput');
    const taskCategoryInput = document.getElementById('taskCategoryInput');
    const taskPriorityInput = document.getElementById('taskPriorityInput');
    const taskDueInput = document.getElementById('taskDueInput');
    const taskTimeInput = document.getElementById('taskTimeInput');
    const modalSubmitText = document.getElementById('modalSubmitText');
    const modalTitle = document.getElementById('modalTitle');
    const themeToggle = document.getElementById('themeToggle');
    const toastContainer = document.getElementById('toastContainer');
    const quoteText = document.getElementById('quoteText');
    const quoteAuthor = document.getElementById('quoteAuthor');

    // ============================================================
    //  STATE
    // ============================================================
    let tasks = [];
    let currentFilter = 'all';
    let searchQuery = '';
    let editingId = null;
    let currentTheme = 'dark';
    let deadlineInterval = null;

    // ============================================================
    //  AUTH FUNCTIONS
    // ============================================================
    function setAuthError(message) {
        authError.textContent = message;
    }

    function clearAuthError() {
        authError.textContent = '';
    }

    function showAuthPage() {
        authPage.classList.remove('hidden');
        appPage.classList.add('hidden');
    }

    function showAppPage() {
        authPage.classList.add('hidden');
        appPage.classList.remove('hidden');
        // Update profile
        const user = AuthService.getCurrentUser();
        if (user) {
            profileAvatar.textContent = user.name.charAt(0).toUpperCase();
            profileName.textContent = user.name;
            profileEmail.textContent = user.email;
        }
        // Load tasks for this user
        loadTasks();
        render();
        startDeadlineChecker();
    }

    function switchAuthTab(tab) {
        authTabs.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tab);
        });
        loginForm.classList.toggle('active', tab === 'login');
        registerForm.classList.toggle('active', tab === 'register');
        clearAuthError();
    }

    // ============================================================
    //  STORAGE (User-scoped)
    // ============================================================
    function getStorageKey() {
        const user = AuthService.getCurrentUser();
        return user ? `zentasks_tasks_${user.id}` : null;
    }

    function loadTasks() {
        const key = getStorageKey();
        if (!key) {
            tasks = [];
            return;
        }
        try {
            const stored = localStorage.getItem(key);
            if (stored) {
                tasks = JSON.parse(stored);
                tasks = tasks.map(t => ({
                    ...t,
                    dueDate: t.dueDate || null,
                    dueTime: t.dueTime || null,
                    deadlineNotified: t.deadlineNotified || false
                }));
            } else {
                tasks = [{
                    id: Date.now() + 1,
                    title: 'Welcome to ZenTasks!',
                    completed: false,
                    category: 'personal',
                    priority: 'medium',
                    dueDate: null,
                    dueTime: null,
                    deadlineNotified: false,
                    createdAt: Date.now()
                }, {
                    id: Date.now() + 2,
                    title: 'Try adding a new task with a deadline',
                    completed: false,
                    category: 'work',
                    priority: 'high',
                    dueDate: null,
                    dueTime: null,
                    deadlineNotified: false,
                    createdAt: Date.now() + 100
                }, {
                    id: Date.now() + 3,
                    title: 'Mark me as done ✓',
                    completed: true,
                    category: 'study',
                    priority: 'low',
                    dueDate: null,
                    dueTime: null,
                    deadlineNotified: false,
                    createdAt: Date.now() + 200
                }];
                saveTasks();
            }
        } catch (_) {
            tasks = [];
        }
    }

    function saveTasks() {
        const key = getStorageKey();
        if (!key) return;
        localStorage.setItem(key, JSON.stringify(tasks));
    }

    // ============================================================
    //  THEME
    // ============================================================
    function loadTheme() {
        const saved = localStorage.getItem('zentasks_theme');
        if (saved === 'light') {
            currentTheme = 'light';
        } else {
            currentTheme = 'dark';
        }
        applyTheme();
    }

    function applyTheme() {
        document.documentElement.setAttribute('data-theme', currentTheme);
        const icon = themeToggle.querySelector('i');
        if (currentTheme === 'light') {
            icon.className = 'fas fa-sun';
        } else {
            icon.className = 'fas fa-moon';
        }
        localStorage.setItem('zentasks_theme', currentTheme);
    }

    function toggleTheme() {
        currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
        applyTheme();
    }

    // ============================================================
    //  RENDER
    // ============================================================
    function getFilteredTasks() {
        let filtered = [...tasks];

        if (searchQuery.trim()) {
            const q = searchQuery.trim().toLowerCase();
            filtered = filtered.filter(t => t.title.toLowerCase().includes(q));
        }

        if (currentFilter === 'active') {
            filtered = filtered.filter(t => !t.completed);
        } else if (currentFilter === 'completed') {
            filtered = filtered.filter(t => t.completed);
        }

        filtered.sort((a, b) => {
            if (a.completed !== b.completed) return a.completed ? 1 : -1;
            return b.createdAt - a.createdAt;
        });

        return filtered;
    }

    function render() {
        const filtered = getFilteredTasks();
        const total = tasks.length;
        const completed = tasks.filter(t => t.completed).length;
        const pending = total - completed;
        const pct = total === 0 ? 0 : Math.round((completed / total) * 100);

        totalEl.textContent = total;
        completedEl.textContent = completed;
        pendingEl.textContent = pending;
        progressFill.style.width = `${pct}%`;
        progressText.textContent = `${pct}%`;

        if (filtered.length === 0) {
            taskListEl.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-tasks"></i>
                    <h3>${searchQuery.trim() ? 'No matching tasks' : 'All caught up!'}</h3>
                    <p>${searchQuery.trim() ? 'Try a different search term.' : 'Add a new task to get started.'}</p>
                </div>
            `;
            return;
        }

        let html = '';
        filtered.forEach(task => {
            const checked = task.completed ? 'checked' : '';
            const completedClass = task.completed ? 'completed' : '';
            const categoryLabel = task.category || 'personal';
            const priorityLabel = task.priority || 'medium';

            let dueDisplay = '';
            if (task.dueDate) {
                const dateStr = formatDate(task.dueDate);
                const timeStr = task.dueTime ? ` at ${task.dueTime}` : '';
                dueDisplay = `<span><i class="far fa-calendar-alt"></i> ${dateStr}${timeStr}</span>`;
            }

            let deadlineClass = '';
            let alarmIcon = '';
            if (task.dueDate && !task.completed) {
                const now = new Date();
                const deadline = new Date(task.dueDate + 'T' + (task.dueTime || '23:59'));
                const diff = (deadline - now) / 1000;
                if (diff < 0) {
                    deadlineClass = 'overdue';
                    alarmIcon = '<i class="fas fa-bell alarm-icon"></i>';
                } else if (diff < 3600) {
                    deadlineClass = 'approaching';
                    alarmIcon = '<i class="fas fa-clock alarm-icon"></i>';
                }
            }

            html += `
                <div class="task-item ${completedClass} ${deadlineClass}" data-id="${task.id}">
                    <button class="task-check ${checked}" data-id="${task.id}" aria-label="Toggle task completion">
                        <i class="fas fa-check"></i>
                    </button>
                    <div class="task-info">
                        <span class="task-title">${escapeHtml(task.title)} ${alarmIcon}</span>
                        <div class="task-meta">
                            <span class="badge ${categoryLabel}">${categoryLabel}</span>
                            <span class="badge priority-${priorityLabel}">${priorityLabel}</span>
                            ${dueDisplay}
                        </div>
                    </div>
                    <div class="task-actions">
                        <button class="edit-btn" data-id="${task.id}" aria-label="Edit task">
                            <i class="fas fa-pen"></i>
                        </button>
                        <button class="delete-btn" data-id="${task.id}" aria-label="Delete task">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
            `;
        });

        taskListEl.innerHTML = html;
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function formatDate(dateStr) {
        if (!dateStr) return '';
        const d = new Date(dateStr + 'T00:00:00');
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }

    // ============================================================
    //  TOASTS
    // ============================================================
    function showToast(message, icon = 'fa-check-circle', duration = 4000) {
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.innerHTML = `<i class="fas ${icon}"></i> <span>${message}</span>`;
        toastContainer.appendChild(toast);

        setTimeout(() => {
            toast.classList.add('out');
            setTimeout(() => {
                toast.remove();
            }, 400);
        }, duration);
    }

    // ============================================================
    //  CRUD
    // ============================================================
    function addTask(title, category, priority, dueDate, dueTime) {
        const task = {
            id: Date.now() + Math.random() * 1000,
            title: title.trim(),
            completed: false,
            category: category || 'personal',
            priority: priority || 'medium',
            dueDate: dueDate || null,
            dueTime: dueTime || null,
            deadlineNotified: false,
            createdAt: Date.now()
        };
        tasks.push(task);
        saveTasks();
        render();
        showToast('Task added successfully!', 'fa-plus-circle');
        return task;
    }

    function deleteTask(id) {
        const task = tasks.find(t => t.id === id);
        if (!task) return;
        if (!confirm(`Delete "${task.title}"?`)) return;
        tasks = tasks.filter(t => t.id !== id);
        saveTasks();
        render();
        showToast('Task deleted.', 'fa-trash');
    }

    function toggleComplete(id) {
        const task = tasks.find(t => t.id === id);
        if (!task) return;
        task.completed = !task.completed;
        if (task.completed) {
            task.deadlineNotified = true;
        } else {
            task.deadlineNotified = false;
        }
        saveTasks();
        render();
        const msg = task.completed ? 'Task completed! 🎉' : 'Task reopened.';
        showToast(msg, task.completed ? 'fa-check-circle' : 'fa-undo');
    }

    function updateTask(id, title, category, priority, dueDate, dueTime) {
        const task = tasks.find(t => t.id === id);
        if (!task) return;
        task.title = title.trim();
        task.category = category || 'personal';
        task.priority = priority || 'medium';
        task.dueDate = dueDate || null;
        task.dueTime = dueTime || null;
        task.deadlineNotified = false;
        saveTasks();
        render();
        showToast('Task updated.', 'fa-pen');
    }

    function clearCompleted() {
        const completedTasks = tasks.filter(t => t.completed);
        if (completedTasks.length === 0) {
            showToast('No completed tasks to clear.', 'fa-exclamation-circle', 2000);
            return;
        }
        if (!confirm(`Clear ${completedTasks.length} completed task(s)?`)) return;
        tasks = tasks.filter(t => !t.completed);
        saveTasks();
        render();
        showToast('Completed tasks cleared.', 'fa-check-double');
    }

    // ============================================================
    //  DEADLINE ALARM SYSTEM
    // ============================================================
    function startDeadlineChecker() {
        if (deadlineInterval) clearInterval(deadlineInterval);
        checkDeadlines();
        deadlineInterval = setInterval(checkDeadlines, 30000);
    }

    function stopDeadlineChecker() {
        if (deadlineInterval) {
            clearInterval(deadlineInterval);
            deadlineInterval = null;
        }
    }

    function checkDeadlines() {
        const now = new Date();
        let alarmsTriggered = false;

        tasks.forEach(task => {
            if (task.completed) return;
            if (!task.dueDate) return;

            const deadline = new Date(task.dueDate + 'T' + (task.dueTime || '23:59'));
            const diff = (deadline - now) / 1000;

            let isOverdue = diff < 0;
            let isApproaching = diff > 0 && diff < 3600;

            if ((isOverdue || isApproaching) && !task.deadlineNotified) {
                let message = '';
                let icon = '';
                if (isOverdue) {
                    const timeStr = task.dueTime ? ` at ${task.dueTime}` : '';
                    message = `⏰ Overdue: "${task.title}" (Due ${task.dueDate}${timeStr})`;
                    icon = 'fa-bell';
                } else {
                    message = `⏰ Approaching: "${task.title}" (Due in less than 1 hour)`;
                    icon = 'fa-clock';
                }

                showToast(message, icon, 6000);

                if ('Notification' in window && Notification.permission === 'granted') {
                    const timeStr = task.dueTime ? ` at ${task.dueTime}` : '';
                    new Notification(`📋 ${isOverdue ? 'Overdue' : 'Approaching'} Task`, {
                        body: `${task.title} - Due ${task.dueDate}${timeStr}`,
                        icon: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 24 24" fill="none" stroke="%235E6F3C" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"%3E%3Cpath d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/%3E%3Cpolyline points="22 4 12 14.01 9 11.01"/%3E%3C/svg%3E'
                    });
                }

                task.deadlineNotified = true;
                alarmsTriggered = true;
                saveTasks();
            }

            if (!isOverdue && !isApproaching && task.deadlineNotified) {
                task.deadlineNotified = false;
                saveTasks();
            }
        });

        if (alarmsTriggered) {
            render();
        }
    }

    // ============================================================
    //  MODAL
    // ============================================================
    function openModal(mode = 'add', task = null) {
        editingId = null;
        modalTitle.textContent = 'Add Task';
        modalSubmitText.textContent = 'Add Task';
        taskForm.reset();
        taskTitleInput.value = '';
        taskCategoryInput.value = 'personal';
        taskPriorityInput.value = 'medium';
        taskDueInput.value = '';
        taskTimeInput.value = '';

        if (mode === 'edit' && task) {
            editingId = task.id;
            modalTitle.textContent = 'Edit Task';
            modalSubmitText.textContent = 'Update Task';
            taskTitleInput.value = task.title;
            taskCategoryInput.value = task.category || 'personal';
            taskPriorityInput.value = task.priority || 'medium';
            taskDueInput.value = task.dueDate || '';
            taskTimeInput.value = task.dueTime || '';
        }

        modalOverlay.classList.add('open');
        setTimeout(() => taskTitleInput.focus(), 150);
    }

    function closeModal() {
        modalOverlay.classList.remove('open');
        editingId = null;
    }

    function handleModalSubmit(e) {
        e.preventDefault();
        const title = taskTitleInput.value.trim();
        if (!title) {
            showToast('Please enter a task title.', 'fa-exclamation-circle', 2000);
            taskTitleInput.focus();
            return;
        }
        const category = taskCategoryInput.value;
        const priority = taskPriorityInput.value;
        const dueDate = taskDueInput.value || null;
        const dueTime = taskTimeInput.value || null;

        if (editingId) {
            updateTask(editingId, title, category, priority, dueDate, dueTime);
        } else {
            addTask(title, category, priority, dueDate, dueTime);
        }
        closeModal();
    }

    // ============================================================
    //  SET RANDOM QUOTE
    // ============================================================
    function setRandomQuote() {
        const q = QUOTES[Math.floor(Math.random() * QUOTES.length)];
        quoteText.textContent = q.text;
        quoteAuthor.textContent = `— ${q.author}`;
    }

    // ============================================================
    //  EVENT DELEGATION (task list)
    // ============================================================
    taskListEl.addEventListener('click', (e) => {
        const target = e.target.closest('button');
        if (!target) return;

        if (target.classList.contains('task-check')) {
            const id = Number(target.dataset.id);
            if (id) toggleComplete(id);
            return;
        }

        if (target.classList.contains('delete-btn')) {
            const id = Number(target.dataset.id);
            if (id) deleteTask(id);
            return;
        }

        if (target.classList.contains('edit-btn')) {
            const id = Number(target.dataset.id);
            const task = tasks.find(t => t.id === id);
            if (task) openModal('edit', task);
            return;
        }
    });

    // ============================================================
    //  FILTERS & SEARCH
    // ============================================================
    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFilter = btn.dataset.filter;
            render();
        });
    });

    searchInput.addEventListener('input', () => {
        searchQuery = searchInput.value;
        render();
    });

    // ============================================================
    //  MODAL EVENTS
    // ============================================================
    addTaskBtn.addEventListener('click', () => openModal('add'));
    modalClose.addEventListener('click', closeModal);
    modalCancelBtn.addEventListener('click', closeModal);
    modalOverlay.addEventListener('click', (e) => {
        if (e.target === modalOverlay) closeModal();
    });
    taskForm.addEventListener('submit', handleModalSubmit);

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (modalOverlay.classList.contains('open')) closeModal();
        }
        if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
            e.preventDefault();
            searchInput.focus();
        }
    });

    searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !searchInput.value.trim()) {
            e.preventDefault();
            openModal('add');
        }
    });

    // ============================================================
    //  CLEAR COMPLETED
    // ============================================================
    clearCompletedBtn.addEventListener('click', clearCompleted);

    // ============================================================
    //  RIPPLE EFFECT (buttons)
    // ============================================================
    document.querySelectorAll('.btn-primary').forEach(btn => {
        btn.addEventListener('click', function(e) {
            const rect = this.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            const ripple = document.createElement('span');
            ripple.className = 'ripple';
            const size = Math.max(rect.width, rect.height) * 0.6;
            ripple.style.width = ripple.style.height = `${size}px`;
            ripple.style.left = `${x - size / 2}px`;
            ripple.style.top = `${y - size / 2}px`;
            this.appendChild(ripple);
            setTimeout(() => ripple.remove(), 600);
        });
    });

    // ============================================================
    //  AUTH EVENTS
    // ============================================================
    authTabs.forEach(btn => {
        btn.addEventListener('click', () => {
            switchAuthTab(btn.dataset.tab);
        });
    });

    loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        clearAuthError();
        const email = loginEmail.value.trim();
        const password = loginPassword.value;
        if (!email || !password) {
            setAuthError('Please fill in all fields.');
            return;
        }
        const result = AuthService.login(email, password);
        if (result.success) {
            showAppPage();
            showToast(`Welcome back, ${result.user.name}!`, 'fa-user-circle');
        } else {
            setAuthError(result.message);
        }
    });

    registerForm.addEventListener('submit', (e) => {
        e.preventDefault();
        clearAuthError();
        const name = registerName.value.trim();
        const email = registerEmail.value.trim();
        const password = registerPassword.value;
        if (!name || !email || !password) {
            setAuthError('Please fill in all fields.');
            return;
        }
        if (password.length < 6) {
            setAuthError('Password must be at least 6 characters.');
            return;
        }
        const result = AuthService.register(name, email, password);
        if (result.success) {
            showAppPage();
            showToast(`Welcome, ${result.user.name}!`, 'fa-user-circle');
        } else {
            setAuthError(result.message);
        }
    });

    logoutBtn.addEventListener('click', () => {
        if (confirm('Are you sure you want to logout?')) {
            AuthService.logout();
            stopDeadlineChecker();
            tasks = [];
            showAuthPage();
            showToast('Logged out successfully.', 'fa-sign-out-alt');
            // Reset auth forms
            loginForm.reset();
            registerForm.reset();
            switchAuthTab('login');
        }
    });

    // ============================================================
    //  INIT
    // ============================================================
    function init() {
        loadTheme();

        // Request notification permission
        if ('Notification' in window) {
            Notification.requestPermission();
        }

        // Check if user is logged in
        const currentUser = AuthService.getCurrentUser();
        if (currentUser) {
            showAppPage();
            setRandomQuote();
        } else {
            showAuthPage();
            switchAuthTab('login');
        }

        // Theme toggle
        themeToggle.addEventListener('click', toggleTheme);

        console.log('✨ ZenTasks loaded successfully!');
    }

    init();

})();