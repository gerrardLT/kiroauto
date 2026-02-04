/**
 * 启动轮询示例
 * 演示如何启动临时邮箱API轮询系统
 */

import { createPollingController, LogLevel } from '../src/index';

// 创建轮询控制器
// 参数1: 轮询间隔（秒），这里设置为30秒
// 参数2: 日志级别，这里设置为INFO
const controller = createPollingController(30, LogLevel.INFO);

console.log('=== 临时邮箱API轮询系统 ===');
console.log('正在启动轮询服务...');
console.log('轮询间隔: 30秒');
console.log('API地址: https://api.tempmail.lol/v2/inbox/create');
console.log('');

// 启动轮询
controller.start();

console.log('轮询已启动!');
console.log('按 Ctrl+C 停止轮询');
console.log('');

// 每10秒显示一次统计信息
const statsInterval = setInterval(() => {
  const stats = controller.getStats();
  console.log('--- 统计信息 ---');
  console.log(`总请求次数: ${stats.totalRequests}`);
  console.log(`成功次数: ${stats.successfulRequests}`);
  console.log(`失败次数: ${stats.failedRequests}`);
  console.log(`连续失败: ${stats.consecutiveFailures}`);
  console.log(`运行状态: ${stats.isRunning ? '运行中' : '已停止'}`);
  console.log('');
}, 10000);

// 优雅关闭处理
process.on('SIGINT', async () => {
  console.log('\n正在停止轮询...');
  clearInterval(statsInterval);
  await controller.shutdown();
  console.log('轮询已停止');
  process.exit(0);
});

// 错误处理
process.on('unhandledRejection', (error) => {
  console.error('未处理的Promise拒绝:', error);
  process.exit(1);
});
