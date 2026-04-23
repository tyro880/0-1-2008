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
        
        if (task.user_status === 'in_progress') {
            cardClass = 'status-user-in-progress';
            buttonText = '继续做题';
            buttonClass = 'btn-primary';
        } else if (task.user_status === 'pending') {
            cardClass = 'status-user-in-progress';
            buttonText = '待审核中';
            buttonClass = 'btn-secondary';
            buttonDisabled = true;
        } else if (task.is_available) {
            cardClass = 'status-available';
            buttonText = '立即领取';
            buttonClass = 'btn-primary';
        } else {
            cardClass = 'status-unavailable';
            buttonText = '已领完';
            buttonClass = 'btn-secondary';
            buttonDisabled = true;
        }
        
        return `
        <div class="task-card ${cardClass}">
            <div class="task-card-header">
                <span class="task-card-status"></span>
            </div>
            <div class="task-card-body">
                <h4 class="task-card-title">${escapeHtml(task.title)}</h4>
                <p class="task-card-desc">${escapeHtml(task.description || '暂无描述')}</p>
            </div>
            <div class="task-card-footer">
                <div class="task-card-footer-row">
                    <span class="price-tag">${formatCurrency(task.price)}/条</span>
                    <span class="remaining-count">
                        剩余 <strong>${task.remaining_count}</strong>/${task.total_count}
                    </span>
                </div>
                <button 
                    class="btn ${buttonClass} btn-block"
                    onclick="handleTaskAction(${task.id}, '${task.user_status || ''}', ${task.is_available})"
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
        document.getElementById('profile-pending').textContent = profile.pending;
        document.getElementById('profile-approved').textContent = profile.approved;
        document.getElementById('profile-earnings').textContent = formatCurrency(profile.total_earnings);
    }
    
    const historyResult = await apiRequest('/api/annotator/history', 'GET');
    if (historyResult.success) {
        renderHistoryList(historyResult.history);
    }
}

function renderHistoryList(history) {
    const container = document.getElementById('history-list');
    
    if (!history || history.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="8" r="7"/>
                    <polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/>
                </svg>
                <p>暂无领取记录</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = history.map(item => `
        <div class="history-item">
            <div class="history-item-header">
                <h4 class="history-item-title">${escapeHtml(item.task_title)}</h4>
                <span class="status-badge ${getStatusClass(item.status)}">
                    ${getStatusText(item.status)}
                </span>
            </div>
            <div class="history-item-meta">
                <span>单价：${formatCurrency(item.price)}</span>
                ${item.earned_amount ? `<span class="history-earned">收益：${formatCurrency(item.earned_amount)}</span>` : ''}
                <span>领取时间：${formatDateTime(item.created_at)}</span>
                ${item.submitted_at ? `<span>提交时间：${formatDateTime(item.submitted_at)}</span>` : ''}
            </div>
        </div>
    `).join('');
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
