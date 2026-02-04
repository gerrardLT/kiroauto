import { IPollingService } from '../interfaces/IPollingService';
import { IAPIClient } from '../interfaces/IAPIClient';
import { IResponseProcessor } from '../interfaces/IResponseProcessor';
import { IErrorHandler } from '../interfaces/IErrorHandler';
import { ILogger } from '../interfaces/ILogger';
import { ResponseCallback, ErrorCallback, TempMailResponse } from '../types';

/**
 * 轮询服务实现
 * 负责实现核心轮询逻辑，协调各个组件
 * 
 * 验证需求: 2.1, 2.2, 2.3, 2.5, 6.5, 7.2, 7.3, 7.4, 7.5, 8.3
 */
export class PollingService implements IPollingService {
  private apiClient: IAPIClient;
  private responseProcessor: IResponseProcessor;
  private errorHandler: IErrorHandler;
  private logger: ILogger;

  // 定时器引用
  private timerId: NodeJS.Timeout | null = null;

  // 运行状态标志
  private isPolling: boolean = false;

  // 防止重叠调用的标志
  private isExecuting: boolean = false;

  // 回调函数
  private responseCallbacks: ResponseCallback[] = [];
  private errorCallbacks: ErrorCallback[] = [];

  /**
   * 构造函数
   * @param apiClient API客户端
   * @param responseProcessor 响应处理器
   * @param errorHandler 错误处理器
   * @param logger 日志记录器
   */
  constructor(
    apiClient: IAPIClient,
    responseProcessor: IResponseProcessor,
    errorHandler: IErrorHandler,
    logger: ILogger
  ) {
    this.apiClient = apiClient;
    this.responseProcessor = responseProcessor;
    this.errorHandler = errorHandler;
    this.logger = logger;
  }

  /**
   * 执行单次轮询
   * 验证需求: 1.4, 6.5, 7.2, 7.3
   */
  async executePoll(): Promise<void> {
    // 防止重叠调用
    if (this.isExecuting) {
      this.logger.warn('上一次轮询尚未完成，跳过本次轮询');
      return;
    }

    this.isExecuting = true;
    const startTime = Date.now();

    try {
      this.logger.debug('开始执行轮询', { timestamp: new Date() });

      // 调用API（APIClient已经处理响应并返回TempMailResponse）
      const data = await this.apiClient.createInbox({
        captcha: 'skip',
        domain: null,
      });

      // 添加调试日志查看返回的数据
      this.logger.debug('API返回的数据', { data });

      // 验证数据
      if (!this.responseProcessor.validate(data)) {
        this.logger.error('数据验证失败', undefined, { data });
        throw new Error('响应数据验证失败');
      }

      // 计算耗时
      const duration = Date.now() - startTime;
      this.logger.info('轮询成功', {
        email: data.email,
        duration: `${duration}ms`,
        timestamp: new Date(),
      });

      // 触发响应回调
      this.triggerResponseCallbacks(data);

      // 重置错误计数器
      this.errorHandler.resetFailures();
    } catch (error) {
      const duration = Date.now() - startTime;
      this.logger.error('轮询失败', error as Error, {
        duration: `${duration}ms`,
        timestamp: new Date(),
      });

      // 处理错误
      this.handleError(error as Error);
    } finally {
      this.isExecuting = false;
    }
  }

  /**
   * 启动定时轮询
   * @param interval 轮询间隔（毫秒）
   * 验证需求: 2.1, 2.2, 2.3, 8.3
   */
  startPolling(interval: number): void {
    if (this.isPolling) {
      this.logger.warn('轮询已在运行中，无法重复启动');
      return;
    }

    this.isPolling = true;
    this.logger.info('启动轮询', { interval: `${interval}ms` });

    // 立即执行第一次轮询
    this.executePoll().catch((error) => {
      this.logger.error('首次轮询执行失败', error);
    });

    // 设置定时轮询
    this.timerId = setInterval(() => {
      this.executePoll().catch((error) => {
        this.logger.error('定时轮询执行失败', error);
      });
    }, interval);
  }

  /**
   * 停止轮询
   * 验证需求: 3.5, 7.5, 8.1
   */
  stopPolling(): void {
    if (!this.isPolling) {
      this.logger.warn('轮询未运行，无需停止');
      return;
    }

    this.logger.info('停止轮询');

    // 清除定时器
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }

    this.isPolling = false;
  }

  /**
   * 注册响应回调函数
   * @param callback 响应回调
   */
  onResponse(callback: ResponseCallback): void {
    this.responseCallbacks.push(callback);
  }

  /**
   * 注册错误回调函数
   * @param callback 错误回调
   */
  onError(callback: ErrorCallback): void {
    this.errorCallbacks.push(callback);
  }

  /**
   * 触发响应回调
   * @param data 响应数据
   */
  private triggerResponseCallbacks(data: TempMailResponse): void {
    for (const callback of this.responseCallbacks) {
      try {
        callback(data);
      } catch (error) {
        this.logger.error('响应回调执行失败', error as Error);
      }
    }
  }

  /**
   * 处理错误
   * @param error 错误对象
   * 验证需求: 5.1, 5.2, 5.3, 7.4
   */
  private handleError(error: Error): void {
    // 使用错误处理器处理错误
    this.errorHandler.handleError(error, {
      operation: 'executePoll',
      timestamp: new Date(),
      attemptNumber: this.errorHandler.getConsecutiveFailures() + 1,
    });

    // 触发错误回调
    this.triggerErrorCallbacks(error);
  }

  /**
   * 触发错误回调
   * @param error 错误对象
   */
  private triggerErrorCallbacks(error: Error): void {
    for (const callback of this.errorCallbacks) {
      try {
        callback(error);
      } catch (err) {
        this.logger.error('错误回调执行失败', err as Error);
      }
    }
  }

  /**
   * 优雅关闭
   * 等待当前请求完成并清理资源
   * 验证需求: 8.4
   */
  async shutdown(): Promise<void> {
    this.logger.info('开始优雅关闭');

    // 停止轮询
    this.stopPolling();

    // 等待当前执行完成
    while (this.isExecuting) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    this.logger.info('优雅关闭完成');
  }
}
