import { ErrorContext } from '../types';

/**
 * 错误处理器接口
 * 负责统一处理各类错误
 */
export interface IErrorHandler {
  /**
   * 处理错误
   * @param error 错误对象
   * @param context 错误上下文
   */
  handleError(error: Error, context: ErrorContext): void;

  /**
   * 判断是否应该重试
   * @param error 错误对象
   * @returns 是否应该重试
   */
  shouldRetry(error: Error): boolean;

  /**
   * 获取连续失败次数
   * @returns 连续失败次数
   */
  getConsecutiveFailures(): number;

  /**
   * 重置失败计数器
   */
  resetFailures(): void;
}
