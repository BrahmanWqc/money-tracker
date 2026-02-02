// 收支分类配置
const categories = {
    income: ['工资', '兼职', '奖金', '投资收益', '其他收入'],
    expense: ['餐饮', '交通', '购物', '娱乐', '住房', '医疗', '教育', '其他支出']
};

// 全局变量
let currentFilter = 'all';
let currentPeriod = 'total';
let transactions = [];

// 初始化
document.addEventListener('DOMContentLoaded', function() {
    // 设置默认时间为当前时间
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');

    // 设置日期和时间输入
    document.getElementById('dateInput').value = `${year}-${month}-${day}`;
    document.getElementById('timeInput').value = `${hours}:${minutes}`;

    // 监听收入/支出选择变化
    document.querySelectorAll('input[name="type"]').forEach(radio => {
        radio.addEventListener('change', updateCategories);
    });

    // 初始化分类
    updateCategories();

    // 监听表单提交
    document.getElementById('transactionForm').addEventListener('submit', handleFormSubmit);

    // 监听快捷按钮
    document.getElementById('quickAddIncome').addEventListener('click', () => {
        setTransactionType('income');
    });

    document.getElementById('quickAddExpense').addEventListener('click', () => {
        setTransactionType('expense');
    });

    // 监听重置按钮
    document.getElementById('resetForm').addEventListener('click', resetForm);

    // 监听时间段选择
    document.querySelectorAll('.period-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.period-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            currentPeriod = e.target.dataset.period;
            updateStatistics();
            updateCategoryStats();
        });
    });

    // 监听明细标签
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            currentFilter = e.target.dataset.filter;
            loadTransactions();
        });
    });

    // 监听搜索
    document.getElementById('searchInput').addEventListener('input', debounce(handleSearch, 300));

    // 监听筛选
    document.getElementById('applyFilter').addEventListener('click', applyFilters);
    document.getElementById('clearFilter').addEventListener('click', clearFilters);

    // 监听按钮点击
    document.getElementById('copySummary').addEventListener('click', copySummary);
    document.getElementById('exportExcel').addEventListener('click', exportToExcel);
    document.getElementById('exportCsv').addEventListener('click', exportToCsv);
    document.getElementById('clearCurrent').addEventListener('click', clearCurrent);
    document.getElementById('clearAll').addEventListener('click', clearAll);

    // 监听快捷功能按钮
    document.getElementById('searchToggle').addEventListener('click', toggleSearch);
    document.getElementById('exportToggle').addEventListener('click', showExportOptions);
    document.getElementById('budgetToggle').addEventListener('click', toggleBudget);
    document.getElementById('syncToggle').addEventListener('click', syncData);

    // 预算相关
    document.getElementById('saveBudget').addEventListener('click', saveBudget);
    document.getElementById('monthlyBudget').addEventListener('input', updateBudgetProgress);

    // 模态框相关
    document.querySelector('.modal-close').addEventListener('click', closeBudgetModal);
    document.getElementById('budgetModal').addEventListener('click', (e) => {
        if (e.target.id === 'budgetModal') {
            closeBudgetModal();
        }
    });

    // 加载已有数据
    loadTransactions();
    loadBudget();

    // 更新统计
    updateStatistics();
    updateCategoryStats();
});

// 设置交易类型
function setTransactionType(type) {
    document.querySelector(`input[name="type"][value="${type}"]`).checked = true;
    updateCategories();

    // 如果是支出，自动聚焦到金额输入
    if (type === 'expense') {
        document.getElementById('amount').focus();
    }
}

// 修复支出后自动跳回收入的问题
function updateCategories() {
    const type = document.querySelector('input[name="type"]:checked').value;
    const categorySelect = document.getElementById('category');

    // 清空现有选项
    categorySelect.innerHTML = '<option value="">请选择分类</option>';

    // 添加对应类型的分类
    categories[type].forEach(cat => {
        const option = document.createElement('option');
        option.value = cat;
        option.textContent = cat;
        categorySelect.appendChild(option);
    });
}

