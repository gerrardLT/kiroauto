import { PollingStats } from '../types';

/**
 * 轮询控制器接口
 * 提供轮询的启动、停止和状态查询功能
 */
export interface IPollingController {
  /**
   * 启动轮询
   * @throws 当轮询已经在运行时抛出异常
   */
  start(): void;

  /**
   * 停止轮询
   * @throws 当轮询未运行时抛出异常
   */
  stop(): void;

  /**
   * 查询轮询是否正在运行
   * @returns 是否正在运行
   */
  isRunning(): boolean;

  /**
   * 获取轮询统计信息
   * @returns 统计信息对象
   */
  getStats(): PollingStats;

  /**
   * 优雅关闭轮询服务
   */
  shutdown(): void;
}
