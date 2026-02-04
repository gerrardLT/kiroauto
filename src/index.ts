/**
 * 临时邮箱API轮询系统
 * 主入口文件
 */

// 导出类型定义
export * from './types';

// 导出接口定义
export * from './interfaces';

// 导出错误类
export * from './errors';

// 导出工具类
export * from './utils';

// 导出服务组件
export { APIClient } from './services/APIClient';
export { ResponseProcessor } from './services/ResponseProcessor';
export { IntervalManager } from './services/IntervalManager';
export { ErrorHandler } from './services/ErrorHandler';
export { PollingService } from './services/PollingService';

// 导出控制器
export { PollingController } from './controllers/PollingController';

// 导出工厂函数
import { PollingController } from './controllers/PollingController';
import { PollingService } from './services/PollingService';
import { APIClient } from './services/APIClient';
import { ResponseProcessor } from './services/ResponseProcessor';
import { IntervalManager } from './services/IntervalManager';
import { ErrorHandler } from './services/ErrorHandler';
import { Logger } from './utils/Logger';
import { LogLevel } from './types';

/**
 * 创建轮询控制器的工厂函数
 * @param interval 轮询间隔（秒），默认60秒
 * @param logLevel 日志级别，默认INFO
 * @returns PollingController实例
 */
export function createPollingController(
  interval: number = 60,
  logLevel: LogLevel = LogLevel.INFO
): PollingController {
  // 创建依赖组件
  const logger = new Logger(logLevel);
  const apiClient = new APIClient();
  const responseProcessor = new ResponseProcessor(logger);
  const errorHandler = new ErrorHandler(logger);
  const intervalManager = new IntervalManager(interval);

  // 创建轮询服务
  const pollingService = new PollingService(
    apiClient,
    responseProcessor,
    errorHandler,
    logger
  );

  // 创建并返回控制器
  return new PollingController(pollingService, intervalManager);
}
