import { IPollingService } from '../interfaces/IPollingService';
import { IIntervalManager } from '../interfaces/IIntervalManager';
import { PollingStats, PollingState, TempMailResponse } from '../types';

/**
 * 轮询控制器
 * 提供轮询的启动、停止和状态查询接口
 * 
 * 验证需求: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 7.1
 */
export class PollingController {
  private pollingService: IPollingService;
  private intervalManager: IIntervalManager;
  
  // 运行状态
  private state: PollingState = PollingState.STOPPED;
  
  // 统计信息
  private stats: PollingStats = {
    startTime: null,
    totalCalls: 0,
    successfulCalls: 0,
    failedCalls: 0,
    lastCallTime: null,
    lastError: null,
  };

  /**
   * 构造函数
   * @param pollingService 轮询服务
   * @param intervalManager 间隔管理器
   */
  constructor(
    pollingService: IPollingService,
    intervalManager: IIntervalManager
  ) {
    this.pollingService = pollingService;
    this.intervalManager = intervalManager;

    // 注册回调以收集统计信息
    this.pollingService.onResponse((_data: TempMailResponse) => {
      this.stats.totalCalls++;
      this.stats.successfulCalls++;
      this.stats.lastCallTime = new Date();
    });

    this.pollingService.onError((error: Error) => {
      this.stats.totalCalls++;
      this.stats.failedCalls++;
      this.stats.lastCallTime = new Date();
      this.stats.lastError = error;
    });
  }

  /**
   * 启动轮询
   * 验证需求: 3.1, 3.3, 7.1
   */
  start(): void {
    // 检查当前状态，防止重复启动
    if (this.state === PollingState.RUNNING) {
      throw new Error('轮询已在运行中，无法重复启动');
    }

    // 更新状态
    this.state = PollingState.RUNNING;
    this.stats.startTime = new Date();

    // 启动轮询
    const interval = this.intervalManager.getInterval();
    this.pollingService.startPolling(interval);
  }

  /**
   * 停止轮询
   * 验证需求: 3.2, 3.4, 3.5
   */
  stop(): void {
    // 检查当前状态，防止无效停止
    if (this.state !== PollingState.RUNNING) {
      throw new Error('轮询未运行，无法停止');
    }

    // 更新状态
    this.state = PollingState.STOPPING;

    // 停止轮询
    this.pollingService.stopPolling();

    // 更新状态
    this.state = PollingState.STOPPED;
  }

  /**
   * 查询轮询状态
   * 验证需求: 3.6
   */
  isRunning(): boolean {
    return this.state === PollingState.RUNNING;
  }

  /**
   * 获取统计信息
   * 验证需求: 3.6
   */
  getStats(): PollingStats {
    // 返回统计信息的副本
    return {
      ...this.stats,
      startTime: this.stats.startTime ? new Date(this.stats.startTime) : null,
      lastCallTime: this.stats.lastCallTime
        ? new Date(this.stats.lastCallTime)
        : null,
    };
  }

  /**
   * 优雅关闭
   * 验证需求: 8.1, 8.4
   */
  async shutdown(): Promise<void> {
    if (this.state === PollingState.RUNNING) {
      this.state = PollingState.STOPPING;
      
      // 调用PollingService的shutdown方法
      if ('shutdown' in this.pollingService) {
        await (this.pollingService as any).shutdown();
      } else {
        this.pollingService.stopPolling();
      }
      
      this.state = PollingState.STOPPED;
    }
  }
}
