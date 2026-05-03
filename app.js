alert("Script Started!");

// Firebase Configuration
const firebaseConfig = {
    apiKey: "AIzaSyDzVxis8Z4CXop-TOnwO6TSG155tyH5YTY",
    authDomain: "family-budget-f1bc5.firebaseapp.com",
    projectId: "family-budget-f1bc5",
    storageBucket: "family-budget-f1bc5.firebasestorage.app",
    messagingSenderId: "606892867361",
    appId: "1:606892867361:web:8941c2f54f315cb54a8860",
    measurementId: "G-F43HMETCCF"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

// App State
let transactions = [];
let categories = [
    { name: 'Income', type: 'income', subcategories: [{ name: 'Salary', budget: 4000, isFixed: true }, { name: 'Side Gig', budget: 500, isFixed: false }] },
    { name: 'Auto & Transport', type: 'expense', subcategories: [{ name: 'Auto Insurance', budget: 224, isFixed: true }, { name: 'Gas', budget: 200, isFixed: false }] },
    { name: 'Bills & Utilities', type: 'expense', subcategories: [{ name: 'Electricity', budget: 150, isFixed: true }, { name: 'Internet', budget: 70, isFixed: true }] },
    { name: 'Food & Dining', type: 'expense', subcategories: [{ name: 'Groceries', budget: 600, isFixed: false }, { name: 'Restaurants', budget: 200, isFixed: false }] },
    { name: 'Health & Fitness', type: 'expense', subcategories: [{ name: 'Gym', budget: 187, isFixed: true }] },
    { name: 'Home', type: 'expense', subcategories: [{ name: 'Mortgage', budget: 1500, isFixed: true }, { name: 'Maintenance', budget: 100, isFixed: false }] },
    { name: 'Kids', type: 'expense', subcategories: [{ name: 'Activities', budget: 170, isFixed: false }] },
    { name: 'Homesteading', type: 'expense', subcategories: [{ name: 'Supplies', budget: 200, isFixed: false }] }
];
let selectedMonth = new Date().toISOString().slice(0, 7);
let drillDownCategory = null;
let currentUserProfile = localStorage.getItem('budgetly_user_profile') || '';

// DOM Elements
const views = document.querySelectorAll('.view');
const navLinks = document.querySelectorAll('.nav-links li');
const modal = document.getElementById('transaction-modal');
const closeModalBtns = document.querySelectorAll('.close-modal, .cancel-modal');
const transactionForm = document.getElementById('transaction-form');
const addCategoryBtn = document.getElementById('add-category-btn');
const monthPicker = document.getElementById('dashboard-month-picker');
const mainApp = document.getElementById('main-app');
const authContainer = document.getElementById('auth-container');
const profileSetup = document.getElementById('profile-setup');

// Auth State Observer
auth.onAuthStateChanged(user => {
    if (user) {
        authContainer.style.display = 'none';
        if (!currentUserProfile) {
            profileSetup.style.display = 'flex';
        } else {
            document.getElementById('current-user-tag').textContent = `User: ${currentUserProfile}`;
            mainApp.style.display = 'flex';
            loadData();
        }
    } else {
        authContainer.style.display = 'flex';
        mainApp.style.display = 'none';
        profileSetup.style.display = 'none';
    }
});

// Event Listeners for Auth
document.getElementById('btn-login')?.addEventListener('click', async () => {
    const email = document.getElementById('login-email').value;
    const pass = document.getElementById('login-password').value;
    try {
        await auth.signInWithEmailAndPassword(email, pass);
    } catch (e) {
        alert("Login failed: " + e.message);
    }
});

document.getElementById('btn-signup')?.addEventListener('click', async () => {
    const email = document.getElementById('signup-email').value;
    const pass = document.getElementById('signup-password').value;
    try {
        await auth.createUserWithEmailAndPassword(email, pass);
    } catch (e) {
        alert("Registration failed: " + e.message);
    }
});

document.getElementById('show-signup')?.addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('login-form').style.display = 'none';
    document.getElementById('signup-form').style.display = 'block';
});

document.getElementById('show-login')?.addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('login-form').style.display = 'block';
    document.getElementById('signup-form').style.display = 'none';
});

document.getElementById('btn-logout')?.addEventListener('click', () => {
    auth.signOut();
});

document.getElementById('btn-save-profile')?.addEventListener('click', () => {
    const name = document.getElementById('user-display-name').value;
    if (name) {
        currentUserProfile = name.trim();
        localStorage.setItem('budgetly_user_profile', currentUserProfile);
        profileSetup.style.display = 'none';
        document.getElementById('current-user-tag').textContent = `User: ${currentUserProfile}`;
        mainApp.style.display = 'flex';
        loadData();
    }
});

