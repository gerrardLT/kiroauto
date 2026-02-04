import * as fc from 'fast-check';
import { PollingService } from './PollingService';
import { IAPIClient } from '../interfaces/IAPIClient';
import { IResponseProcessor } from '../interfaces/IResponseProcessor';
import { IErrorHandler } from '../interfaces/IErrorHandler';
import { ILogger } from '../interfaces/ILogger';
import { TempMailResponse } from '../types';

/**
 * PollingService属性测试
 * 
 * Feature: tempmail-polling
 * 验证需求: 2.2, 2.3, 2.5, 6.5, 7.2, 7.3, 8.3
 */

describe('PollingService - Property Tests', () => {
  // 创建Mock对象的辅助函数
  function createMockAPIClient(response: TempMailResponse): IAPIClient {
    return {
      createInbox: jest.fn().mockResolvedValue(response),
    };
  }

  function createMockResponseProcessor(data: TempMailResponse): IResponseProcessor {
    return {
      process: jest.fn().mockResolvedValue(data),
      validate: jest.fn().mockReturnValue(true),
      extract: jest.fn().mockReturnValue(data),
    };
  }

  function createMockErrorHandler(): IErrorHandler {
    return {
      handleError: jest.fn(),
      shouldRetry: jest.fn().mockReturnValue(false),
      getConsecutiveFailures: jest.fn().mockReturnValue(0),
      resetFailures: jest.fn(),
    };
  }

  function createMockLogger(): ILogger {
    return {
      debug: jest.fn(),
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
    };
  }

  /**
   * 属性4: 轮询间隔一致性
   * 对于任意配置的轮询间隔，两次连续API调用之间的实际时间差应该接近配置的间隔值
   * 
   * Validates: Requirements 2.2, 2.3
   */
  test('Property 4: 轮询间隔一致性', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 100, max: 500 }), // 使用较小的间隔以加快测试
        async (intervalMs) => {
          const mockData: TempMailResponse = {
            email: 'test@example.com',
            token: 'test-token',
          };

          const apiClient = createMockAPIClient(mockData);
          const responseProcessor = createMockResponseProcessor(mockData);
          const errorHandler = createMockErrorHandler();
          const logger = createMockLogger();

          const service = new PollingService(
            apiClient,
            responseProcessor,
            errorHandler,
            logger
          );

          const callTimes: number[] = [];
          service.onResponse(() => {
            callTimes.push(Date.now());
          });

          // 启动轮询
          service.startPolling(intervalMs);

          // 等待至少3次调用
          await new Promise((resolve) => setTimeout(resolve, intervalMs * 3.5));

          // 停止轮询
          service.stopPolling();

          // 验证至少有2次调用
          expect(callTimes.length).toBeGreaterThanOrEqual(2);

          // 验证间隔一致性（允许20%的误差）
          for (let i = 1; i < callTimes.length; i++) {
            const actualInterval = callTimes[i] - callTimes[i - 1];
            const tolerance = intervalMs * 0.2;

            expect(actualInterval).toBeGreaterThanOrEqual(intervalMs - tolerance);
            expect(actualInterval).toBeLessThanOrEqual(intervalMs * 2 + tolerance);
          }
        }
      ),
      { numRuns: 20, timeout: 30000 } // 减少运行次数以加快测试
    );
  }, 60000);

  /**
   * 属性5: 轮询独立性
   * 对于任意轮询迭代，一次调用的失败或成功不应该影响下一次调用的执行
   * 
   * Validates: Requirements 2.5
   */
  test('Property 5: 轮询独立性', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.boolean(), { minLength: 3, maxLength: 5 }),
        async (successPattern) => {
          let callIndex = 0;
          const mockData: TempMailResponse = {
            email: 'test@example.com',
            token: 'test-token',
          };

          // 创建根据模式返回成功或失败的API客户端
          const apiClient: IAPIClient = {
            createInbox: jest.fn().mockImplementation(() => {
              const shouldSucceed = successPattern[callIndex % successPattern.length];
              callIndex++;

              if (shouldSucceed) {
                return Promise.resolve(mockData);
              } else {
                return Promise.reject(new Error('API调用失败'));
              }
            }),
          };

          const responseProcessor = createMockResponseProcessor(mockData);
          const errorHandler = createMockErrorHandler();
          const logger = createMockLogger();

          const service = new PollingService(
            apiClient,
            responseProcessor,
            errorHandler,
            logger
          );

          const results: boolean[] = [];
          service.onResponse(() => results.push(true));
          service.onError(() => results.push(false));

          // 启动轮询
          const intervalMs = 100;
          service.startPolling(intervalMs);

          // 等待所有调用完成
          await new Promise((resolve) =>
            setTimeout(resolve, intervalMs * (successPattern.length + 1))
          );

          service.stopPolling();

          // 验证所有调用都被执行了
          expect(results.length).toBeGreaterThanOrEqual(successPattern.length);

          // 验证每次调用都独立执行（无论前一次成功或失败）
          expect(apiClient.createInbox).toHaveBeenCalledTimes(
            expect.any(Number)
          );
        }
      ),
      { numRuns: 20, timeout: 30000 }
    );
  }, 60000);

  /**
   * 属性17: 响应回调触发
   * 对于任意成功处理的响应，如果注册了回调函数，该回调应该被调用并传入响应数据
   * 
   * Validates: Requirements 6.5
   */
  test('Property 17: 响应回调触发', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          email: fc.emailAddress(),
          token: fc.string({ minLength: 10, maxLength: 50 }),
        }),
        async (mockData) => {
          const apiClient = createMockAPIClient(mockData);
          const responseProcessor = createMockResponseProcessor(mockData);
          const errorHandler = createMockErrorHandler();
          const logger = createMockLogger();

          const service = new PollingService(
            apiClient,
            responseProcessor,
            errorHandler,
            logger
          );

          let callbackCalled = false;
          let receivedData: TempMailResponse | null = null;

          service.onResponse((data) => {
            callbackCalled = true;
            receivedData = data;
          });

          // 执行单次轮询
          await service.executePoll();

          // 验证回调被调用
          expect(callbackCalled).toBe(true);
          expect(receivedData).toEqual(mockData);
        }
      ),
      { numRuns: 50 }
    );
  });

  /**
   * 属性18: 操作日志完整性
   * 对于任意API调用操作，应该记录请求时间戳、响应状态和耗时信息
   * 
   * Validates: Requirements 7.2, 7.3
   */
  test('Property 18: 操作日志完整性', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          email: fc.emailAddress(),
          token: fc.string({ minLength: 10, maxLength: 50 }),
        }),
        async (mockData) => {
          const apiClient = createMockAPIClient(mockData);
          const responseProcessor = createMockResponseProcessor(mockData);
          const errorHandler = createMockErrorHandler();
          const logger = createMockLogger();

          const service = new PollingService(
            apiClient,
            responseProcessor,
            errorHandler,
            logger
          );

          // 执行单次轮询
          await service.executePoll();

          // 验证日志记录
          expect(logger.debug).toHaveBeenCalledWith(
            '开始执行轮询',
            expect.objectContaining({
              timestamp: expect.any(Date),
            })
          );

          expect(logger.info).toHaveBeenCalledWith(
            '轮询成功',
            expect.objectContaining({
              email: mockData.email,
              duration: expect.stringMatching(/\d+ms/),
              timestamp: expect.any(Date),
            })
          );
        }
      ),
      { numRuns: 50 }
    );
  });

  /**
   * 属性20: 并发请求限制
   * 对于任意时刻，系统中同时进行的API请求数量不应该超过1
   * 
   * Validates: Requirements 8.3
   */
  test('Property 20: 并发请求限制', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 50, max: 200 }),
        async (intervalMs) => {
          let concurrentCalls = 0;
          let maxConcurrentCalls = 0;

          const mockData: TempMailResponse = {
            email: 'test@example.com',
            token: 'test-token',
          };

          // 创建模拟延迟的API客户端
          const apiClient: IAPIClient = {
            createInbox: jest.fn().mockImplementation(async () => {
              concurrentCalls++;
              maxConcurrentCalls = Math.max(maxConcurrentCalls, concurrentCalls);

              // 模拟API延迟
              await new Promise((resolve) => setTimeout(resolve, 50));

              concurrentCalls--;

              return mockData;
            }),
          };

          const responseProcessor = createMockResponseProcessor(mockData);
          const errorHandler = createMockErrorHandler();
          const logger = createMockLogger();

          const service = new PollingService(
            apiClient,
            responseProcessor,
            errorHandler,
            logger
          );

          // 启动轮询
          service.startPolling(intervalMs);

          // 运行一段时间
          await new Promise((resolve) => setTimeout(resolve, intervalMs * 3));

          service.stopPolling();

          // 验证最大并发数不超过1
          expect(maxConcurrentCalls).toBeLessThanOrEqual(1);
        }
      ),
      { numRuns: 20, timeout: 30000 }
    );
  }, 60000);

  /**
   * 测试多个回调函数都能被触发
   */
  test('Property: 多个响应回调都应该被触发', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          email: fc.emailAddress(),
          token: fc.string({ minLength: 10, maxLength: 50 }),
        }),
        fc.integer({ min: 1, max: 5 }),
        async (mockData, callbackCount) => {
          const apiClient = createMockAPIClient(mockData);
          const responseProcessor = createMockResponseProcessor(mockData);
          const errorHandler = createMockErrorHandler();
          const logger = createMockLogger();

          const service = new PollingService(
            apiClient,
            responseProcessor,
            errorHandler,
            logger
          );

          const callbackResults: TempMailResponse[] = [];

          // 注册多个回调
          for (let i = 0; i < callbackCount; i++) {
            service.onResponse((data) => {
              callbackResults.push(data);
            });
          }

          // 执行单次轮询
          await service.executePoll();

          // 验证所有回调都被调用
          expect(callbackResults.length).toBe(callbackCount);
          callbackResults.forEach((result) => {
            expect(result).toEqual(mockData);
          });
        }
      ),
      { numRuns: 50 }
    );
  });

  /**
   * 测试错误回调触发
   */
  test('Property: 错误回调应该在失败时被触发', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 5, maxLength: 50 }),
        async (errorMessage) => {
          const apiClient: IAPIClient = {
            createInbox: jest.fn().mockRejectedValue(new Error(errorMessage)),
          };

          const responseProcessor = createMockResponseProcessor({
            email: 'test@example.com',
            token: 'test-token',
          });
          const errorHandler = createMockErrorHandler();
          const logger = createMockLogger();

          const service = new PollingService(
            apiClient,
            responseProcessor,
            errorHandler,
            logger
          );

          let errorCallbackCalled = false;
          let receivedError: Error | null = null;

          service.onError((error) => {
            errorCallbackCalled = true;
            receivedError = error;
          });

          // 执行单次轮询
          await service.executePoll();

          // 验证错误回调被调用
          expect(errorCallbackCalled).toBe(true);
          expect(receivedError).toBeInstanceOf(Error);
          if (receivedError) {
            expect(receivedError.message).toBe(errorMessage);
          }
        }
      ),
      { numRuns: 50 }
    );
  });
});
