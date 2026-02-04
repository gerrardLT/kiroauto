/**
 * 自定义配置示例
 * 演示如何使用自定义配置创建轮询系统
 */

import {
  PollingController,
  PollingService,
  APIClient,
  ResponseProcessor,
  IntervalManager,
  ErrorHandler,
  Logger,
  LogLevel,
} from '../src';

// 创建自定义日志记录器
const logger = new Logger(LogLevel.DEBUG);

// 创建API客户端
const apiClient = new APIClient();

// 创建响应处理器
const responseProcessor = new ResponseProcessor(logger);

// 创建错误处理器（最大连续失败次数：5）
const errorHandler = new ErrorHandler(logger, 5);

// 创建间隔管理器（30秒间隔）
const intervalManager = new IntervalManager(30);

// 创建轮询服务
const pollingService = new PollingService(
  apiClient,
  responseProcessor,
  errorHandler,
  logger
);

// 注册自定义回调
pollingService.onResponse((data) => {
  console.log('收到新的临时邮箱:', {
    邮箱地址: data.email,
    令牌: data.token,
    创建时间: data.createdAt,
  });
});

pollingService.onError((error) => {
  console.error('轮询出错:', error.message);
});

// 创建控制器
const controller = new PollingController(pollingService, intervalManager);

// 启动轮询
console.log('使用自定义配置启动轮询...');
controller.start();

// 5分钟后停止
setTimeout(async () => {
  console.log('停止轮询...');
  await controller.shutdown();
  
  const stats = controller.getStats();
  console.log('最终统计:', stats);
  
  process.exit(0);
}, 5 * 60 * 1000);