// Cloud Sync Functions
async function loadData() {
    const user = auth.currentUser;
    if (!user) return;
    try {
        const doc = await db.collection('budgets').doc(user.uid).get();
        if (doc.exists) {
            const data = doc.data();
            transactions = data.transactions || [];
            if (data.categories) categories = data.categories;
        } else {
            await saveData();
        }
        init();
    } catch (e) {
        console.error("Error loading cloud data:", e);
    }
}

async function saveData() {
    const user = auth.currentUser;
    if (!user) return;
    try {
        await db.collection('budgets').doc(user.uid).set({
            transactions: transactions,
            categories: categories
        });
    } catch (e) {
        console.error("Error saving cloud data:", e);
    }
}

// Initialization
function init() {
    initMonthPicker();
    setupNavigation();
    setupModals();
    populateCategoryDropdowns();
    
    const searchInput = document.getElementById('search-transactions');
    if (searchInput) {
        searchInput.oninput = () => renderTransactions();
    }

    renderTransactions();
    renderBudgetLimits();
    updateDashboard();
}

function initMonthPicker() {
    if (!monthPicker) return;
    monthPicker.innerHTML = '';
    const now = new Date();
    for (let i = -6; i <= 6; i++) {
        const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
        const value = d.toISOString().slice(0, 7);
        const label = d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
        const option = document.createElement('option');
        option.value = value;
        option.textContent = label;
        if (value === selectedMonth) option.selected = true;
        monthPicker.appendChild(option);
    }
    monthPicker.onchange = (e) => {
        selectedMonth = e.target.value;
        updateDashboard();
    };
}

function setupNavigation() {
    navLinks.forEach(link => {
        link.onclick = () => {
            const viewId = link.getAttribute('data-view');
            navLinks.forEach(l => l.classList.remove('active'));
            link.classList.add('active');
            views.forEach(v => v.classList.remove('active'));
            document.getElementById(viewId + '-view')?.classList.add('active');
            
            const titles = {
                dashboard: 'Dashboard',
                transactions: 'Transactions',
                planner: 'Budget Planner'
            };
            document.getElementById('view-title').textContent = titles[viewId];
            if(viewId === 'dashboard') updateDashboard();
        };
    });
}

function setupModals() {
    document.getElementById('open-txn-modal')?.onclick = () => {
        document.getElementById('txn-date').valueAsDate = new Date();
        modal.style.display = 'flex';
    };
    closeModalBtns.forEach(btn => {
        btn.onclick = () => {
            modal.style.display = 'none';
            transactionForm.reset();
        };
    });
}

transactionForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const catFull = document.getElementById('txn-category').value.split('::');
    const catObj = categories.find(c => c.name === catFull[0]);
    const newTxn = {
        id: Date.now().toString(),
        date: document.getElementById('txn-date').value,
        description: document.getElementById('txn-description').value,
        category: catFull[0],
        subcategory: catFull[1] || '',
        amount: parseFloat(document.getElementById('txn-amount').value),
        type: catObj ? catObj.type : 'expense',
        author: currentUserProfile
    };
    transactions.unshift(newTxn);
    await saveData();
    modal.style.display = 'none';
    transactionForm.reset();
    renderTransactions();
    updateDashboard();
});

function populateCategoryDropdowns() {
    const txnCatSelect = document.getElementById('txn-category');
    const filterCatSelect = document.getElementById('filter-category');
    let optionsHTML = '';
    categories.forEach(cat => {
        optionsHTML += `<optgroup label="${cat.name} (${cat.type})">`;
        cat.subcategories.forEach(sub => {
            optionsHTML += `<option value="${cat.name}::${sub.name}">${sub.name}</option>`;
        });
        optionsHTML += `</optgroup>`;
    });
    if (txnCatSelect) txnCatSelect.innerHTML = optionsHTML;
    if (filterCatSelect) {
        filterCatSelect.innerHTML = '<option value="all">All Categories</option>' + optionsHTML;
        filterCatSelect.onchange = () => renderTransactions();
    }
}

