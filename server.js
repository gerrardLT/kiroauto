/**
 * WebSocket服务器
 * 连接前端界面和后端轮询系统
 */

const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');
const { createPollingController, LogLevel } = require('./dist/index');
const { EmailDatabase } = require('./dist/database/Database');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// 静态文件服务
app.use(express.static('public'));
app.use(express.json());

// REST API端点

// 获取所有邮箱记录
app.get('/api/emails', (req, res) => {
    try {
        const limit = parseInt(req.query.limit) || 100;
        const emails = database.getRecentEmails(limit);
        res.json({ success: true, data: emails });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// 搜索邮箱
app.get('/api/emails/search', (req, res) => {
    try {
        const query = req.query.q;
        if (!query) {
            return res.status(400).json({ success: false, error: '缺少搜索参数' });
        }
        const emails = database.searchByEmail(query);
        res.json({ success: true, data: emails });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// 获取统计摘要
app.get('/api/stats/summary', (req, res) => {
    try {
        const summary = database.getStatsSummary();
        res.json({ success: true, data: summary });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// 获取历史统计
app.get('/api/stats/history', (req, res) => {
    try {
        const limit = parseInt(req.query.limit) || 100;
        const stats = database.getRecentStats(limit);
        res.json({ success: true, data: stats });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// 清空数据库
app.delete('/api/data', (req, res) => {
    try {
        database.clearAll();
        res.json({ success: true, message: '数据已清空' });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// 数据库实例
const database = new EmailDatabase('tempmail.db');

// 轮询控制器
let controller = null;
let pollingService = null;

// WebSocket连接处理
wss.on('connection', (ws) => {
    console.log('新的WebSocket连接');

    // 发送当前状态
    if (controller) {
        ws.send(JSON.stringify({
            type: 'status',
            isRunning: controller.isRunning()
        }));

        ws.send(JSON.stringify({
            type: 'stats',
            stats: controller.getStats()
        }));
    }

    // 处理客户端消息
    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);
            handleClientMessage(ws, data);
        } catch (error) {
            console.error('消息解析错误:', error);
        }
    });

    ws.on('close', () => {
        console.log('WebSocket连接关闭');
    });
});

// 处理客户端消息
function handleClientMessage(ws, data) {
    switch (data.action) {
        case 'start':
            startPolling(data.interval || 30, data.logLevel || 1);
            broadcastStatus();
            break;
        case 'stop':
            stopPolling();
            broadcastStatus();
            break;
    }
}

// 启动轮询
function startPolling(interval, logLevel) {
    if (controller && controller.isRunning()) {
        console.log('轮询已在运行');
        return;
    }

    // 创建新的控制器
    controller = createPollingController(interval, logLevel);

    // 获取轮询服务实例以注册回调
    const { PollingService, APIClient, ResponseProcessor, IntervalManager, ErrorHandler, Logger } = require('./dist/index');
    
    const logger = new Logger(logLevel);
    const apiClient = new APIClient();
    const responseProcessor = new ResponseProcessor(logger);
    const errorHandler = new ErrorHandler(logger);
    const intervalManager = new IntervalManager(interval);

    pollingService = new PollingService(
        apiClient,
        responseProcessor,
        errorHandler,
        logger
    );

    // 注册响应回调
    pollingService.onResponse((data) => {
        // 保存到数据库
        database.saveEmail(data);
        
        broadcast({
            type: 'email',
            email: {
                email: data.email,
                token: data.token,
                timestamp: new Date().toISOString()
            }
        });
    });

    // 注册错误回调
    pollingService.onError((error) => {
        broadcast({
            type: 'log',
            message: `错误: ${error.message}`,
            level: 'error'
        });
    });

    // 重新创建控制器使用配置好的服务
    controller = new (require('./dist/index').PollingController)(pollingService, intervalManager);

    // 启动轮询
    controller.start();

    broadcast({
        type: 'log',
        message: `轮询已启动 (间隔: ${interval}秒)`,
        level: 'success'
    });

    // 定期发送统计信息
    startStatsInterval();
}

// 停止轮询
async function stopPolling() {
    if (!controller) {
        return;
    }

    await controller.shutdown();
    controller = null;
    pollingService = null;

    if (statsInterval) {
        clearInterval(statsInterval);
        statsInterval = null;
    }

    broadcast({
        type: 'log',
        message: '轮询已停止',
        level: 'info'
    });
}

// 统计信息定时器
let statsInterval = null;

function startStatsInterval() {
    if (statsInterval) {
        clearInterval(statsInterval);
    }

    statsInterval = setInterval(() => {
        if (controller) {
            const stats = controller.getStats();
            
            // 保存统计到数据库
            database.saveStats({
                totalCalls: stats.totalCalls,
                successfulCalls: stats.successfulCalls,
                failedCalls: stats.failedCalls,
                consecutiveFailures: stats.consecutiveFailures || 0
            });
            
            broadcast({
                type: 'stats',
                stats: stats
            });
        }
    }, 2000); // 每2秒更新一次
}

// 广播状态
function broadcastStatus() {
    broadcast({
        type: 'status',
        isRunning: controller ? controller.isRunning() : false
    });
}

// 广播消息给所有客户端
function broadcast(data) {
    wss.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(JSON.stringify(data));
        }
    });
}

// 启动服务器
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`服务器运行在 http://localhost:${PORT}`);
    console.log(`打开浏览器访问: http://localhost:${PORT}`);
});

// 优雅关闭
process.on('SIGINT', async () => {
    console.log('\n正在关闭服务器...');
    if (controller) {
        await stopPolling();
    }
    database.close();
    server.close(() => {
        console.log('服务器已关闭');
        process.exit(0);
    });
});
