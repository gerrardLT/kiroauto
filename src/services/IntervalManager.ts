import { IIntervalManager } from '../interfaces';
import { ConfigError } from '../errors';

/**
 * 间隔管理器实现
 * 负责管理和验证轮询间隔配置
 * 
 * 功能特性:
 * - 管理轮询时间间隔
 * - 验证间隔值的有效性
 * - 支持秒到毫秒的单位转换
 * - 提供默认间隔值(60秒)
 * - 限制最小和最大间隔值
 * 
 * 验证需求: 4.1, 4.2, 4.3, 4.4, 4.5
 */
export class IntervalManager implements IIntervalManager {
  private intervalMs: number;
  
  // 默认间隔: 60秒
  private static readonly DEFAULT_INTERVAL_SECONDS = 60;
  
  // 最小间隔: 1秒
  private static readonly MIN_INTERVAL_SECONDS = 1;
  
  // 最大间隔: 3600秒(1小时)
  private static readonly MAX_INTERVAL_SECONDS = 3600;

  /**
   * 创建IntervalManager实例
   * @param intervalSeconds 轮询间隔(秒)，默认为60秒
   * @throws {ConfigError} 如果间隔值无效
   * 
   * 验证需求: 4.1, 4.4
   */
  constructor(intervalSeconds?: number) {
    const interval = intervalSeconds ?? IntervalManager.DEFAULT_INTERVAL_SECONDS;
    
    if (!this.validateInterval(interval)) {
      throw new ConfigError(
        `Invalid interval: ${interval}. Must be between ${IntervalManager.MIN_INTERVAL_SECONDS} and ${IntervalManager.MAX_INTERVAL_SECONDS} seconds.`
      );
    }
    
    // 将秒转换为毫秒
    // 验证需求: 4.5
    this.intervalMs = interval * 1000;
  }

  /**
   * 获取当前间隔(毫秒)
   * @returns 当前间隔值(毫秒)
   */
  getInterval(): number {
    return this.intervalMs;
  }

  /**
   * 设置新的间隔
   * @param seconds 新的间隔值(秒)
   * @throws {ConfigError} 如果间隔值无效
   */
  setInterval(seconds: number): void {
    if (!this.validateInterval(seconds)) {
      throw new ConfigError(
        `Invalid interval: ${seconds}. Must be between ${IntervalManager.MIN_INTERVAL_SECONDS} and ${IntervalManager.MAX_INTERVAL_SECONDS} seconds.`
      );
    }
    
    // 将秒转换为毫秒
    this.intervalMs = seconds * 1000;
  }

  /**
   * 验证间隔值
   * @param seconds 要验证的间隔值(秒)
   * @returns 如果间隔值有效返回true，否则返回false
   * 
   * 验证需求: 4.2, 4.3
   */
  validateInterval(seconds: number): boolean {
    // 验证间隔为正数
    // 验证需求: 4.2
    if (seconds <= 0) {
      return false;
    }
    
    // 验证间隔在合理范围内
    if (seconds < IntervalManager.MIN_INTERVAL_SECONDS || 
        seconds > IntervalManager.MAX_INTERVAL_SECONDS) {
      return false;
    }
    
    return true;
  }
}
