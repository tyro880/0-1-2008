import sqlite3
import hashlib
from datetime import datetime
from flask import Flask, render_template, request, jsonify, session, g

app = Flask(__name__)
app.secret_key = 'ai-training-platform-secret-key-2024'
DATABASE = 'training_platform.db'

def get_db():
    db = getattr(g, '_database', None)
    if db is None:
        db = g._database = sqlite3.connect(DATABASE)
        db.row_factory = sqlite3.Row
    return db

@app.teardown_appcontext
def close_connection(exception):
    db = getattr(g, '_database', None)
    if db is not None:
        db.close()

def init_db():
    with app.app_context():
        db = get_db()
        cursor = db.cursor()
        
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                password TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'annotator',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                description TEXT,
                price REAL NOT NULL DEFAULT 0,
                total_count INTEGER NOT NULL DEFAULT 0,
                claimed_count INTEGER NOT NULL DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'active'
            )
        ''')
        
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS task_records (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                task_id INTEGER NOT NULL,
                annotation_content TEXT,
                status TEXT NOT NULL DEFAULT 'in_progress',
                submitted_at TIMESTAMP,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users (id),
                FOREIGN KEY (task_id) REFERENCES tasks (id)
            )
        ''')
        
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS earnings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                task_record_id INTEGER NOT NULL,
                amount REAL NOT NULL DEFAULT 0,
                settled_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users (id),
                FOREIGN KEY (task_record_id) REFERENCES task_records (id)
            )
        ''')
        
        cursor.execute("SELECT COUNT(*) as count FROM users")
        if cursor.fetchone()['count'] == 0:
            admin_pwd = hashlib.md5('123456'.encode()).hexdigest()
            user1_pwd = hashlib.md5('123456'.encode()).hexdigest()
            
            cursor.execute(
                "INSERT INTO users (username, password, role) VALUES (?, ?, ?)",
                ('admin', admin_pwd, 'admin')
            )
            cursor.execute(
                "INSERT INTO users (username, password, role) VALUES (?, ?, ?)",
                ('user1', user1_pwd, 'annotator')
            )
            
            sample_tasks = [
                ('图像分类标注 - 猫狗识别', '请对上传的图片进行分类标注，判断图片中的动物是猫还是狗。\n\n标注规则：\n1. 图片中主要显示猫的标注为"cat"\n2. 图片中主要显示狗的标注为"dog"\n3. 图片中没有动物或无法识别的标注为"unknown"', 0.5, 100, 0, 'active'),
                ('文本情感分析', '对给定的文本进行情感分析，判断文本表达的情感倾向。\n\n标注规则：\n1. 正面情感：文本表达积极、愉快、满意等情绪\n2. 负面情感：文本表达消极、悲伤、不满等情绪\n3. 中性情感：文本没有明显的情感倾向', 0.3, 200, 0, 'active'),
                ('语音转录 - 中文普通话', '将音频文件中的语音内容转录为文字。\n\n标注规则：\n1. 准确转录听到的中文内容\n2. 标点符号使用标准中文标点\n3. 对于听不清的部分，用"[模糊]"标记', 1.0, 50, 0, 'active')
            ]
            
            cursor.executemany(
                "INSERT INTO tasks (title, description, price, total_count, claimed_count, status) VALUES (?, ?, ?, ?, ?, ?)",
                sample_tasks
            )
            
            db.commit()
            print("数据库初始化完成，已插入测试数据")

@app.route('/')
def index():
    if 'user_id' in session:
        if session.get('role') == 'admin':
            return render_template('admin_dashboard.html')
        else:
            return render_template('annotator_hall.html')
    return render_template('login.html')

@app.route('/workspace')
def workspace():
    if 'user_id' not in session or session.get('role') != 'annotator':
        return render_template('login.html')
    return render_template('annotator_workspace.html')

@app.route('/api/register', methods=['POST'])
def register():
    data = request.get_json()
    username = data.get('username')
    password = data.get('password')
    role = data.get('role', 'annotator')
    
    if not username or not password:
        return jsonify({'success': False, 'message': '用户名和密码不能为空'})
    
    try:
        db = get_db()
        cursor = db.cursor()
        
        cursor.execute("SELECT id FROM users WHERE username = ?", (username,))
        if cursor.fetchone():
            return jsonify({'success': False, 'message': '用户名已存在'})
        
        hashed_pwd = hashlib.md5(password.encode()).hexdigest()
        cursor.execute(
            "INSERT INTO users (username, password, role) VALUES (?, ?, ?)",
            (username, hashed_pwd, role)
        )
        db.commit()
        
        return jsonify({'success': True, 'message': '注册成功'})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)})

@app.route('/api/login', methods=['POST'])
def login():
    data = request.get_json()
    username = data.get('username')
    password = data.get('password')
    
    if not username or not password:
        return jsonify({'success': False, 'message': '用户名和密码不能为空'})
    
    try:
        db = get_db()
        cursor = db.cursor()
        
        hashed_pwd = hashlib.md5(password.encode()).hexdigest()
        cursor.execute(
            "SELECT id, username, role FROM users WHERE username = ? AND password = ?",
            (username, hashed_pwd)
        )
        user = cursor.fetchone()
        
        if user:
            session['user_id'] = user['id']
            session['username'] = user['username']
            session['role'] = user['role']
            return jsonify({
                'success': True,
                'message': '登录成功',
                'role': user['role']
            })
        else:
            return jsonify({'success': False, 'message': '用户名或密码错误'})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)})

@app.route('/api/logout', methods=['POST'])
def logout():
    session.clear()
    return jsonify({'success': True, 'message': '已退出登录'})

@app.route('/api/current_user', methods=['GET'])
def current_user():
    if 'user_id' in session:
        return jsonify({
            'success': True,
            'user': {
                'id': session['user_id'],
                'username': session['username'],
                'role': session['role']
            }
        })
    return jsonify({'success': False, 'message': '未登录'})

@app.route('/api/admin/stats', methods=['GET'])
def admin_stats():
    if session.get('role') != 'admin':
        return jsonify({'success': False, 'message': '无权限'})
    
    try:
        db = get_db()
        cursor = db.cursor()
        
        cursor.execute("SELECT COUNT(*) as count FROM tasks")
        total_tasks = cursor.fetchone()['count']
        
        cursor.execute("SELECT COUNT(*) as count FROM task_records WHERE status = 'approved'")
        completed = cursor.fetchone()['count']
        
        cursor.execute("SELECT COUNT(*) as count FROM task_records WHERE status = 'pending'")
        pending_review = cursor.fetchone()['count']
        
        cursor.execute("SELECT COALESCE(SUM(amount), 0) as total FROM earnings")
        total_earnings = cursor.fetchone()['total']
        
        return jsonify({
            'success': True,
            'stats': {
                'total_tasks': total_tasks,
                'completed': completed,
                'pending_review': pending_review,
                'total_earnings': round(total_earnings, 2)
            }
        })
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)})

@app.route('/api/admin/tasks', methods=['GET'])
def admin_get_tasks():
    if session.get('role') != 'admin':
        return jsonify({'success': False, 'message': '无权限'})
    
    try:
        db = get_db()
        cursor = db.cursor()
        
        cursor.execute('''
            SELECT id, title, description, price, total_count, claimed_count, status
            FROM tasks
            ORDER BY id DESC
        ''')
        tasks = cursor.fetchall()
        
        task_list = []
        for task in tasks:
            remaining = task['total_count'] - task['claimed_count']
            task_list.append({
                'id': task['id'],
                'title': task['title'],
                'description': task['description'],
                'price': task['price'],
                'total_count': task['total_count'],
                'claimed_count': task['claimed_count'],
                'remaining_count': remaining,
                'status': 'active' if remaining > 0 else 'completed'
            })
        
        return jsonify({'success': True, 'tasks': task_list})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)})

@app.route('/api/admin/tasks', methods=['POST'])
def admin_create_task():
    if session.get('role') != 'admin':
        return jsonify({'success': False, 'message': '无权限'})
    
    data = request.get_json()
    title = data.get('title')
    description = data.get('description', '')
    price = data.get('price', 0)
    total_count = data.get('total_count', 0)
    
    if not title:
        return jsonify({'success': False, 'message': '题目标题不能为空'})
    
    try:
        db = get_db()
        cursor = db.cursor()
        
        cursor.execute(
            "INSERT INTO tasks (title, description, price, total_count, claimed_count, status) VALUES (?, ?, ?, ?, 0, 'active')",
            (title, description, float(price), int(total_count))
        )
        db.commit()
        
        return jsonify({'success': True, 'message': '题目创建成功'})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)})

@app.route('/api/admin/pending_submissions', methods=['GET'])
def admin_pending_submissions():
    if session.get('role') != 'admin':
        return jsonify({'success': False, 'message': '无权限'})
    
    try:
        db = get_db()
        cursor = db.cursor()
        
        cursor.execute('''
            SELECT tr.id, tr.user_id, tr.task_id, tr.annotation_content, tr.status, tr.submitted_at,
                   u.username, t.title as task_title, t.description as task_description, t.price
            FROM task_records tr
            JOIN users u ON tr.user_id = u.id
            JOIN tasks t ON tr.task_id = t.id
            WHERE tr.status = 'pending'
            ORDER BY tr.submitted_at DESC
        ''')
        submissions = cursor.fetchall()
        
        submission_list = []
        for sub in submissions:
            submission_list.append({
                'id': sub['id'],
                'user_id': sub['user_id'],
                'username': sub['username'],
                'task_id': sub['task_id'],
                'task_title': sub['task_title'],
                'task_description': sub['task_description'],
                'annotation_content': sub['annotation_content'],
                'price': sub['price'],
                'submitted_at': sub['submitted_at']
            })
        
        return jsonify({'success': True, 'submissions': submission_list})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)})

@app.route('/api/admin/review/<int:record_id>', methods=['POST'])
def admin_review(record_id):
    if session.get('role') != 'admin':
        return jsonify({'success': False, 'message': '无权限'})
    
    data = request.get_json()
    action = data.get('action')
    
    if action not in ['approve', 'reject']:
        return jsonify({'success': False, 'message': '无效的操作'})
    
    try:
        db = get_db()
        cursor = db.cursor()
        
        cursor.execute('''
            SELECT tr.id, tr.user_id, tr.task_id, tr.status, t.price
            FROM task_records tr
            JOIN tasks t ON tr.task_id = t.id
            WHERE tr.id = ?
        ''', (record_id,))
        record = cursor.fetchone()
        
        if not record:
            return jsonify({'success': False, 'message': '记录不存在'})
        
        if record['status'] != 'pending':
            return jsonify({'success': False, 'message': '该记录不在待审核状态'})
        
        new_status = 'approved' if action == 'approve' else 'rejected'
        
        cursor.execute(
            "UPDATE task_records SET status = ? WHERE id = ?",
            (new_status, record_id)
        )
        
        if action == 'approve':
            cursor.execute(
                "INSERT INTO earnings (user_id, task_record_id, amount) VALUES (?, ?, ?)",
                (record['user_id'], record_id, record['price'])
            )
        
        db.commit()
        
        return jsonify({'success': True, 'message': '审核完成'})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)})

@app.route('/api/annotator/tasks', methods=['GET'])
def annotator_tasks():
    if session.get('role') != 'annotator':
        return jsonify({'success': False, 'message': '无权限'})
    
    try:
        db = get_db()
        cursor = db.cursor()
        user_id = session['user_id']
        
        cursor.execute('''
            SELECT id, title, description, price, total_count, claimed_count, status
            FROM tasks
            WHERE status = 'active'
            ORDER BY id DESC
        ''')
        tasks = cursor.fetchall()
        
        cursor.execute('''
            SELECT task_id, status FROM task_records
            WHERE user_id = ? AND status IN ('in_progress', 'pending')
        ''', (user_id,))
        user_tasks = {row['task_id']: row['status'] for row in cursor.fetchall()}
        
        task_list = []
        for task in tasks:
            remaining = task['total_count'] - task['claimed_count']
            is_available = remaining > 0
            user_status = user_tasks.get(task['id'])
            
            task_list.append({
                'id': task['id'],
                'title': task['title'],
                'description': task['description'],
                'price': task['price'],
                'total_count': task['total_count'],
                'claimed_count': task['claimed_count'],
                'remaining_count': remaining,
                'is_available': is_available,
                'user_status': user_status
            })
        
        return jsonify({'success': True, 'tasks': task_list})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)})

@app.route('/api/annotator/claim/<int:task_id>', methods=['POST'])
def annotator_claim_task(task_id):
    if session.get('role') != 'annotator':
        return jsonify({'success': False, 'message': '无权限'})
    
    try:
        db = get_db()
        cursor = db.cursor()
        user_id = session['user_id']
        
        cursor.execute(
            "SELECT id, title, price, total_count, claimed_count FROM tasks WHERE id = ?",
            (task_id,)
        )
        task = cursor.fetchone()
        
        if not task:
            return jsonify({'success': False, 'message': '题目不存在'})
        
        remaining = task['total_count'] - task['claimed_count']
        if remaining <= 0:
            return jsonify({'success': False, 'message': '该题目已被领取完'})
        
        cursor.execute('''
            SELECT id FROM task_records
            WHERE user_id = ? AND task_id = ? AND status IN ('in_progress', 'pending')
        ''', (user_id, task_id))
        if cursor.fetchone():
            return jsonify({'success': False, 'message': '您已领取过该题目'})
        
        cursor.execute(
            "INSERT INTO task_records (user_id, task_id, status) VALUES (?, ?, 'in_progress')",
            (user_id, task_id)
        )
        
        cursor.execute(
            "UPDATE tasks SET claimed_count = claimed_count + 1 WHERE id = ?",
            (task_id,)
        )
        
        db.commit()
        
        return jsonify({'success': True, 'message': '领取成功'})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)})

@app.route('/api/annotator/my_task/<int:task_id>', methods=['GET'])
def annotator_get_my_task(task_id):
    if session.get('role') != 'annotator':
        return jsonify({'success': False, 'message': '无权限'})
    
    try:
        db = get_db()
        cursor = db.cursor()
        user_id = session['user_id']
        
        cursor.execute('''
            SELECT tr.id, tr.task_id, tr.annotation_content, tr.status, tr.submitted_at,
                   t.title, t.description, t.price
            FROM task_records tr
            JOIN tasks t ON tr.task_id = t.id
            WHERE tr.user_id = ? AND tr.task_id = ?
            ORDER BY tr.id DESC
            LIMIT 1
        ''', (user_id, task_id))
        record = cursor.fetchone()
        
        if not record:
            return jsonify({'success': False, 'message': '未找到该任务记录'})
        
        return jsonify({
            'success': True,
            'record': {
                'id': record['id'],
                'task_id': record['task_id'],
                'task_title': record['title'],
                'task_description': record['description'],
                'price': record['price'],
                'annotation_content': record['annotation_content'],
                'status': record['status'],
                'submitted_at': record['submitted_at']
            }
        })
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)})

@app.route('/api/annotator/save_draft/<int:record_id>', methods=['POST'])
def annotator_save_draft(record_id):
    if session.get('role') != 'annotator':
        return jsonify({'success': False, 'message': '无权限'})
    
    data = request.get_json()
    content = data.get('content', '')
    
    try:
        db = get_db()
        cursor = db.cursor()
        user_id = session['user_id']
        
        cursor.execute('''
            SELECT id FROM task_records
            WHERE id = ? AND user_id = ? AND status = 'in_progress'
        ''', (record_id, user_id))
        if not cursor.fetchone():
            return jsonify({'success': False, 'message': '任务不存在或不可编辑'})
        
        cursor.execute(
            "UPDATE task_records SET annotation_content = ? WHERE id = ?",
            (content, record_id)
        )
        db.commit()
        
        return jsonify({'success': True, 'message': '草稿已保存'})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)})

@app.route('/api/annotator/submit/<int:record_id>', methods=['POST'])
def annotator_submit(record_id):
    if session.get('role') != 'annotator':
        return jsonify({'success': False, 'message': '无权限'})
    
    data = request.get_json()
    content = data.get('content', '')
    
    if not content.strip():
        return jsonify({'success': False, 'message': '标注内容不能为空'})
    
    try:
        db = get_db()
        cursor = db.cursor()
        user_id = session['user_id']
        
        cursor.execute('''
            SELECT id FROM task_records
            WHERE id = ? AND user_id = ? AND status = 'in_progress'
        ''', (record_id, user_id))
        if not cursor.fetchone():
            return jsonify({'success': False, 'message': '任务不存在或不可提交'})
        
        cursor.execute('''
            UPDATE task_records 
            SET annotation_content = ?, status = 'pending', submitted_at = CURRENT_TIMESTAMP
            WHERE id = ?
        ''', (content, record_id))
        db.commit()
        
        return jsonify({'success': True, 'message': '提交成功，等待审核'})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)})

@app.route('/api/annotator/profile', methods=['GET'])
def annotator_profile():
    if session.get('role') != 'annotator':
        return jsonify({'success': False, 'message': '无权限'})
    
    try:
        db = get_db()
        cursor = db.cursor()
        user_id = session['user_id']
        
        cursor.execute("SELECT COUNT(*) as count FROM task_records WHERE user_id = ?", (user_id,))
        total_claimed = cursor.fetchone()['count']
        
        cursor.execute("SELECT COUNT(*) as count FROM task_records WHERE user_id = ? AND status = 'in_progress'", (user_id,))
        in_progress = cursor.fetchone()['count']
        
        cursor.execute("SELECT COUNT(*) as count FROM task_records WHERE user_id = ? AND status = 'pending'", (user_id,))
        pending = cursor.fetchone()['count']
        
        cursor.execute("SELECT COUNT(*) as count FROM task_records WHERE user_id = ? AND status = 'approved'", (user_id,))
        approved = cursor.fetchone()['count']
        
        cursor.execute("SELECT COUNT(*) as count FROM task_records WHERE user_id = ? AND status = 'rejected'", (user_id,))
        rejected = cursor.fetchone()['count']
        
        cursor.execute("SELECT COALESCE(SUM(amount), 0) as total FROM earnings WHERE user_id = ?", (user_id,))
        total_earnings = cursor.fetchone()['total']
        
        return jsonify({
            'success': True,
            'profile': {
                'total_claimed': total_claimed,
                'in_progress': in_progress,
                'pending': pending,
                'approved': approved,
                'rejected': rejected,
                'total_earnings': round(total_earnings, 2)
            }
        })
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)})

@app.route('/api/annotator/history', methods=['GET'])
def annotator_history():
    if session.get('role') != 'annotator':
        return jsonify({'success': False, 'message': '无权限'})
    
    try:
        db = get_db()
        cursor = db.cursor()
        user_id = session['user_id']
        
        cursor.execute('''
            SELECT tr.id, tr.task_id, tr.status, tr.submitted_at, tr.created_at,
                   t.title, t.price, e.amount as earned_amount
            FROM task_records tr
            JOIN tasks t ON tr.task_id = t.id
            LEFT JOIN earnings e ON tr.id = e.task_record_id
            WHERE tr.user_id = ?
            ORDER BY tr.created_at DESC
        ''', (user_id,))
        records = cursor.fetchall()
        
        history_list = []
        for record in records:
            history_list.append({
                'id': record['id'],
                'task_id': record['task_id'],
                'task_title': record['title'],
                'price': record['price'],
                'status': record['status'],
                'earned_amount': record['earned_amount'],
                'created_at': record['created_at'],
                'submitted_at': record['submitted_at']
            })
        
        return jsonify({'success': True, 'history': history_list})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)})

if __name__ == '__main__':
    init_db()
    app.run(debug=True, host='0.0.0.0', port=5000)
