// 前端应用逻辑
class PollingMonitor {
    constructor() {
        this.ws = null;
        this.emails = [];
        this.logs = [];
        this.maxEmails = 10;
        this.maxLogs = 50;
        
        this.initElements();
        this.initEventListeners();
        this.connectWebSocket();
    }

    initElements() {
        this.startBtn = document.getElementById('startBtn');
        this.stopBtn = document.getElementById('stopBtn');
        this.statusDot = document.getElementById('statusDot');
        this.statusText = document.getElementById('statusText');
        this.totalCalls = document.getElementById('totalCalls');
        this.successCalls = document.getElementById('successCalls');
        this.failedCalls = document.getElementById('failedCalls');
        this.consecutiveFailures = document.getElementById('consecutiveFailures');
        this.emailsList = document.getElementById('emailsList');
        this.logsList = document.getElementById('logsList');
        this.intervalInput = document.getElementById('intervalInput');
        this.logLevelSelect = document.getElementById('logLevelSelect');
    }

    initEventListeners() {
        this.startBtn.addEventListener('click', () => this.startPolling());
        this.stopBtn.addEventListener('click', () => this.stopPolling());
        
        // 数据库查询按钮
        document.getElementById('loadAllBtn').addEventListener('click', () => this.loadAllEmails());
        document.getElementById('exportBtn').addEventListener('click', () => this.exportData());
        document.getElementById('searchBtn').addEventListener('click', () => this.searchEmails());
        
        // 搜索框回车
        document.getElementById('searchInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.searchEmails();
        });
    }

    connectWebSocket() {
        this.ws = new WebSocket('ws://localhost:3000');
        
        this.ws.onopen = () => {
            this.addLog('已连接到服务器', 'success');
        };

        this.ws.onmessage = (event) => {
            const data = JSON.parse(event.data);
            this.handleMessage(data);
        };

        this.ws.onerror = () => {
            this.addLog('WebSocket连接错误', 'error');
        };

        this.ws.onclose = () => {
            this.addLog('与服务器断开连接', 'warning');
            setTimeout(() => this.connectWebSocket(), 3000);
        };
    }

    handleMessage(data) {
        switch (data.type) {
            case 'status':
                this.updateStatus(data.isRunning);
                break;
            case 'stats':
                this.updateStats(data.stats);
                break;
            case 'email':
                this.addEmail(data.email);
                break;
            case 'log':
                this.addLog(data.message, data.level);
                break;
        }
    }

    startPolling() {
        const interval = parseInt(this.intervalInput.value);
        const logLevel = parseInt(this.logLevelSelect.value);
        
        this.ws.send(JSON.stringify({
            action: 'start',
            interval,
            logLevel
        }));

        this.startBtn.disabled = true;
        this.stopBtn.disabled = false;
        this.addLog(`启动轮询 (间隔: ${interval}秒)`, 'info');
    }

    stopPolling() {
        this.ws.send(JSON.stringify({ action: 'stop' }));
        
        this.startBtn.disabled = false;
        this.stopBtn.disabled = true;
        this.addLog('停止轮询', 'info');
    }

    updateStatus(isRunning) {
        if (isRunning) {
            this.statusDot.classList.add('running');
            this.statusText.textContent = '运行中';
        } else {
            this.statusDot.classList.remove('running');
            this.statusText.textContent = '未运行';
        }
    }

    updateStats(stats) {
        this.totalCalls.textContent = stats.totalCalls || 0;
        this.successCalls.textContent = stats.successfulCalls || 0;
        this.failedCalls.textContent = stats.failedCalls || 0;
        this.consecutiveFailures.textContent = stats.consecutiveFailures || 0;
    }

    addEmail(email) {
        this.emails.unshift(email);
        if (this.emails.length > this.maxEmails) {
            this.emails.pop();
        }
        this.renderEmails();
        this.addLog(`创建新邮箱: ${email.email}`, 'success');
    }

    renderEmails() {
        if (this.emails.length === 0) {
            this.emailsList.innerHTML = '<div class="empty-state">暂无数据</div>';
            return;
        }

        this.emailsList.innerHTML = this.emails.map(email => `
            <div class="email-item">
                <div class="email-address">${email.email}</div>
                <div class="email-meta">
                    <span>Token: ${email.token}</span>
                    <span>时间: ${new Date(email.timestamp).toLocaleString('zh-CN')}</span>
                </div>
            </div>
        `).join('');
    }

    addLog(message, level = 'info') {
        const time = new Date().toLocaleTimeString('zh-CN');
        this.logs.unshift({ time, message, level });
        
        if (this.logs.length > this.maxLogs) {
            this.logs.pop();
        }
        
        this.renderLogs();
    }

    renderLogs() {
        this.logsList.innerHTML = this.logs.map(log => `
            <div class="log-entry ${log.level}">
                <span class="log-time">[${log.time}]</span>
                <span>${log.message}</span>
            </div>
        `).join('');
    }

    // 从数据库加载所有邮箱
    async loadAllEmails() {
        try {
            const response = await fetch('/api/emails?limit=100');
            const result = await response.json();
            
            if (result.success) {
                this.emails = result.data.map(record => ({
                    email: record.email,
                    token: record.token,
                    timestamp: record.createdAt
                }));
                this.renderEmails();
                this.addLog(`已加载 ${this.emails.length} 条邮箱记录`, 'success');
            }
        } catch (error) {
            this.addLog('加载邮箱失败: ' + error.message, 'error');
        }
    }

    // 搜索邮箱
    async searchEmails() {
        const query = document.getElementById('searchInput').value.trim();
        if (!query) {
            this.addLog('请输入搜索关键词', 'warning');
            return;
        }

        try {
            const response = await fetch(`/api/emails/search?q=${encodeURIComponent(query)}`);
            const result = await response.json();
            
            if (result.success) {
                this.emails = result.data.map(record => ({
                    email: record.email,
                    token: record.token,
                    timestamp: record.createdAt
                }));
                this.renderEmails();
                this.addLog(`找到 ${this.emails.length} 条匹配记录`, 'success');
            }
        } catch (error) {
            this.addLog('搜索失败: ' + error.message, 'error');
        }
    }

    // 导出数据
    async exportData() {
        try {
            const response = await fetch('/api/emails?limit=1000');
            const result = await response.json();
            
            if (result.success) {
                const csv = this.convertToCSV(result.data);
                this.downloadCSV(csv, 'tempmail-export.csv');
                this.addLog('数据已导出', 'success');
            }
        } catch (error) {
            this.addLog('导出失败: ' + error.message, 'error');
        }
    }

    convertToCSV(data) {
        const headers = ['ID', '邮箱', 'Token', '创建时间'];
        const rows = data.map(record => [
            record.id,
            record.email,
            record.token,
            record.createdAt
        ]);
        
        return [headers, ...rows]
            .map(row => row.join(','))
            .join('\n');
    }

    downloadCSV(csv, filename) {
        const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = filename;
        link.click();
    }
}

// 初始化应用
document.addEventListener('DOMContentLoaded', () => {
    new PollingMonitor();
});
