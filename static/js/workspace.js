let currentTaskId = null;
let currentRecordId = null;

document.addEventListener('DOMContentLoaded', () => {
    currentTaskId = getQueryParam('task_id');
    
    if (!currentTaskId) {
        showError('无效的任务ID');
        setTimeout(() => {
            window.location.href = '/';
        }, 1000);
        return;
    }
    
    loadTaskData();
    initButtons();
});

async function loadTaskData() {
    const result = await apiRequest(`/api/annotator/my_task/${currentTaskId}`, 'GET');
    
    if (!result.success) {
        showError(result.message || '加载任务失败');
        setTimeout(() => {
            window.location.href = '/';
        }, 1000);
        return;
    }
    
    const record = result.record;
    currentRecordId = record.id;
    
    document.getElementById('task-id').value = currentTaskId;
    document.getElementById('record-id').value = currentRecordId;
    
    document.getElementById('task-title').textContent = record.task_title;
    document.getElementById('task-price').textContent = record.price.toFixed(2);
    document.getElementById('task-description').textContent = record.task_description || '暂无描述';
    
    const statusBadge = document.getElementById('task-status-badge');
    statusBadge.textContent = getStatusText(record.status);
    statusBadge.className = `status-badge ${getStatusClass(record.status)}`;
    
    if (record.annotation_content) {
        document.getElementById('annotation-content').value = record.annotation_content;
    }
    
    const submitBtn = document.getElementById('submit-btn');
    const saveDraftBtn = document.getElementById('save-draft-btn');
    
    if (record.status !== 'in_progress') {
        submitBtn.disabled = true;
        saveDraftBtn.disabled = true;
        document.getElementById('annotation-content').disabled = true;
        
        if (record.status === 'pending') {
            showInfo('您的提交正在审核中，请耐心等待');
        } else if (record.status === 'approved') {
            showSuccess('恭喜！您的提交已通过审核');
        } else if (record.status === 'rejected') {
            showError('您的提交已被打回，请联系管理员');
        }
    }
}

function initButtons() {
    const saveDraftBtn = document.getElementById('save-draft-btn');
    saveDraftBtn.addEventListener('click', saveDraft);
    
    const submitBtn = document.getElementById('submit-btn');
    submitBtn.addEventListener('click', submitTask);
    
    const annotationContent = document.getElementById('annotation-content');
    let autoSaveTimer = null;
    
    annotationContent.addEventListener('input', () => {
        if (autoSaveTimer) {
            clearTimeout(autoSaveTimer);
        }
        autoSaveTimer = setTimeout(() => {
            autoSaveDraft();
        }, 3000);
    });
}

async function saveDraft() {
    if (!currentRecordId) return;
    
    const content = document.getElementById('annotation-content').value;
    const saveDraftBtn = document.getElementById('save-draft-btn');
    
    saveDraftBtn.disabled = true;
    saveDraftBtn.textContent = '保存中...';
    
    const result = await apiRequest(`/api/annotator/save_draft/${currentRecordId}`, 'POST', {
        content: content
    });
    
    saveDraftBtn.disabled = false;
    saveDraftBtn.textContent = '保存草稿';
    
    if (result.success) {
        showSuccess('草稿已保存');
    } else {
        showError(result.message || '保存失败');
    }
}

async function autoSaveDraft() {
    if (!currentRecordId) return;
    
    const content = document.getElementById('annotation-content').value;
    if (!content.trim()) return;
    
    const result = await apiRequest(`/api/annotator/save_draft/${currentRecordId}`, 'POST', {
        content: content
    });
    
    if (result.success) {
        showInfo('草稿已自动保存');
    }
}

async function submitTask() {
    if (!currentRecordId) return;
    
    const content = document.getElementById('annotation-content').value.trim();
    
    if (!content) {
        showError('请输入标注内容');
        return;
    }
    
    const submitBtn = document.getElementById('submit-btn');
    const saveDraftBtn = document.getElementById('save-draft-btn');
    
    submitBtn.disabled = true;
    saveDraftBtn.disabled = true;
    submitBtn.textContent = '提交中...';
    
    const result = await apiRequest(`/api/annotator/submit/${currentRecordId}`, 'POST', {
        content: content
    });
    
    submitBtn.disabled = false;
    saveDraftBtn.disabled = false;
    submitBtn.textContent = '提交审核';
    
    if (result.success) {
        showSuccess('提交成功！等待管理员审核');
        setTimeout(() => {
            window.location.href = '/';
        }, 1500);
    } else {
        showError(result.message || '提交失败');
    }
}