function renderTransactions() {
    const tbody = document.getElementById('transactions-body');
    const filterVal = document.getElementById('filter-category')?.value || 'all';
    const searchQuery = document.getElementById('search-transactions')?.value.toLowerCase() || '';
    if (!tbody) return;
    tbody.innerHTML = '';
    let filtered = transactions;
    if (filterVal !== 'all') {
        const [catName, subName] = filterVal.split('::');
        filtered = filtered.filter(t => t.category === catName && (subName === '' || t.subcategory === subName));
    }
    if (searchQuery !== '') {
        filtered = filtered.filter(t => t.description.toLowerCase().includes(searchQuery) || t.category.toLowerCase().includes(searchQuery));
    }
    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--text-muted)">No data matches.</td></tr>`;
        return;
    }
    filtered.forEach(txn => {
        const tr = document.createElement('tr');
        const isInc = txn.type === 'income';
        const initial = txn.author ? txn.author.charAt(0).toUpperCase() : '?';
        tr.innerHTML = `
            <td>${new Date(txn.date + 'T00:00:00').toLocaleDateString('en-US', {month:'short', day:'numeric'})}</td>
            <td>
                <div style="display:flex; align-items:center; gap:8px;">
                    <span title="${txn.author}" style="width:20px; height:20px; border-radius:50%; background:var(--border-color); display:flex; align-items:center; justify-content:center; font-size:10px;">${initial}</span>
                    ${txn.description}
                </div>
            </td>
            <td><span class="badge">${txn.category}</span></td>
            <td class="${isInc ? 'amount-income' : 'amount-expense'}">${isInc ? '+' : '-'}$${txn.amount.toFixed(2)}</td>
            <td><i class="ph ph-trash" style="cursor:pointer" onclick="deleteTransaction('${txn.id}')"></i></td>
        `;
        tbody.appendChild(tr);
    });
}

window.deleteTransaction = async function(id) {
    if (confirm("Delete this transaction?")) {
        transactions = transactions.filter(t => t.id !== id);
        await saveData();
        renderTransactions();
        updateDashboard();
    }
};

function renderBudgetLimits() {
    const list = document.getElementById('category-limits-list');
    if (!list) return;
    list.innerHTML = '';
    categories.forEach((cat, catIdx) => {
        const div = document.createElement('div');
        div.className = 'category-group';
        let total = cat.subcategories.reduce((a, b) => a + b.budget, 0);
        let html = `
            <div class="limit-info flex-between" style="padding:10px; background:rgba(0,0,0,0.1); border-radius:8px; margin-bottom:10px;">
                <span><strong>${cat.name}</strong> <i class="ph ph-trash" style="cursor:pointer; color:var(--danger)" onclick="deleteCategory(${catIdx})"></i></span>
                <span style="font-size:0.8rem">$${total} Total</span>
            </div>
            <div class="subcategories-list" style="padding-left:15px;">
        `;
        cat.subcategories.forEach((sub, subIdx) => {
            html += `
                <div class="limit-item" style="margin-bottom:8px; padding:8px; background:rgba(255,255,255,0.02); border-radius:8px;">
                    <div style="display:flex; align-items:center; gap:10px; flex:1;">
                        <i class="ph ${sub.isFixed ? 'ph-lock-simple' : 'ph-lock-simple-open'}" style="cursor:pointer" onclick="toggleFixed(${catIdx}, ${subIdx})"></i>
                        <span>${sub.name}</span>
                    </div>
                    <div style="display:flex; align-items:center; gap:8px;">
                        <input type="number" class="input-modern" style="width:70px; padding:4px;" value="${sub.budget}" onchange="updateBudget(${catIdx}, ${subIdx}, this.value)">
                        <i class="ph ph-trash" style="cursor:pointer; color:var(--danger)" onclick="deleteSubcategory(${catIdx}, ${subIdx})"></i>
                    </div>
                </div>
            `;
        });
        html += `<button class="btn btn-secondary" style="width:100%; font-size:0.75rem" onclick="addSubcategory(${catIdx})">+ Add Sub-category</button></div>`;
        div.innerHTML = html;
        list.appendChild(div);
    });
}

window.deleteCategory = async function(idx) {
    if (confirm("Delete entire category?")) {
        categories.splice(idx, 1);
        await saveData();
        renderBudgetLimits();
        populateCategoryDropdowns();
    }
};

window.toggleFixed = async function(catIdx, subIdx) {
    categories[catIdx].subcategories[subIdx].isFixed = !categories[catIdx].subcategories[subIdx].isFixed;
    await saveData();
    renderBudgetLimits();
    updateDashboard();
};

window.updateBudget = async function(catIdx, subIdx, val) {
    categories[catIdx].subcategories[subIdx].budget = parseFloat(val) || 0;
    await saveData();
    renderBudgetLimits();
    updateDashboard();
};

window.addSubcategory = async function(catIdx) {
    const name = prompt("Sub-category name:");
    if (name) {
        categories[catIdx].subcategories.push({ name, budget: 0, isFixed: false });
        await saveData();
        renderBudgetLimits();
        populateCategoryDropdowns();
    }
};

window.deleteSubcategory = async function(catIdx, subIdx) {
    if (confirm("Delete this sub-category?")) {
        categories[catIdx].subcategories.splice(subIdx, 1);
        await saveData();
        renderBudgetLimits();
        populateCategoryDropdowns();
    }
};

let historyChartInstance = null;
let breakdownChartInstance = null;

