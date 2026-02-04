import { IErrorHandler, ILogger } from '../interfaces';
import { ErrorType, ErrorContext, ErrorInfo } from '../types';
import { NetworkError, HTTPError, ParseError } from '../errors';

/**
 * 错误处理器实现
 * 负责统一处理各类错误,实现重试和告警策略
 * 
 * 功能特性:
 * - 错误分类(网络、HTTP、解析、配置错误)
 * - 连续失败计数和告警
 * - 错误日志记录
 * - 重试策略判断
 * - 成功后重置失败计数
 * 
 * 验证需求: 5.1, 5.2, 5.3, 5.4, 5.6
 */
export class ErrorHandler implements IErrorHandler {
  private consecutiveFailures: number = 0;
  private readonly maxConsecutiveFailures: number;
  private readonly logger: ILogger;

  /**
   * 创建ErrorHandler实例
   * @param logger 日志记录器
   * @param maxConsecutiveFailures 最大连续失败次数,默认为10
   */
  constructor(logger: ILogger, maxConsecutiveFailures: number = 10) {
    this.logger = logger;
    this.maxConsecutiveFailures = maxConsecutiveFailures;
  }

  /**
   * 处理错误
   * @param error 错误对象
   * @param context 错误上下文
   * 
   * 验证需求: 5.1, 5.2, 5.3
   */
  handleError(error: Error, context: ErrorContext): void {
    // 增加连续失败计数
    this.consecutiveFailures++;

    // 分类错误
    const errorType = this.classifyError(error);
    
    // 构建错误信息
    const errorInfo: ErrorInfo = {
      type: errorType,
      message: error.message,
      timestamp: context.timestamp,
      context,
      originalError: error,
    };

    // 根据错误类型记录不同级别的日志
    // 验证需求: 5.1, 5.3
    this.logError(errorInfo);

    // 检查是否达到连续失败阈值
    // 验证需求: 5.4
    if (this.consecutiveFailures >= this.maxConsecutiveFailures) {
      this.triggerAlert(errorInfo);
    }
  }

  /**
   * 判断是否应该重试
   * @param _error 错误对象(未使用,保留用于接口兼容)
   * @returns 是否应该重试
   * 
   * 注意: 当前策略是所有错误都不立即重试,而是等待下一次轮询周期
   */
  shouldRetry(_error: Error): boolean {
    // 根据设计文档,所有错误都继续下一次轮询,不立即重试
    // 验证需求: 5.2
    return false;
  }

  /**
   * 获取连续失败次数
   * @returns 连续失败次数
   */
  getConsecutiveFailures(): number {
    return this.consecutiveFailures;
  }

  /**
   * 重置失败计数
   * 在成功调用后应该调用此方法
   */
  resetFailures(): void {
    if (this.consecutiveFailures > 0) {
      this.logger.debug(`重置失败计数: ${this.consecutiveFailures} -> 0`);
      this.consecutiveFailures = 0;
    }
  }

  /**
   * 分类错误类型
   * @param error 错误对象
   * @returns 错误类型
   * 
   * 验证需求: 5.6
   */
  private classifyError(error: Error): ErrorType {
    // 网络错误
    if (error instanceof NetworkError) {
      return ErrorType.NETWORK;
    }

    // HTTP错误
    if (error instanceof HTTPError) {
      return ErrorType.HTTP;
    }

    // 解析错误
    if (error instanceof ParseError) {
      return ErrorType.PARSE;
    }

    // 配置错误
    if (error.name === 'ConfigError') {
      return ErrorType.CONFIG;
    }

    // 其他网络相关错误(fetch API的错误)
    if (
      error.message.includes('fetch') ||
      error.message.includes('network') ||
      error.message.includes('timeout') ||
      error.message.includes('ECONNREFUSED') ||
      error.message.includes('ETIMEDOUT')
    ) {
      return ErrorType.NETWORK;
    }

    // 未知错误
    return ErrorType.UNKNOWN;
  }

  /**
   * 记录错误日志
   * @param errorInfo 错误信息
   * 
   * 验证需求: 5.1, 5.3
   */
  private logError(errorInfo: ErrorInfo): void {
    const { type, message, context, originalError } = errorInfo;

    const logMessage = `[${type}] ${message} (操作: ${context.operation}, 尝试: ${context.attemptNumber})`;

    // 根据错误类型选择日志级别
    switch (type) {
      case ErrorType.NETWORK:
        // 网络错误: WARN级别,因为可能是临时问题
        this.logger.warn(logMessage, {
          errorType: type,
          operation: context.operation,
          attemptNumber: context.attemptNumber,
          consecutiveFailures: this.consecutiveFailures,
        });
        break;

      case ErrorType.HTTP:
        // HTTP错误: 根据状态码决定级别
        const httpError = originalError as HTTPError;
        if (httpError.statusCode && httpError.statusCode >= 500) {
          // 5xx错误: WARN级别(服务器问题)
          this.logger.warn(logMessage, {
            errorType: type,
            statusCode: httpError.statusCode,
            operation: context.operation,
            consecutiveFailures: this.consecutiveFailures,
          });
        } else {
          // 4xx错误: ERROR级别(客户端问题)
          this.logger.error(logMessage, originalError, {
            errorType: type,
            statusCode: httpError.statusCode,
            operation: context.operation,
            consecutiveFailures: this.consecutiveFailures,
          });
        }
        break;

      case ErrorType.PARSE:
        // 解析错误: ERROR级别
        this.logger.error(logMessage, originalError, {
          errorType: type,
          operation: context.operation,
          consecutiveFailures: this.consecutiveFailures,
        });
        break;

      case ErrorType.CONFIG:
        // 配置错误: ERROR级别(严重问题)
        this.logger.error(logMessage, originalError, {
          errorType: type,
          operation: context.operation,
        });
        break;

      default:
        // 未知错误: ERROR级别
        this.logger.error(logMessage, originalError, {
          errorType: type,
          operation: context.operation,
          consecutiveFailures: this.consecutiveFailures,
        });
    }
  }

  /**
   * 触发告警
   * @param errorInfo 错误信息
   * 
   * 验证需求: 5.4
   */
  private triggerAlert(errorInfo: ErrorInfo): void {
    this.logger.error(
      `告警: 连续失败次数达到阈值 (${this.consecutiveFailures}/${this.maxConsecutiveFailures})`,
      errorInfo.originalError,
      {
        errorType: errorInfo.type,
        operation: errorInfo.context.operation,
        consecutiveFailures: this.consecutiveFailures,
        maxConsecutiveFailures: this.maxConsecutiveFailures,
        alert: true,
      }
    );
  }
}