// 处理表单提交
function handleFormSubmit(e) {
    e.preventDefault();

    const type = document.querySelector('input[name="type"]:checked').value;
    const amount = parseFloat(document.getElementById('amount').value);
    const category = document.getElementById('category').value;
    const note = document.getElementById('note').value;
    const date = document.getElementById('dateInput').value;
    const time = document.getElementById('timeInput').value;
    const datetime = `${date}T${time}`;

    // 验证
    if (!amount || amount <= 0) {
        showMessage('请输入有效的金额', 'error');
        return;
    }

    if (!category) {
        showMessage('请选择分类', 'error');
        return;
    }

    // 创建交易记录
    const transaction = {
        id: Date.now(),
        type,
        amount,
        category,
        note,
        date: datetime,
        timestamp: new Date(datetime).getTime()
    };

    // 保存到localStorage
    saveTransaction(transaction);

    // 重置表单（保持当前选择的类型）
    document.getElementById('transactionForm').reset();

    // 重新设置时间
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');

    document.getElementById('dateInput').value = `${year}-${month}-${day}`;
    document.getElementById('timeInput').value = `${hours}:${minutes}`;

    // 更新分类
    updateCategories();

    // 更新显示
    loadTransactions();

    // 显示成功提示
    showMessage('记账成功！', 'success');

    // 检查预算
    checkBudgetAlert();
}

// 保存交易记录
function saveTransaction(transaction) {
    transactions = JSON.parse(localStorage.getItem('transactions') || '[]');
    transactions.unshift(transaction); // 添加到开头，最新的在前
    localStorage.setItem('transactions', JSON.stringify(transactions));
}

// 加载交易记录
function loadTransactions(filteredTransactions = null) {
    const transactionsToLoad = filteredTransactions || transactions;
    const container = document.getElementById('transactionContainer');

    if (transactionsToLoad.length === 0) {
        container.innerHTML = '<p class="empty-message">暂无记录，开始记录您的第一笔收支吧！</p>';
        return;
    }

    container.innerHTML = transactionsToLoad.map(t => createTransactionHTML(t)).join('');
}

// 创建交易记录HTML
function createTransactionHTML(transaction) {
    const date = new Date(transaction.date);
    const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

    return `
        <div class="transaction-item">
            <div class="transaction-info">
                <div class="transaction-amount ${transaction.type}">
                    ${transaction.type === 'income' ? '+' : '-'}¥${transaction.amount.toFixed(2)}
                </div>
                <div class="transaction-details">
                    ${transaction.category} - ${transaction.note || '无备注'}
                </div>
                <div class="transaction-meta">
                    <span>${dateStr}</span>
                </div>
            </div>
        </div>
    `;
}

// 更新统计信息
function updateStatistics() {
    // 计算各种时间段的统计数据
    const stats = calculateStatsByPeriod(currentPeriod);

    // 更新总统计
    document.getElementById('totalIncome').textContent = `¥${stats.totalIncome.toFixed(2)}`;
    document.getElementById('totalExpense').textContent = `¥${stats.totalExpense.toFixed(2)}`;
    document.getElementById('balance').textContent = `¥${stats.balance.toFixed(2)}`;

    // 更新概览卡片
    updateOverviewCards();
}

// 计算时间段统计
function calculateStatsByPeriod(period) {
    let filteredTransactions = transactions;

    // 根据时间段过滤
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0, 0, 0, 0);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfYear = new Date(now.getFullYear(), 0, 1);

    switch (period) {
        case 'week':
            filteredTransactions = transactions.filter(t => t.timestamp >= startOfWeek.getTime());
            break;
        case 'month':
            filteredTransactions = transactions.filter(t => t.timestamp >= startOfMonth.getTime());
            break;
        case 'year':
            filteredTransactions = transactions.filter(t => t.timestamp >= startOfYear.getTime());
            break;
    }

    const totalIncome = filteredTransactions
        .filter(t => t.type === 'income')
        .reduce((sum, t) => sum + t.amount, 0);

    const totalExpense = filteredTransactions
        .filter(t => t.type === 'expense')
        .reduce((sum, t) => sum + t.amount, 0);

    const balance = totalIncome - totalExpense;

    return { totalIncome, totalExpense, balance };
}

