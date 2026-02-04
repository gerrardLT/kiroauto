/**
 * 基本使用示例
 * 演示如何使用临时邮箱API轮询系统
 */

import { createPollingController, LogLevel } from '../src';

// 创建轮询控制器（60秒间隔）
const controller = createPollingController(60, LogLevel.INFO);

// 启动轮询
console.log('启动轮询...');
controller.start();

// 10分钟后停止轮询
setTimeout(() => {
  console.log('停止轮询...');
  controller.stop();

  // 显示统计信息
  const stats = controller.getStats();
  console.log('轮询统计:', {
    总调用次数: stats.totalCalls,
    成功次数: stats.successfulCalls,
    失败次数: stats.failedCalls,
    开始时间: stats.startTime,
    最后调用时间: stats.lastCallTime,
  });

  process.exit(0);
}, 10 * 60 * 1000);

// 处理进程退出信号
process.on('SIGINT', async () => {
  console.log('收到退出信号，正在优雅关闭...');
  await controller.shutdown();
  process.exit(0);
});