function updateDashboard() {
    const mTxns = transactions.filter(t => t.date.startsWith(selectedMonth));
    const income = mTxns.filter(t => t.type === 'income').reduce((a, b) => a + b.amount, 0);
    const expenses = mTxns.filter(t => t.type === 'expense').reduce((a, b) => a + b.amount, 0);
    
    const fixedPlanned = categories.filter(c => c.type === 'expense').reduce((a, b) => a + b.subcategories.filter(s => s.isFixed).reduce((x, y) => x + y.budget, 0), 0);
    const flexActual = mTxns.filter(t => t.type === 'expense').filter(t => {
        const c = categories.find(cat => cat.name === t.category);
        const s = c ? c.subcategories.find(sub => sub.name === t.subcategory) : null;
        return s ? !s.isFixed : true;
    }).reduce((a, b) => a + b.amount, 0);
    
    const safe = income - fixedPlanned - flexActual;

    document.getElementById('dashboard-total-income').textContent = `$${income.toFixed(0)}`;
    document.getElementById('dashboard-total-spend').textContent = `$${expenses.toFixed(0)}`;
    const safeEl = document.getElementById('dashboard-remaining');
    safeEl.textContent = `$${safe.toFixed(0)}`;
    safeEl.style.color = safe < 0 ? 'var(--danger)' : '#10b981';

    renderHistoryChart();
    renderBreakdownChart();
    renderProgressList(mTxns);
}

function renderHistoryChart() {
    const canvas = document.getElementById('historyChart');
    if (!canvas) return;
    const labels = [];
    const incData = [];
    const expData = [];
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const mKey = d.toISOString().slice(0, 7);
        labels.push(d.toLocaleDateString('en-US', { month: 'short' }));
        const m = transactions.filter(t => t.date.startsWith(mKey));
        incData.push(m.filter(t => t.type === 'income').reduce((a, b) => a + b.amount, 0));
        expData.push(m.filter(t => t.type === 'expense').reduce((a, b) => a + b.amount, 0));
    }
    if (historyChartInstance) historyChartInstance.destroy();
    historyChartInstance = new Chart(canvas, {
        type: 'line',
        data: {
            labels,
            datasets: [
                { label: 'Income', data: incData, borderColor: '#10b981', tension: 0.4 },
                { label: 'Expenses', data: expData, borderColor: '#ef4444', tension: 0.4 }
            ]
        },
        options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }
    });
}

function renderBreakdownChart() {
    const canvas = document.getElementById('breakdownChart');
    if (!canvas) return;
    const mTxns = transactions.filter(t => t.date.startsWith(selectedMonth));
    const dataMap = {};
    mTxns.filter(t => t.type === 'expense').forEach(t => {
        dataMap[t.category] = (dataMap[t.category] || 0) + t.amount;
    });
    const labels = Object.keys(dataMap);
    const data = Object.values(dataMap);
    if (breakdownChartInstance) breakdownChartInstance.destroy();
    breakdownChartInstance = new Chart(canvas, {
        type: 'doughnut',
        data: { labels, datasets: [{ data, backgroundColor: ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'] }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
    });
}

function renderProgressList(mTxns) {
    const list = document.getElementById('category-progress-list');
    if (!list) return;
    list.innerHTML = '';
    categories.filter(c => c.type === 'expense').forEach(cat => {
        const spent = mTxns.filter(t => t.category === cat.name).reduce((a, b) => a + b.amount, 0);
        const budget = cat.subcategories.reduce((a, b) => a + b.budget, 0);
        if (budget === 0 && spent === 0) return;
        const pct = Math.min(100, (spent / (budget || 1)) * 100);
        const div = document.createElement('div');
        div.className = 'progress-item';
        div.innerHTML = `
            <div class="progress-info flex-between">
                <span>${cat.name}</span>
                <span>$${spent.toFixed(0)} / $${budget.toFixed(0)}</span>
            </div>
            <div class="progress-bar-bg"><div class="progress-bar-fill" style="width:${pct}%; background:${pct > 100 ? 'var(--danger)' : 'var(--primary-color)'}"></div></div>
        `;
        list.appendChild(div);
    });
}

window.seedData = async function() {
    if (confirm("Reset to mock data?")) {
        const now = new Date();
        const mock = [];
        for (let i = 0; i < 12; i++) {
            const m = new Date(now.getFullYear(), now.getMonth() - i, 1).toISOString().slice(0, 7);
            mock.push({ id: `s${i}`, date: `${m}-01`, description: 'Salary', category: 'Income', subcategory: 'Salary', amount: 4000, type: 'income', author: 'System' });
            mock.push({ id: `r${i}`, date: `${m}-02`, description: 'Mortgage', category: 'Home', subcategory: 'Mortgage', amount: 1500, type: 'expense', author: 'System' });
        }
        transactions = mock;
        await saveData();
        location.reload();
    }
};