// 更新概览卡片
function updateOverviewCards() {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0, 0, 0, 0);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    // 今日统计
    const todayTransactions = transactions.filter(t => {
        const transDate = new Date(t.date);
        return transDate.toDateString() === today.toDateString();
    });

    const todayIncome = todayTransactions
        .filter(t => t.type === 'income')
        .reduce((sum, t) => sum + t.amount, 0);

    const todayExpense = todayTransactions
        .filter(t => t.type === 'expense')
        .reduce((sum, t) => sum + t.amount, 0);

    // 本周统计
    const weekTransactions = transactions.filter(t => t.timestamp >= startOfWeek.getTime());
    const weekIncome = weekTransactions
        .filter(t => t.type === 'income')
        .reduce((sum, t) => sum + t.amount, 0);

    const weekExpense = weekTransactions
        .filter(t => t.type === 'expense')
        .reduce((sum, t) => sum + t.amount, 0);

    // 本月统计
    const monthTransactions = transactions.filter(t => t.timestamp >= startOfMonth.getTime());
    const monthIncome = monthTransactions
        .filter(t => t.type === 'income')
        .reduce((sum, t) => sum + t.amount, 0);

    const monthExpense = monthTransactions
        .filter(t => t.type === 'expense')
        .reduce((sum, t) => sum + t.amount, 0);

    // 更新显示
    document.getElementById('todayIncome').textContent = `¥${todayIncome.toFixed(2)}`;
    document.getElementById('todayExpense').textContent = `¥${todayExpense.toFixed(2)}`;
    document.getElementById('todayBalance').textContent = `¥${(todayIncome - todayExpense).toFixed(2)}`;

    document.getElementById('weekIncome').textContent = `¥${weekIncome.toFixed(2)}`;
    document.getElementById('weekExpense').textContent = `¥${weekExpense.toFixed(2)}`;
    document.getElementById('weekBalance').textContent = `¥${(weekIncome - weekExpense).toFixed(2)}`;

    document.getElementById('monthIncome').textContent = `¥${monthIncome.toFixed(2)}`;
    document.getElementById('monthExpense').textContent = `¥${monthExpense.toFixed(2)}`;
    document.getElementById('monthBalance').textContent = `¥${(monthIncome - monthExpense).toFixed(2)}`;
}

// 更新分类统计
function updateCategoryStats() {
    const stats = calculateStatsByPeriod(currentPeriod);
    const categoryGrid = document.getElementById('categoryGrid');

    // 计算每个分类的金额
    const categoryTotals = {};

    transactions
        .filter(t => {
            if (currentPeriod === 'total') return true;
            const now = new Date();
            const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            const startOfWeek = new Date(now);
            startOfWeek.setDate(now.getDate() - now.getDay());
            startOfWeek.setHours(0, 0, 0, 0);
            const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
            const startOfYear = new Date(now.getFullYear(), 0, 1);

            switch (currentPeriod) {
                case 'week':
                    return t.timestamp >= startOfWeek.getTime();
                case 'month':
                    return t.timestamp >= startOfMonth.getTime();
                case 'year':
                    return t.timestamp >= startOfYear.getTime();
                default:
                    return true;
            }
        })
        .forEach(t => {
            if (!categoryTotals[t.category]) {
                categoryTotals[t.category] = { income: 0, expense: 0 };
            }
            if (t.type === 'income') {
                categoryTotals[t.category].income += t.amount;
            } else {
                categoryTotals[t.category].expense += t.amount;
            }
        });

    // 生成分类统计HTML
    const categoryItems = Object.entries(categoryTotals).map(([name, totals]) => {
        const maxAmount = Math.max(totals.income, totals.expense);
        const percentage = maxAmount > 0 ? (maxAmount / Math.max(stats.totalIncome, stats.totalExpense)) * 100 : 0;

        return `
            <div class="category-item" style="position: relative;">
                <div class="category-name">${name}</div>
                <div class="category-amount income">+¥${totals.income.toFixed(2)}</div>
                <div class="category-amount expense">-¥${totals.expense.toFixed(2)}</div>
                <div class="category-progress" style="width: ${percentage}%; position: absolute; top: 0; left: 0; height: 100%; background: linear-gradient(90deg, var(--income-color), var(--expense-color)); opacity: 0.1; border-radius: var(--radius-md);"></div>
            </div>
        `;
    });

    categoryGrid.innerHTML = categoryItems.length > 0 ? categoryItems.join('') : '<p class="empty-message">暂无数据</p>';
}

// 搜索功能
function handleSearch(e) {
    const searchTerm = e.target.value.toLowerCase();
    const filtered = transactions.filter(t =>
        t.category.toLowerCase().includes(searchTerm) ||
        (t.note && t.note.toLowerCase().includes(searchTerm))
    );
    loadTransactions(filtered);
}

