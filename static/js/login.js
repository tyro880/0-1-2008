document.addEventListener('DOMContentLoaded', () => {
    const tabBtns = document.querySelectorAll('.tab-btn');
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const tab = btn.dataset.tab;
            
            tabBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            loginForm.classList.remove('active');
            registerForm.classList.remove('active');
            
            if (tab === 'login') {
                loginForm.classList.add('active');
            } else {
                registerForm.classList.add('active');
            }
        });
    });
    
    const loginFormElement = document.getElementById('loginForm');
    loginFormElement.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const username = document.getElementById('login-username').value.trim();
        const password = document.getElementById('login-password').value;
        
        if (!username || !password) {
            showError('请输入用户名和密码');
            return;
        }
        
        const result = await apiRequest('/api/login', 'POST', {
            username: username,
            password: password
        });
        
        if (result.success) {
            showSuccess('登录成功！');
            setTimeout(() => {
                window.location.reload();
            }, 500);
        } else {
            showError(result.message || '登录失败');
        }
    });
    
    const registerFormElement = document.getElementById('registerForm');
    registerFormElement.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const username = document.getElementById('register-username').value.trim();
        const password = document.getElementById('register-password').value;
        const confirmPassword = document.getElementById('register-confirm-password').value;
        const role = document.querySelector('input[name="role"]:checked').value;
        
        if (!username || !password) {
            showError('请输入用户名和密码');
            return;
        }
        
        if (password !== confirmPassword) {
            showError('两次输入的密码不一致');
            return;
        }
        
        if (password.length < 6) {
            showError('密码长度至少6位');
            return;
        }
        
        const result = await apiRequest('/api/register', 'POST', {
            username: username,
            password: password,
            role: role
        });
        
        if (result.success) {
            showSuccess('注册成功！请登录');
            setTimeout(() => {
                tabBtns[0].click();
                document.getElementById('login-username').value = username;
            }, 500);
        } else {
            showError(result.message || '注册失败');
        }
    });
});
