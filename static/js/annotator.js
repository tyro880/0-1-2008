document.addEventListener('DOMContentLoaded', () => {
    const navLinks = document.querySelectorAll('.nav-link[data-page]');
    const pages = document.querySelectorAll('.page-content');
    
    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const page = link.dataset.page;
            
            navLinks.forEach(l => l.classList.remove('active'));
            link.classList.add('active');
            
            pages.forEach(p => p.classList.remove('active'));
            document.getElementById(`page-${page}`).classList.add('active');
            
            if (page === 'hall') {
                loadTaskHall();
            } else if (page === 'profile') {
                loadProfile();
            }
        });
    });
    
    loadTaskHall();
});

async function loadTaskHall() {
    const result = await apiRequest('/api/annotator/tasks', 'GET');
    if (result.success) {
        renderTaskGrid(result.tasks);
    }
}

function renderTaskGrid(tasks) {
    const container = document.getElementById('task-grid');
    
    if (!tasks || tasks.length === 0) {
        container.innerHTML = `
            <div class="card" style="grid-column: 1/-1;">
                <div class="card-body">
                    <div class="empty-state">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="12" cy="12" r="10"/>
                            <line x1="12" y1="8" x2="12" y2="12"/>
                            <line x1="12" y1="16" x2="12.01" y2="16"/>
                        </svg>
                        <p>暂无可用题目</p>
                    </div>
                </div>
            </div>
        `;
        return;
    }
    
    container.innerHTML = tasks.map(task => {
        let cardClass = '';
        let buttonText = '';
        let buttonClass = '';
        let buttonDisabled = false;
        let statusText = '';
        
        const remaining = task.remaining_count;
        const isAvailable = remaining > 0;
        
        if (task.user_status === 'in_progress') {
            cardClass = 'status-user-in-progress';
            buttonText = '继续做题';
            buttonClass = 'btn-primary';
            statusText = '进行中';
        } else if (task.user_status === 'pending') {
            cardClass = 'status-user-in-progress';
            buttonText = '待审核中';
            buttonClass = 'btn-secondary';
            buttonDisabled = true;
            statusText = '待审核';
        } else if (isAvailable) {
            cardClass = 'status-available';
            buttonText = '立即领取';
            buttonClass = 'btn-primary';
            statusText = '可领取';
        } else {
            cardClass = 'status-unavailable';
            buttonText = '已领完';
            buttonClass = 'btn-secondary';
            buttonDisabled = true;
            statusText = '已领完';
        }
        
        return `
        <div class="task-card ${cardClass}">
            <div class="task-card-header">
                <span class="task-card-status"></span>
                <span class="status-badge ${getStatusClass(task.user_status || (isAvailable ? 'available' : 'unavailable'))}">
                    ${statusText}
                </span>
            </div>
            <div class="task-card-body">
                <h4 class="task-card-title">${escapeHtml(task.title)}</h4>
                <p class="task-card-desc">${escapeHtml(task.description || '暂无描述')}</p>
            </div>
            <div class="task-card-footer">
                <div class="task-card-footer-row">
                    <span class="price-tag">${formatCurrency(task.price)}/条</span>
                    <span class="remaining-count">
                        剩余 <strong>${remaining}</strong>/${task.total_count}
                    </span>
                </div>
                <button 
                    class="btn ${buttonClass} btn-block"
                    onclick="handleTaskAction(${task.id}, '${task.user_status || ''}', ${isAvailable})"
                    ${buttonDisabled ? 'disabled' : ''}
                >${buttonText}</button>
            </div>
        </div>
        `;
    }).join('');
}

async function handleTaskAction(taskId, userStatus, isAvailable) {
    if (userStatus === 'in_progress') {
        window.location.href = `/workspace?task_id=${taskId}`;
        return;
    }
    
    if (!isAvailable) {
        showError('该题目已被领取完');
        return;
    }
    
    const result = await apiRequest(`/api/annotator/claim/${taskId}`, 'POST');
    
    if (result.success) {
        showSuccess('领取成功！');
        setTimeout(() => {
            window.location.href = `/workspace?task_id=${taskId}`;
        }, 500);
    } else {
        showError(result.message || '领取失败');
    }
}

async function loadProfile() {
    const profileResult = await apiRequest('/api/annotator/profile', 'GET');
    if (profileResult.success) {
        const profile = profileResult.profile;
        document.getElementById('profile-total-claimed').textContent = profile.total_claimed;
        document.getElementById('profile-in-progress').textContent = profile.in_progress;
        document.getElementById('profile-pending').textContent = profile.pending;
        document.getElementById('profile-approved').textContent = profile.approved;
        document.getElementById('profile-rejected').textContent = profile.rejected;
        document.getElementById('profile-earnings').textContent = formatCurrency(profile.total_earnings);
    }
    
    const historyResult = await apiRequest('/api/annotator/history', 'GET');
    if (historyResult.success) {
        renderHistoryTable(historyResult.history);
    }
}

function renderHistoryTable(history) {
    const container = document.getElementById('history-list');
    
    if (!history || history.length === 0) {
        container.innerHTML = `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>题目名称</th>
                        <th>单价</th>
                        <th>状态</th>
                        <th>收益</th>
                        <th>领取时间</th>
                        <th>提交时间</th>
                    </tr>
                </thead>
                <tbody>
                    <tr class="empty-row">
                        <td colspan="6">暂无领取记录</td>
                    </tr>
                </tbody>
            </table>
        `;
        return;
    }
    
    container.innerHTML = `
        <table class="data-table">
            <thead>
                <tr>
                    <th>题目名称</th>
                    <th>单价</th>
                    <th>状态</th>
                    <th>收益</th>
                    <th>领取时间</th>
                    <th>提交时间</th>
                </tr>
            </thead>
            <tbody>
                ${history.map(item => `
                <tr>
                    <td>${escapeHtml(item.task_title)}</td>
                    <td>${formatCurrency(item.price)}</td>
                    <td>
                        <span class="status-badge ${getStatusClass(item.status)}">
                            ${getStatusText(item.status)}
                        </span>
                    </td>
                    <td>${item.earned_amount ? formatCurrency(item.earned_amount) : '-'}</td>
                    <td>${formatDateTime(item.created_at)}</td>
                    <td>${formatDateTime(item.submitted_at) || '-'}</td>
                </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

function getStatusClass(status) {
    const classMap = {
        'in_progress': 'status-in-progress',
        'pending': 'status-pending',
        'approved': 'status-approved',
        'rejected': 'status-rejected',
        'available': 'status-available',
        'unavailable': 'status-unavailable'
    };
    return classMap[status] || '';
}

function getStatusText(status) {
    const textMap = {
        'in_progress': '进行中',
        'pending': '待审核',
        'approved': '已通过',
        'rejected': '已打回'
    };
    return textMap[status] || status;
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