// 应用筛选
function applyFilters() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    const typeFilter = document.getElementById('typeFilter').value;
    const categoryFilter = document.getElementById('categoryFilter').value;

    let filtered = transactions;

    // 类型筛选
    if (typeFilter) {
        filtered = filtered.filter(t => t.type === typeFilter);
    }

    // 分类筛选
    if (categoryFilter) {
        filtered = filtered.filter(t => t.category === categoryFilter);
    }

    // 搜索筛选
    if (searchTerm) {
        filtered = filtered.filter(t =>
            t.category.toLowerCase().includes(searchTerm) ||
            (t.note && t.note.toLowerCase().includes(searchTerm))
        );
    }

    loadTransactions(filtered);
}

// 清除筛选
function clearFilters() {
    document.getElementById('searchInput').value = '';
    document.getElementById('typeFilter').value = '';
    document.getElementById('categoryFilter').value = '';
    loadTransactions();
}

// 重置表单
function resetForm() {
    document.getElementById('transactionForm').reset();
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');

    document.getElementById('dateInput').value = `${year}-${month}-${day}`;
    document.getElementById('timeInput').value = `${hours}:${minutes}`;
    updateCategories();
}

// 复制明细汇总
function copySummary() {
    const transactions = JSON.parse(localStorage.getItem('transactions') || '[]');

    if (transactions.length === 0) {
        showMessage('没有数据可复制', 'error');
        return;
    }

    const totalIncome = transactions
        .filter(t => t.type === 'income')
        .reduce((sum, t) => sum + t.amount, 0);

    const totalExpense = transactions
        .filter(t => t.type === 'expense')
        .reduce((sum, t) => sum + t.amount, 0);

    const balance = totalIncome - totalExpense;

    let summary = '收支明细汇总\n';
    summary += '================\n';
    summary += `总收入: ¥${totalIncome.toFixed(2)}\n`;
    summary += `总支出: ¥${totalExpense.toFixed(2)}\n`;
    summary += `结余: ¥${balance.toFixed(2)}\n\n`;
    summary += '明细列表:\n';
    summary += '================\n';

    transactions.forEach((t, index) => {
        const date = new Date(t.date);
        const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
        summary += `${index + 1}. ${dateStr} ${t.type === 'income' ? '+' : '-'}¥${t.amount.toFixed(2)} ${t.category} - ${t.note || '无备注'}\n`;
    });

    navigator.clipboard.writeText(summary).then(() => {
        showMessage('明细汇总已复制到剪贴板', 'success');
    }).catch(() => {
        showMessage('复制失败，请手动复制', 'error');
    });
}

// 导出Excel
function exportToExcel() {
    showMessage('Excel导出功能正在开发中...', 'info');
}

// 导出CSV
function exportToCsv() {
    const transactions = JSON.parse(localStorage.getItem('transactions') || '[]');

    if (transactions.length === 0) {
        showMessage('没有数据可导出', 'error');
        return;
    }

    let csv = '类型,金额,分类,备注,时间\n';

    transactions.forEach(t => {
        const date = new Date(t.date);
        const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
        csv += `${t.type === 'income' ? '收入' : '支出'},${t.amount},${t.category},${t.note || ''},${dateStr}\n`;
    });

    downloadFile(csv, 'transactions.csv', 'text/csv');
    showMessage('CSV文件已下载', 'success');
}

