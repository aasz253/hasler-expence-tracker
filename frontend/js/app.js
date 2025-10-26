// DOM Elements
const transactionForm = document.getElementById('transaction-form');
const transactionsList = document.getElementById('transactions-list');
const totalSpentElement = document.getElementById('total-spent');
const remainingBudgetElement = document.getElementById('remaining-budget');
const editTransactionForm = document.getElementById('edit-transaction-form');
const editModal = new bootstrap.Modal(document.getElementById('editTransactionModal'));
const saveChangesBtn = document.getElementById('save-changes');
const deleteTransactionBtn = document.getElementById('delete-transaction');

// State
let transactions = JSON.parse(localStorage.getItem('transactions')) || [];
let categories = ['transport', 'food', 'airtime', 'bills', 'savings', 'shopping', 'other'];
let currentEditId = null;

// Initialize the app
function init() {
    // Set default date to today
    document.getElementById('date').valueAsDate = new Date();
    
    // Load transactions
    renderTransactions();
    updateSummary();
    
    // Set up event listeners
    transactionForm.addEventListener('submit', handleAddTransaction);
    saveChangesBtn.addEventListener('click', handleUpdateTransaction);
    deleteTransactionBtn.addEventListener('click', handleDeleteTransaction);
}

// Handle form submission for new transactions
function handleAddTransaction(e) {
    e.preventDefault();
    
    const amount = parseFloat(document.getElementById('amount').value);
    const category = document.getElementById('category').value;
    const date = document.getElementById('date').value;
    const type = document.querySelector('input[name="type"]:checked').value;
    
    if (!amount || !category || !date) return;
    
    const transaction = {
        id: Date.now().toString(),
        amount,
        category,
        date,
        type,
        createdAt: new Date().toISOString()
    };
    
    transactions.unshift(transaction);
    saveTransactions();
    renderTransactions();
    updateSummary();
    
    // Reset form
    transactionForm.reset();
    document.getElementById('date').valueAsDate = new Date();
}

// Handle updating a transaction
function handleUpdateTransaction() {
    const amount = parseFloat(document.getElementById('edit-amount').value);
    const category = document.getElementById('edit-category').value;
    const date = document.getElementById('edit-date').value;
    const type = document.querySelector('input[name="edit-type"]:checked').value;
    
    if (!amount || !category || !date || !currentEditId) return;
    
    const transactionIndex = transactions.findIndex(t => t.id === currentEditId);
    
    if (transactionIndex > -1) {
        transactions[transactionIndex] = {
            ...transactions[transactionIndex],
            amount,
            category,
            date,
            type
        };
        
        saveTransactions();
        renderTransactions();
        updateSummary();
        editModal.hide();
    }
}

// Handle deleting a transaction
function handleDeleteTransaction() {
    if (!currentEditId) return;
    
    transactions = transactions.filter(t => t.id !== currentEditId);
    saveTransactions();
    renderTransactions();
    updateSummary();
    editModal.hide();
}

// Open edit modal with transaction data
function openEditModal(id) {
    const transaction = transactions.find(t => t.id === id);
    if (!transaction) return;
    
    currentEditId = id;
    
    // Fill the form with transaction data
    document.getElementById('edit-id').value = id;
    document.getElementById('edit-amount').value = transaction.amount;
    document.getElementById('edit-category').value = transaction.category;
    document.getElementById('edit-date').value = transaction.date;
    document.getElementById(`edit-${transaction.type}`).checked = true;
    
    editModal.show();
}

// Save transactions to localStorage
function saveTransactions() {
    localStorage.setItem('transactions', JSON.stringify(transactions));
}

// Render transactions list
function renderTransactions() {
    if (transactions.length === 0) {
        transactionsList.innerHTML = `
            <tr class="empty-state-row">
                <td colspan="6" class="text-center py-4">
                    <div class="empty-state">
                        <i>📊</i>
                        <p>No transactions yet. Add one to get started!</p>
                    </div>
                </td>
            </tr>
        `;
        return;
    }
    
    // Sort transactions by date (newest first)
    const sortedTransactions = [...transactions].sort((a, b) => new Date(b.date) - new Date(a.date));
    
    transactionsList.innerHTML = sortedTransactions.map(transaction => `
        <tr class="transaction-row" data-id="${transaction.id}">
            <td>${formatDate(transaction.date)}</td>
            <td>${formatCategory(transaction.category)}</td>
            <td>${transaction.amount.toLocaleString('en-KE', { style: 'currency', currency: 'KES' })}</td>
            <td><span class="badge bg-${transaction.type === 'income' ? 'success' : 'danger'}">
                ${transaction.type === 'income' ? 'Income' : 'Expense'}
            </span></td>
            <td>${new Date(transaction.date).toLocaleDateString('en-KE')}</td>
            <td>
                <button class="btn btn-sm btn-outline-primary" onclick="openEditModal('${transaction.id}')">
                    Edit
                </button>
            </td>
        </tr>
    `).join('');
}

// Update the summary section
function updateSummary() {
    const totalExpenses = transactions
        .filter(t => t.type === 'expense')
        .reduce((sum, t) => sum + t.amount, 0);
        
    const totalIncome = transactions
        .filter(t => t.type === 'income')
        .reduce((sum, t) => sum + t.amount, 0);
    
    const remaining = totalIncome - totalExpenses;
    
    totalSpentElement.textContent = totalExpenses.toLocaleString('en-KE', { style: 'currency', currency: 'KES' });
    remainingBudgetElement.textContent = remaining.toLocaleString('en-KE', { style: 'currency', currency: 'KES' });
    
    // Update chart
    updateChart();
}

// Update the spending chart
function updateChart() {
    const ctx = document.getElementById('spending-chart').getContext('2d');
    
    // Group expenses by category
    const expensesByCategory = {};
    categories.forEach(cat => {
        expensesByCategory[cat] = 0;
    });
    
    transactions
        .filter(t => t.type === 'expense')
        .forEach(t => {
            expensesByCategory[t.category] = (expensesByCategory[t.category] || 0) + t.amount;
        });
    
    // If chart already exists, destroy it
    if (window.spendingChart) {
        window.spendingChart.destroy();
    }
    
    // Create new chart
    window.spendingChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: Object.keys(expensesByCategory).map(formatCategory),
            datasets: [{
                data: Object.values(expensesByCategory),
                backgroundColor: [
                    '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', 
                    '#9966FF', '#FF9F40', '#8AC24A'
                ],
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: {
                    position: 'bottom',
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            let label = context.label || '';
                            if (label) {
                                label += ': ';
                            }
                            label += context.raw.toLocaleString('en-KE', { style: 'currency', currency: 'KES' });
                            return label;
                        }
                    }
                }
            }
        }
    });
}

// Helper function to format category names
function formatCategory(category) {
    return category.charAt(0).toUpperCase() + category.slice(1);
}

// Helper function to format date
function formatDate(dateString) {
    const options = { year: 'numeric', month: 'short', day: 'numeric' };
    return new Date(dateString).toLocaleDateString('en-KE', options);
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', init);
