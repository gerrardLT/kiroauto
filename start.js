/**
 * 快速启动脚本
 * 使用编译后的代码启动轮询系统
 */

const { createPollingController, LogLevel } = require('./dist/index');

console.log('=== 临时邮箱API轮询系统 ===');
console.log('正在启动...\n');

// 创建轮询控制器
// 参数1: 轮询间隔30秒
// 参数2: 日志级别INFO
const controller = createPollingController(30, LogLevel.INFO);

console.log('配置信息:');
console.log('- 轮询间隔: 30秒');
console.log('- API地址: https://api.tempmail.lol/v2/inbox/create');
console.log('- 日志级别: INFO');
console.log('');

// 启动轮询
controller.start();
console.log('轮询已启动!');
console.log('按 Ctrl+C 停止\n');

// 每10秒显示统计信息
const statsInterval = setInterval(() => {
  const stats = controller.getStats();
  console.log('--- 统计信息 ---');
  console.log(`总请求: ${stats.totalCalls}`);
  console.log(`成功: ${stats.successfulCalls}`);
  console.log(`失败: ${stats.failedCalls}`);
  console.log(`连续失败: ${stats.consecutiveFailures}`);
  console.log(`状态: ${controller.isRunning() ? '运行中' : '已停止'}`);
  console.log('');
}, 10000);

// 优雅关闭
process.on('SIGINT', async () => {
  console.log('\n正在停止轮询...');
  clearInterval(statsInterval);
  await controller.shutdown();
  console.log('已停止');
  process.exit(0);
});
