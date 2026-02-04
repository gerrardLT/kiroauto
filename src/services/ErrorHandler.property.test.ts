import * as fc from 'fast-check';
import { ErrorHandler } from './ErrorHandler';
import { Logger } from '../utils/Logger';
import { NetworkError, HTTPError, ParseError } from '../errors';
import { ErrorContext, ErrorType, LogLevel } from '../types';

/**
 * ErrorHandler属性测试
 * 
 * 使用fast-check进行基于属性的测试,验证通用正确性属性
 * 
 * Feature: tempmail-polling
 */

describe('ErrorHandler - Property Tests', () => {
  let logger: Logger;

  beforeEach(() => {
    logger = new Logger(LogLevel.ERROR); // 使用ERROR级别减少测试输出
  });

  /**
   * 属性11: 错误日志记录
   * 对于任意发生的错误,错误处理器应该记录包含错误类型、消息、时间戳和上下文的日志条目
   * 
   * 验证需求: 5.1, 5.3
   */
  describe('Property 11: 错误日志记录', () => {
    test('所有错误都应该被记录', () => {
      const loggerSpy = jest.spyOn(logger, 'warn');
      const loggerErrorSpy = jest.spyOn(logger, 'error');

      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 100 }), // 错误消息
          fc.string({ minLength: 1, maxLength: 50 }), // 操作名称
          fc.integer({ min: 1, max: 100 }), // 尝试次数
          (errorMessage, operation, attemptNumber) => {
            const handler = new ErrorHandler(logger, 10);
            const error = new Error(errorMessage);
            const context: ErrorContext = {
              operation,
              timestamp: new Date(),
              attemptNumber,
            };

            handler.handleError(error, context);

            // 验证日志被调用(warn或error)
            const totalCalls = loggerSpy.mock.calls.length + loggerErrorSpy.mock.calls.length;
            expect(totalCalls).toBeGreaterThan(0);

            loggerSpy.mockClear();
            loggerErrorSpy.mockClear();
          }
        ),
        { numRuns: 50 }
      );
    });

    test('错误日志应该包含上下文信息', () => {
      const loggerSpy = jest.spyOn(logger, 'warn');
      const loggerErrorSpy = jest.spyOn(logger, 'error');

      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 50 }),
          fc.integer({ min: 1, max: 10 }),
          (operation, attemptNumber) => {
            const handler = new ErrorHandler(logger, 10);
            const error = new NetworkError('测试错误');
            const context: ErrorContext = {
              operation,
              timestamp: new Date(),
              attemptNumber,
            };

            handler.handleError(error, context);

            // 检查日志调用的参数
            const allCalls = [...loggerSpy.mock.calls, ...loggerErrorSpy.mock.calls];
            expect(allCalls.length).toBeGreaterThan(0);

            // 验证日志包含操作和尝试次数信息
            const hasContextInfo = allCalls.some((call) => {
              const metadata = call[1] || call[2];
              return metadata && metadata.operation === operation && metadata.attemptNumber === attemptNumber;
            });
            expect(hasContextInfo).toBe(true);

            loggerSpy.mockClear();
            loggerErrorSpy.mockClear();
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  /**
   * 属性12: 错误后继续轮询
   * 对于任意非致命错误(网络错误、HTTP错误),轮询应该继续执行,不应该停止
   * 
   * 验证需求: 5.2
   */
  describe('Property 12: 错误后继续轮询', () => {
    test('非致命错误不应该要求立即重试', () => {
      fc.assert(
        fc.property(
          fc.oneof(
            fc.constant(new NetworkError('网络错误')),
            fc.constant(new HTTPError('HTTP错误', 500)),
            fc.constant(new ParseError('解析错误'))
          ),
          (error) => {
            const handler = new ErrorHandler(logger, 10);
            
            // shouldRetry应该返回false,表示不立即重试,等待下一次轮询周期
            expect(handler.shouldRetry(error)).toBe(false);
          }
        ),
        { numRuns: 50 }
      );
    });

    test('处理错误不应该抛出异常', () => {
      fc.assert(
        fc.property(
          fc.oneof(
            fc.constant(new NetworkError('网络错误')),
            fc.constant(new HTTPError('HTTP错误', 404)),
            fc.constant(new ParseError('解析错误')),
            fc.constant(new Error('未知错误'))
          ),
          fc.string({ minLength: 1, maxLength: 50 }),
          (error, operation) => {
            const handler = new ErrorHandler(logger, 10);
            const context: ErrorContext = {
              operation,
              timestamp: new Date(),
              attemptNumber: 1,
            };

            // handleError不应该抛出异常
            expect(() => handler.handleError(error, context)).not.toThrow();
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  /**
   * 属性13: 连续失败告警
   * 对于任意连续失败序列,当失败次数达到配置的阈值时,应该触发告警通知
   * 
   * 验证需求: 5.4
   */
  describe('Property 13: 连续失败告警', () => {
    test('达到阈值时应该触发告警', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 20 }), // 阈值
          (threshold) => {
            const loggerErrorSpy = jest.spyOn(logger, 'error');
            const handler = new ErrorHandler(logger, threshold);
            const error = new NetworkError('测试错误');

            // 触发threshold次错误
            for (let i = 0; i < threshold; i++) {
              const context: ErrorContext = {
                operation: 'test',
                timestamp: new Date(),
                attemptNumber: i + 1,
              };
              handler.handleError(error, context);
            }

            // 验证连续失败次数
            expect(handler.getConsecutiveFailures()).toBe(threshold);

            // 验证告警被触发(检查error日志中是否包含"告警"关键字)
            const alertCalls = loggerErrorSpy.mock.calls.filter((call) => {
              const message = call[0];
              return typeof message === 'string' && message.includes('告警');
            });
            expect(alertCalls.length).toBeGreaterThan(0);

            loggerErrorSpy.mockClear();
          }
        ),
        { numRuns: 30 }
      );
    });

    test('未达到阈值时不应该触发告警', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 5, max: 20 }),
          fc.integer({ min: 1, max: 4 }),
          (threshold, failureCount) => {
            fc.pre(failureCount < threshold);

            const loggerErrorSpy = jest.spyOn(logger, 'error');
            const handler = new ErrorHandler(logger, threshold);
            const error = new NetworkError('测试错误');

            // 触发failureCount次错误(少于阈值)
            for (let i = 0; i < failureCount; i++) {
              const context: ErrorContext = {
                operation: 'test',
                timestamp: new Date(),
                attemptNumber: i + 1,
              };
              handler.handleError(error, context);
            }

            // 验证连续失败次数
            expect(handler.getConsecutiveFailures()).toBe(failureCount);

            // 验证没有告警(检查error日志中不应该包含"告警"关键字)
            const alertCalls = loggerErrorSpy.mock.calls.filter((call) => {
              const message = call[0];
              return typeof message === 'string' && message.includes('告警');
            });
            expect(alertCalls.length).toBe(0);

            loggerErrorSpy.mockClear();
          }
        ),
        { numRuns: 30 }
      );
    });

    test('重置后计数应该归零', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 10 }),
          (failureCount) => {
            const handler = new ErrorHandler(logger, 20);
            const error = new NetworkError('测试错误');

            // 触发一些错误
            for (let i = 0; i < failureCount; i++) {
              const context: ErrorContext = {
                operation: 'test',
                timestamp: new Date(),
                attemptNumber: i + 1,
              };
              handler.handleError(error, context);
            }

            expect(handler.getConsecutiveFailures()).toBe(failureCount);

            // 重置
            handler.resetFailures();

            // 验证计数归零
            expect(handler.getConsecutiveFailures()).toBe(0);
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  /**
   * 属性14: 错误类型分类
   * 对于任意错误,应该被正确分类为网络错误、HTTP错误、解析错误或配置错误之一
   * 
   * 验证需求: 5.6
   */
  describe('Property 14: 错误类型分类', () => {
    test('NetworkError应该被分类为NETWORK', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 100 }),
          (message) => {
            const loggerWarnSpy = jest.spyOn(logger, 'warn');
            const handler = new ErrorHandler(logger, 10);
            const error = new NetworkError(message);
            const context: ErrorContext = {
              operation: 'test',
              timestamp: new Date(),
              attemptNumber: 1,
            };

            handler.handleError(error, context);

            // 验证日志中包含NETWORK类型
            const networkCalls = loggerWarnSpy.mock.calls.filter((call) => {
              const metadata = call[1];
              return metadata && metadata.errorType === ErrorType.NETWORK;
            });
            expect(networkCalls.length).toBeGreaterThan(0);

            loggerWarnSpy.mockClear();
          }
        ),
        { numRuns: 30 }
      );
    });

    test('HTTPError应该被分类为HTTP', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 400, max: 599 }),
          (statusCode) => {
            const loggerWarnSpy = jest.spyOn(logger, 'warn');
            const loggerErrorSpy = jest.spyOn(logger, 'error');
            const handler = new ErrorHandler(logger, 10);
            const error = new HTTPError('HTTP错误', statusCode);
            const context: ErrorContext = {
              operation: 'test',
              timestamp: new Date(),
              attemptNumber: 1,
            };

            handler.handleError(error, context);

            // 验证日志中包含HTTP类型
            const allCalls = [...loggerWarnSpy.mock.calls, ...loggerErrorSpy.mock.calls];
            const httpCalls = allCalls.filter((call) => {
              const metadata = call[1] || call[2];
              return metadata && metadata.errorType === ErrorType.HTTP;
            });
            expect(httpCalls.length).toBeGreaterThan(0);

            loggerWarnSpy.mockClear();
            loggerErrorSpy.mockClear();
          }
        ),
        { numRuns: 30 }
      );
    });

    test('ParseError应该被分类为PARSE', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 100 }),
          (message) => {
            const loggerErrorSpy = jest.spyOn(logger, 'error');
            const handler = new ErrorHandler(logger, 10);
            const error = new ParseError(message);
            const context: ErrorContext = {
              operation: 'test',
              timestamp: new Date(),
              attemptNumber: 1,
            };

            handler.handleError(error, context);

            // 验证日志中包含PARSE类型
            const parseCalls = loggerErrorSpy.mock.calls.filter((call) => {
              const metadata = call[2];
              return metadata && metadata.errorType === ErrorType.PARSE;
            });
            expect(parseCalls.length).toBeGreaterThan(0);

            loggerErrorSpy.mockClear();
          }
        ),
        { numRuns: 30 }
      );
    });
  });
});
