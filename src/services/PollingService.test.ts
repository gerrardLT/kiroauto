import { PollingService } from './PollingService';
import { IAPIClient } from '../interfaces/IAPIClient';
import { IResponseProcessor } from '../interfaces/IResponseProcessor';
import { IErrorHandler } from '../interfaces/IErrorHandler';
import { ILogger } from '../interfaces/ILogger';
import { TempMailResponse } from '../types';

/**
 * PollingService单元测试
 * 
 * 验证需求: 2.1, 2.2, 2.5, 6.5
 */

describe('PollingService', () => {
  let mockAPIClient: jest.Mocked<IAPIClient>;
  let mockResponseProcessor: jest.Mocked<IResponseProcessor>;
  let mockErrorHandler: jest.Mocked<IErrorHandler>;
  let mockLogger: jest.Mocked<ILogger>;
  let service: PollingService;

  const mockResponse: TempMailResponse = {
    email: 'test@tempmail.lol',
    token: 'test-token-123',
  };

  beforeEach(() => {
    // 创建Mock对象
    mockAPIClient = {
      createInbox: jest.fn().mockResolvedValue(mockResponse),
    };

    mockResponseProcessor = {
      process: jest.fn().mockResolvedValue(mockResponse),
      validate: jest.fn().mockReturnValue(true),
      extract: jest.fn().mockReturnValue(mockResponse),
    };

    mockErrorHandler = {
      handleError: jest.fn(),
      shouldRetry: jest.fn().mockReturnValue(false),
      getConsecutiveFailures: jest.fn().mockReturnValue(0),
      resetFailures: jest.fn(),
    };

    mockLogger = {
      debug: jest.fn(),
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
    };

    service = new PollingService(
      mockAPIClient,
      mockResponseProcessor,
      mockErrorHandler,
      mockLogger
    );

    // 使用fake timers
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  describe('executePoll', () => {
    /**
     * 测试成功的轮询执行
     * 验证需求: 2.1, 6.5
     */
    test('应该成功执行单次轮询', async () => {
      await service.executePoll();

      // 验证API被调用
      expect(mockAPIClient.createInbox).toHaveBeenCalledWith({
        captcha: null,
        domain: null,
      });

      // 验证数据被验证
      expect(mockResponseProcessor.validate).toHaveBeenCalledWith(mockResponse);

      // 验证日志记录
      expect(mockLogger.debug).toHaveBeenCalledWith(
        '开始执行轮询',
        expect.any(Object)
      );
      expect(mockLogger.info).toHaveBeenCalledWith(
        '轮询成功',
        expect.objectContaining({
          email: mockResponse.email,
        })
      );

      // 验证错误计数器被重置
      expect(mockErrorHandler.resetFailures).toHaveBeenCalled();
    });

    /**
     * 测试轮询失败的情况
     * 验证需求: 5.1, 5.2
     */
    test('应该正确处理轮询失败', async () => {
      const error = new Error('API调用失败');
      mockAPIClient.createInbox = jest.fn().mockRejectedValue(error);

      await service.executePoll();

      // 验证错误被记录
      expect(mockLogger.error).toHaveBeenCalledWith(
        '轮询失败',
        error,
        expect.any(Object)
      );

      // 验证错误处理器被调用
      expect(mockErrorHandler.handleError).toHaveBeenCalledWith(
        error,
        expect.objectContaining({
          operation: 'executePoll',
        })
      );
    });

    /**
     * 测试防止重叠调用
     * 验证需求: 8.3
     */
    test('应该防止重叠调用', async () => {
      // 创建一个延迟的API调用
      let resolvePromise: () => void;
      const delayedPromise = new Promise<TempMailResponse>((resolve) => {
        resolvePromise = () => resolve(mockResponse);
      });

      mockAPIClient.createInbox = jest.fn().mockReturnValue(delayedPromise);

      // 启动第一次调用（不等待完成）
      const firstCall = service.executePoll();

      // 立即启动第二次调用
      await service.executePoll();

      // 验证警告日志
      expect(mockLogger.warn).toHaveBeenCalledWith(
        '上一次轮询尚未完成，跳过本次轮询'
      );

      // 完成第一次调用
      resolvePromise!();
      await firstCall;

      // 验证API只被调用一次
      expect(mockAPIClient.createInbox).toHaveBeenCalledTimes(1);
    });

    /**
     * 测试响应回调触发
     * 验证需求: 6.5
     */
    test('应该触发响应回调', async () => {
      const callback = jest.fn();
      service.onResponse(callback);

      await service.executePoll();

      expect(callback).toHaveBeenCalledWith(mockResponse);
    });

    /**
     * 测试错误回调触发
     * 验证需求: 5.1
     */
    test('应该触发错误回调', async () => {
      const error = new Error('测试错误');
      mockAPIClient.createInbox = jest.fn().mockRejectedValue(error);

      const errorCallback = jest.fn();
      service.onError(errorCallback);

      await service.executePoll();

      expect(errorCallback).toHaveBeenCalledWith(error);
    });
  });

  describe('startPolling', () => {
    /**
     * 测试立即执行首次调用
     * 验证需求: 2.1
     */
    test('应该立即执行第一次轮询', async () => {
      service.startPolling(1000);

      // 等待异步操作完成
      await Promise.resolve();

      expect(mockAPIClient.createInbox).toHaveBeenCalledTimes(1);
    });

    /**
     * 测试定时轮询机制
     * 验证需求: 2.2, 2.3
     */
    test('应该按照指定间隔定时轮询', async () => {
      const interval = 1000;
      service.startPolling(interval);

      // 等待首次调用完成
      await Promise.resolve();
      expect(mockAPIClient.createInbox).toHaveBeenCalledTimes(1);

      // 前进时间到第一个间隔
      jest.advanceTimersByTime(interval);
      await Promise.resolve();
      expect(mockAPIClient.createInbox).toHaveBeenCalledTimes(2);

      // 前进时间到第二个间隔
      jest.advanceTimersByTime(interval);
      await Promise.resolve();
      expect(mockAPIClient.createInbox).toHaveBeenCalledTimes(3);
    });

    /**
     * 测试防止重复启动
     * 验证需求: 3.3
     */
    test('应该拒绝重复启动', async () => {
      service.startPolling(1000);
      await Promise.resolve();

      // 尝试再次启动
      service.startPolling(1000);

      expect(mockLogger.warn).toHaveBeenCalledWith(
        '轮询已在运行中，无法重复启动'
      );
    });

    /**
     * 测试启动日志
     * 验证需求: 7.1
     */
    test('应该记录启动日志', () => {
      const interval = 1000;
      service.startPolling(interval);

      expect(mockLogger.info).toHaveBeenCalledWith(
        '启动轮询',
        expect.objectContaining({
          interval: `${interval}ms`,
        })
      );
    });
  });

  describe('stopPolling', () => {
    /**
     * 测试停止轮询
     * 验证需求: 3.5
     */
    test('应该停止正在运行的轮询', async () => {
      service.startPolling(1000);
      await Promise.resolve();

      service.stopPolling();

      // 验证停止日志
      expect(mockLogger.info).toHaveBeenCalledWith('停止轮询');

      // 前进时间，验证不再有新的调用
      const callCountBeforeStop = mockAPIClient.createInbox.mock.calls.length;
      jest.advanceTimersByTime(5000);
      await Promise.resolve();

      expect(mockAPIClient.createInbox).toHaveBeenCalledTimes(
        callCountBeforeStop
      );
    });

    /**
     * 测试未运行时停止
     * 验证需求: 3.4
     */
    test('应该拒绝停止未运行的轮询', () => {
      service.stopPolling();

      expect(mockLogger.warn).toHaveBeenCalledWith(
        '轮询未运行，无需停止'
      );
    });

    /**
     * 测试停止后资源清理
     * 验证需求: 8.1
     */
    test('应该清理定时器资源', async () => {
      service.startPolling(1000);
      await Promise.resolve();

      service.stopPolling();

      // 验证定时器被清除
      expect(jest.getTimerCount()).toBe(0);
    });
  });

  describe('回调管理', () => {
    /**
     * 测试注册多个响应回调
     */
    test('应该支持注册多个响应回调', async () => {
      const callback1 = jest.fn();
      const callback2 = jest.fn();
      const callback3 = jest.fn();

      service.onResponse(callback1);
      service.onResponse(callback2);
      service.onResponse(callback3);

      await service.executePoll();

      expect(callback1).toHaveBeenCalledWith(mockResponse);
      expect(callback2).toHaveBeenCalledWith(mockResponse);
      expect(callback3).toHaveBeenCalledWith(mockResponse);
    });

    /**
     * 测试注册多个错误回调
     */
    test('应该支持注册多个错误回调', async () => {
      const error = new Error('测试错误');
      mockAPIClient.createInbox = jest.fn().mockRejectedValue(error);

      const errorCallback1 = jest.fn();
      const errorCallback2 = jest.fn();

      service.onError(errorCallback1);
      service.onError(errorCallback2);

      await service.executePoll();

      expect(errorCallback1).toHaveBeenCalledWith(error);
      expect(errorCallback2).toHaveBeenCalledWith(error);
    });

    /**
     * 测试回调异常不影响其他回调
     */
    test('回调异常不应该影响其他回调的执行', async () => {
      const callback1 = jest.fn().mockImplementation(() => {
        throw new Error('回调1异常');
      });
      const callback2 = jest.fn();

      service.onResponse(callback1);
      service.onResponse(callback2);

      await service.executePoll();

      // 验证两个回调都被调用
      expect(callback1).toHaveBeenCalled();
      expect(callback2).toHaveBeenCalled();

      // 验证异常被记录
      expect(mockLogger.error).toHaveBeenCalledWith(
        '响应回调执行失败',
        expect.any(Error)
      );
    });
  });

  describe('错误后继续轮询', () => {
    /**
     * 测试错误后继续轮询
     * 验证需求: 2.5, 5.2
     */
    test('单次失败后应该继续下一次轮询', async () => {
      // 第一次调用失败
      mockAPIClient.createInbox = jest
        .fn()
        .mockRejectedValueOnce(new Error('第一次失败'))
        .mockResolvedValue(mockResponse);

      service.startPolling(1000);
      await Promise.resolve();

      // 第一次调用应该失败
      expect(mockAPIClient.createInbox).toHaveBeenCalledTimes(1);

      // 前进时间到下一个间隔
      jest.advanceTimersByTime(1000);
      await Promise.resolve();

      // 第二次调用应该成功
      expect(mockAPIClient.createInbox).toHaveBeenCalledTimes(2);
      expect(mockResponseProcessor.validate).toHaveBeenCalled();
    });
  });

  describe('shutdown', () => {
    /**
     * 测试优雅关闭
     * 验证需求: 8.4
     */
    test('应该优雅地关闭服务', async () => {
      service.startPolling(1000);
      await Promise.resolve();

      await service.shutdown();

      expect(mockLogger.info).toHaveBeenCalledWith('开始优雅关闭');
      expect(mockLogger.info).toHaveBeenCalledWith('优雅关闭完成');

      // 验证轮询已停止
      const callCountBeforeShutdown =
        mockAPIClient.createInbox.mock.calls.length;
      jest.advanceTimersByTime(5000);
      await Promise.resolve();

      expect(mockAPIClient.createInbox).toHaveBeenCalledTimes(
        callCountBeforeShutdown
      );
    });

    /**
     * 测试等待当前请求完成
     * 验证需求: 8.4
     */
    test('应该等待当前请求完成后再关闭', async () => {
      // 使用真实定时器以便测试异步等待
      jest.useRealTimers();

      let resolvePromise: () => void;
      const delayedPromise = new Promise<TempMailResponse>((resolve) => {
        resolvePromise = () => resolve(mockResponse);
      });

      mockAPIClient.createInbox = jest.fn().mockReturnValue(delayedPromise);

      // 启动轮询
      service.startPolling(1000);
      await Promise.resolve();

      // 开始关闭（不等待）
      const shutdownPromise = service.shutdown();

      // 此时关闭应该还在等待
      await new Promise((resolve) => setTimeout(resolve, 50));

      // 完成请求
      resolvePromise!();

      // 等待关闭完成
      await shutdownPromise;

      expect(mockLogger.info).toHaveBeenCalledWith('优雅关闭完成');

      // 恢复fake timers
      jest.useFakeTimers();
    }, 5000);
  });
});
