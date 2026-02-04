import { ResponseCallback, ErrorCallback } from '../types';

/**
 * 轮询服务接口
 * 负责实现核心轮询逻辑
 */
export interface IPollingService {
  /**
   * 执行单次轮询
   */
  executePoll(): Promise<void>;

  /**
   * 启动定时轮询
   * @param interval 轮询间隔（毫秒）
   */
  startPolling(interval: number): void;

  /**
   * 停止轮询
   */
  stopPolling(): void;

  /**
   * 注册响应回调函数
   * @param callback 响应回调
   */
  onResponse(callback: ResponseCallback): void;

  /**
   * 注册错误回调函数
   * @param callback 错误回调
   */
  onError(callback: ErrorCallback): void;
}
