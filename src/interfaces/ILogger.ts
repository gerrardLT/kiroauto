/**
 * 日志记录器接口
 * 提供统一的日志记录功能
 */
export interface ILogger {
  /**
   * 记录调试级别日志
   */
  debug(message: string, meta?: any): void;

  /**
   * 记录信息级别日志
   */
  info(message: string, meta?: any): void;

  /**
   * 记录警告级别日志
   */
  warn(message: string, meta?: any): void;

  /**
   * 记录错误级别日志
   */
  error(message: string, error?: Error, meta?: any): void;
}
