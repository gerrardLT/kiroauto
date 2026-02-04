import pino from 'pino';
import { ILogger } from '../interfaces';
import { LogLevel } from '../types';

/**
 * 日志记录器实现
 * 使用pino库提供高性能的日志记录功能
 * 
 * 功能特性:
 * - 支持多个日志级别: DEBUG, INFO, WARN, ERROR
 * - 自动添加时间戳到每条日志
 * - 支持结构化日志记录(元数据)
 * - 支持错误对象的堆栈跟踪
 * - 支持日志级别过滤
 * - 在测试环境中使用简化配置
 * 
 * 验证需求: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6
 */
export class Logger implements ILogger {
  private logger: pino.Logger;

  /**
   * 将LogLevel枚举转换为pino日志级别字符串
   */
  private logLevelToString(level: LogLevel): string {
    switch (level) {
      case LogLevel.DEBUG:
        return 'debug';
      case LogLevel.INFO:
        return 'info';
      case LogLevel.WARN:
        return 'warn';
      case LogLevel.ERROR:
        return 'error';
      default:
        return 'info';
    }
  }

  /**
   * 创建Logger实例
   * @param level 日志级别，默认为INFO
   */
  constructor(level: LogLevel = LogLevel.INFO) {
    // 在测试环境中使用简单配置,避免pino-pretty导致的问题
    const isTest = process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID !== undefined;
    const pinoLevel = this.logLevelToString(level);
    
    if (isTest) {
      this.logger = pino({
        level: pinoLevel,
      });
    } else {
      this.logger = pino({
        level: pinoLevel,
        transport: {
          target: 'pino-pretty',
          options: {
            // 在Windows上禁用颜色以避免乱码
            colorize: process.platform !== 'win32',
            translateTime: 'SYS:standard',
            ignore: 'pid,hostname',
          },
        },
      });
    }
  }

  /**
   * 记录调试级别日志
   * 用于详细的调试信息
   * 验证需求: 7.6
   * 
   * @param message 日志消息
   * @param meta 可选的元数据对象
   */
  debug(message: string, meta?: any): void {
    if (meta) {
      this.logger.debug(meta, message);
    } else {
      this.logger.debug(message);
    }
  }

  /**
   * 记录信息级别日志
   * 用于一般信息(启动、停止、成功调用等)
   * 验证需求: 7.1, 7.2, 7.3, 7.5, 7.6
   * 
   * @param message 日志消息
   * @param meta 可选的元数据对象
   */
  info(message: string, meta?: any): void {
    if (meta) {
      this.logger.info(meta, message);
    } else {
      this.logger.info(message);
    }
  }

  /**
   * 记录警告级别日志
   * 用于警告信息(单次失败等)
   * 验证需求: 7.6
   * 
   * @param message 日志消息
   * @param meta 可选的元数据对象
   */
  warn(message: string, meta?: any): void {
    if (meta) {
      this.logger.warn(meta, message);
    } else {
      this.logger.warn(message);
    }
  }

  /**
   * 记录错误级别日志
   * 用于错误信息(严重问题)，支持记录错误堆栈信息
   * 验证需求: 7.4, 7.6
   * 
   * @param message 日志消息
   * @param error 可选的错误对象，会自动提取message、stack和name
   * @param meta 可选的元数据对象
   */
  error(message: string, error?: Error, meta?: any): void {
    const logData = {
      ...meta,
      error: error
        ? {
            message: error.message,
            stack: error.stack,
            name: error.name,
          }
        : undefined,
    };

    this.logger.error(logData, message);
  }

  /**
   * 动态设置日志级别
   * 允许在运行时调整日志输出的详细程度
   * 验证需求: 7.6
   * 
   * @param level 新的日志级别
   */
  setLevel(level: LogLevel): void {
    this.logger.level = this.logLevelToString(level);
  }
}
