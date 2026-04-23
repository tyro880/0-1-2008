function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    if (!toast) return;
    
    toast.textContent = message;
    toast.className = `toast ${type}`;
    
    setTimeout(() => {
        toast.classList.add('show');
    }, 10);
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

function showSuccess(message) {
    showToast(message, 'success');
}

function showError(message) {
    showToast(message, 'error');
}

function showInfo(message) {
    showToast(message, 'info');
}

async function apiRequest(url, method = 'GET', data = null) {
    const options = {
        method: method,
        headers: {
            'Content-Type': 'application/json'
        },
        credentials: 'same-origin'
    };
    
    if (data && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
        options.body = JSON.stringify(data);
    }
    
    try {
        const response = await fetch(url, options);
        const result = await response.json();
        return result;
    } catch (error) {
        console.error('API请求错误:', error);
        return { success: false, message: '网络请求失败，请稍后重试' };
    }
}

function getQueryParam(name) {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get(name);
}

function formatCurrency(amount) {
    return '¥' + parseFloat(amount).toFixed(2);
}

function formatDateTime(dateStr) {
    if (!dateStr) return '-';
    const date = new Date(dateStr);
    return date.toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function getStatusText(status) {
    const statusMap = {
        'in_progress': '进行中',
        'pending': '待审核',
        'approved': '已通过',
        'rejected': '已打回'
    };
    return statusMap[status] || status;
}

function getStatusClass(status) {
    const classMap = {
        'in_progress': 'status-in-progress',
        'pending': 'status-pending',
        'approved': 'status-approved',
        'rejected': 'status-rejected'
    };
    return classMap[status] || '';
}

function initLogoutButton() {
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            const result = await apiRequest('/api/logout', 'POST');
            if (result.success) {
                showSuccess('已退出登录');
                setTimeout(() => {
                    window.location.href = '/';
                }, 500);
            } else {
                showError(result.message || '退出登录失败');
            }
        });
    }
}

document.addEventListener('DOMContentLoaded', () => {
    initLogoutButton();
});