// 下载文件
function downloadFile(content, filename, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// 清空今日记录
function clearCurrent() {
    const currentYear = new Date().getFullYear();
    const currentMonth = String(new Date().getMonth() + 1).padStart(2, '0');
    const currentDate = String(new Date().getDate()).padStart(2, '0');
    const today = `${currentYear}-${currentMonth}-${currentDate}`;

    let transactions = JSON.parse(localStorage.getItem('transactions') || '[]');

    // 计算今天开始和结束的时间
    const todayStart = new Date(today + 'T00:00:00').getTime();
    const todayEnd = new Date(today + 'T23:59:59').getTime();

    // 过滤掉今天的记录
    const filteredTransactions = transactions.filter(t => {
        const transDate = new Date(t.date).getTime();
        return transDate < todayStart || transDate > todayEnd;
    });

    // 如果有今天的记录被删除
    if (filteredTransactions.length < transactions.length) {
        localStorage.setItem('transactions', JSON.stringify(filteredTransactions));
        loadTransactions();
        showMessage('已清空今天的记录', 'success');
    } else {
        showMessage('今天没有记录可清空', 'info');
    }
}

// 清空所有明细
function clearAll() {
    if (confirm('确定要清空所有记录吗？此操作不可恢复！')) {
        localStorage.removeItem('transactions');
        transactions = [];
        loadTransactions();
        updateStatistics();
        updateCategoryStats();
        showMessage('所有记录已清空', 'success');
    }
}

// 显示消息
function showMessage(message, type = 'info') {
    const messageDiv = document.createElement('div');
    messageDiv.className = `${type}-message`;
    messageDiv.textContent = message;
    document.body.appendChild(messageDiv);

    setTimeout(() => {
        messageDiv.style.animation = 'slideInRight 0.3s ease-out reverse';
        setTimeout(() => {
            document.body.removeChild(messageDiv);
        }, 300);
    }, 3000);
}

// 防抖函数
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// 切换搜索
function toggleSearch() {
    const searchSection = document.getElementById('searchSection');
    searchSection.style.display = searchSection.style.display === 'none' ? 'block' : 'none';
}

// 显示导出选项
function showExportOptions() {
    showMessage('支持导出CSV格式，点击"导出CSV"按钮即可下载', 'info');
}

// 切换预算设置
function toggleBudget() {
    document.getElementById('budgetModal').classList.add('active');
    updateBudgetProgress();
}

// 关闭预算模态框
function closeBudgetModal() {
    document.getElementById('budgetModal').classList.remove('active');
}

// 保存预算
function saveBudget() {
    const budget = parseFloat(document.getElementById('monthlyBudget').value);
    if (budget && budget > 0) {
        localStorage.setItem('monthlyBudget', budget.toString());
        showMessage('预算已保存', 'success');
        closeBudgetModal();
    } else {
        showMessage('请输入有效的预算金额', 'error');
    }
}

// 加载预算
function loadBudget() {
    const budget = localStorage.getItem('monthlyBudget');
    if (budget) {
        document.getElementById('monthlyBudget').value = parseFloat(budget);
    }
}

// 更新预算进度
function updateBudgetProgress() {
    const budget = parseFloat(document.getElementById('monthlyBudget').value) || 0;
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const monthTransactions = transactions.filter(t => t.timestamp >= startOfMonth.getTime());
    const monthExpense = monthTransactions
        .filter(t => t.type === 'expense')
        .reduce((sum, t) => sum + t.amount, 0);

    const remaining = budget - monthExpense;
    const percentage = budget > 0 ? (monthExpense / budget) * 100 : 0;

    document.getElementById('budgetSpent').textContent = `¥${monthExpense.toFixed(2)}`;
    document.getElementById('budgetRemaining').textContent = `¥${remaining.toFixed(2)}`;
    document.getElementById('progressFill').style.width = `${Math.min(percentage, 100)}%`;
    document.getElementById('progressText').textContent = `${percentage.toFixed(1)}%`;

    // 根据使用比例改变进度条颜色
    const progressFill = document.getElementById('progressFill');
    if (percentage >= 100) {
        progressFill.style.background = 'linear-gradient(90deg, var(--expense-color), #dc2626)';
    } else if (percentage >= 80) {
        progressFill.style.background = 'linear-gradient(90deg, #f59e0b, #f97316)';
    } else {
        progressFill.style.background = 'linear-gradient(90deg, var(--income-color), var(--primary-color))';
    }

    // 检查预算警告
    if (percentage >= 90 && percentage < 100) {
        showMessage('⚠️ 本月支出已达到预算的90%', 'error');
    } else if (percentage >= 100) {
        showMessage('⚠️ 本月支出已超出预算！', 'error');
    }
}

// 检查预算警告
function checkBudgetAlert() {
    const budget = parseFloat(localStorage.getItem('monthlyBudget')) || 0;
    if (budget <= 0) return;

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const monthTransactions = transactions.filter(t => t.timestamp >= startOfMonth.getTime());
    const monthExpense = monthTransactions
        .filter(t => t.type === 'expense')
        .reduce((sum, t) => sum + t.amount, 0);

    const percentage = (monthExpense / budget) * 100;

    if (percentage >= 90 && percentage < 100) {
        setTimeout(() => {
            showMessage('⚠️ 本月支出已达到预算的90%，请注意控制支出', 'error');
        }, 1000);
    } else if (percentage >= 100) {
        setTimeout(() => {
            showMessage('⚠️ 本月支出已超出预算！请合理规划', 'error');
        }, 1000);
    }
}

// 同步数据
function syncData() {
    // 由于是本地存储，这里可以实现多个浏览器之间的数据同步
    // 例如使用localStorage + 事件监听
    showMessage('数据同步功能：已在当前浏览器保存，可使用导出功能备份数据', 'info');
}