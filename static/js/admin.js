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
            
            if (page === 'dashboard') {
                loadDashboard();
            } else if (page === 'review') {
                loadPendingSubmissions();
            }
        });
    });
    
    loadDashboard();
    
    const createTaskForm = document.getElementById('createTaskForm');
    createTaskForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const title = document.getElementById('task-title').value.trim();
        const description = document.getElementById('task-description').value.trim();
        const price = parseFloat(document.getElementById('task-price').value);
        const totalCount = parseInt(document.getElementById('task-count').value);
        
        if (!title) {
            showError('请输入题目标题');
            return;
        }
        
        if (isNaN(price) || price <= 0) {
            showError('请输入有效的单条价格');
            return;
        }
        
        if (isNaN(totalCount) || totalCount <= 0) {
            showError('请输入有效的总条数');
            return;
        }
        
        const result = await apiRequest('/api/admin/tasks', 'POST', {
            title: title,
            description: description,
            price: price,
            total_count: totalCount
        });
        
        if (result.success) {
            showSuccess('题目发布成功！');
            createTaskForm.reset();
            loadDashboard();
        } else {
            showError(result.message || '发布失败');
        }
    });
});

async function loadDashboard() {
    const statsResult = await apiRequest('/api/admin/stats', 'GET');
    if (statsResult.success) {
        const stats = statsResult.stats;
        document.getElementById('stat-total-tasks').textContent = stats.total_tasks;
        document.getElementById('stat-completed').textContent = stats.completed;
        document.getElementById('stat-pending').textContent = stats.pending_review;
        document.getElementById('stat-earnings').textContent = formatCurrency(stats.total_earnings);
    }
    
    const tasksResult = await apiRequest('/api/admin/tasks', 'GET');
    if (tasksResult.success) {
        renderTaskList(tasksResult.tasks);
    }
}

function renderTaskList(tasks) {
    const container = document.getElementById('task-list');
    
    if (!tasks || tasks.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                    <line x1="3" y1="9" x2="21" y2="9"/>
                    <line x1="9" y1="21" x2="9" y2="9"/>
                </svg>
                <p>暂无题目数据</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = tasks.map(task => {
        const remaining = task.remaining_count;
        const isAvailable = remaining > 0;
        
        return `
        <div class="task-item">
            <div class="task-item-header">
                <h4 class="task-item-title">${escapeHtml(task.title)}</h4>
                <span class="status-badge ${isAvailable ? 'status-available' : 'status-unavailable'}">
                    ${isAvailable ? '进行中' : '已领完'}
                </span>
            </div>
            <div class="task-item-meta">
                <span>单价：${formatCurrency(task.price)}</span>
                <span>总条数：${task.total_count}</span>
                <span>已领取：${task.claimed_count}</span>
                <span>剩余：${remaining}</span>
            </div>
        </div>
        `;
    }).join('');
}

async function loadPendingSubmissions() {
    const result = await apiRequest('/api/admin/pending_submissions', 'GET');
    if (result.success) {
        renderSubmissionList(result.submissions);
    }
}

function renderSubmissionList(submissions) {
    const container = document.getElementById('review-list');
    
    if (!submissions || submissions.length === 0) {
        container.innerHTML = `
            <div class="card">
                <div class="card-body">
                    <div class="empty-state">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                            <polyline points="14 2 14 8 20 8"/>
                            <line x1="16" y1="13" x2="8" y2="13"/>
                            <line x1="16" y1="17" x2="8" y2="17"/>
                            <polyline points="10 9 9 9 8 9"/>
                        </svg>
                        <p>暂无待审核的提交</p>
                    </div>
                </div>
            </div>
        `;
        return;
    }
    
    container.innerHTML = submissions.map(sub => `
        <div class="review-card" data-record-id="${sub.id}">
            <div class="review-card-header">
                <div class="review-card-title">
                    ${escapeHtml(sub.task_title)}
                </div>
                <div class="review-card-meta">
                    <span>标注员：${escapeHtml(sub.username)}</span>
                    <span>价格：${formatCurrency(sub.price)}</span>
                    <span>提交时间：${formatDateTime(sub.submitted_at)}</span>
                </div>
            </div>
            <div class="review-card-body">
                ${sub.task_description ? `
                <div class="review-card-section">
                    <div class="review-card-section-label">题目要求 / 标注规则</div>
                    <div class="review-card-section-content">${escapeHtml(sub.task_description)}</div>
                </div>
                ` : ''}
                <div class="review-card-section">
                    <div class="review-card-section-label">标注员提交内容</div>
                    <div class="review-card-section-content">${escapeHtml(sub.annotation_content)}</div>
                </div>
            </div>
            <div class="review-card-footer">
                <button class="btn btn-danger" onclick="rejectSubmission(${sub.id})">打回</button>
                <button class="btn btn-success" onclick="approveSubmission(${sub.id})">通过</button>
            </div>
        </div>
    `).join('');
}

async function approveSubmission(recordId) {
    const result = await apiRequest(`/api/admin/review/${recordId}`, 'POST', {
        action: 'approve'
    });
    
    if (result.success) {
        showSuccess('审核通过！');
        loadPendingSubmissions();
        loadDashboard();
    } else {
        showError(result.message || '操作失败');
    }
}

async function rejectSubmission(recordId) {
    const result = await apiRequest(`/api/admin/review/${recordId}`, 'POST', {
        action: 'reject'
    });
    
    if (result.success) {
        showSuccess('已打回！');
        loadPendingSubmissions();
        loadDashboard();
    } else {
        showError(result.message || '操作失败');
    }
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
