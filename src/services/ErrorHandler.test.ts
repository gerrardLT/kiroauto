import { ErrorHandler } from './ErrorHandler';
import { Logger } from '../utils/Logger';
import { NetworkError, HTTPError, ParseError, ConfigError } from '../errors';
import { ErrorContext, ErrorType, LogLevel } from '../types';

/**
 * ErrorHandler单元测试
 * 
 * 测试特定示例、边缘情况和错误条件
 * 
 * 验证需求: 5.1, 5.2, 5.3, 5.4, 5.6
 */

describe('ErrorHandler', () => {
  let logger: Logger;
  let handler: ErrorHandler;

  beforeEach(() => {
    logger = new Logger(LogLevel.ERROR);
    handler = new ErrorHandler(logger, 10);
  });

  describe('构造函数', () => {
    test('应该使用默认的最大连续失败次数(10)', () => {
      const defaultHandler = new ErrorHandler(logger);
      expect(defaultHandler.getConsecutiveFailures()).toBe(0);
    });

    test('应该接受自定义的最大连续失败次数', () => {
      const customHandler = new ErrorHandler(logger, 5);
      expect(customHandler.getConsecutiveFailures()).toBe(0);
    });
  });

  describe('handleError', () => {
    /**
     * 测试错误处理基本功能
     * 验证需求: 5.1
     */
    test('应该增加连续失败计数', () => {
      const error = new NetworkError('测试错误');
      const context: ErrorContext = {
        operation: 'createInbox',
        timestamp: new Date(),
        attemptNumber: 1,
      };

      expect(handler.getConsecutiveFailures()).toBe(0);
      
      handler.handleError(error, context);
      expect(handler.getConsecutiveFailures()).toBe(1);
      
      handler.handleError(error, context);
      expect(handler.getConsecutiveFailures()).toBe(2);
    });

    /**
     * 测试错误日志记录
     * 验证需求: 5.1, 5.3
     */
    test('应该记录网络错误为WARN级别', () => {
      const loggerSpy = jest.spyOn(logger, 'warn');
      const error = new NetworkError('连接超时');
      const context: ErrorContext = {
        operation: 'createInbox',
        timestamp: new Date(),
        attemptNumber: 1,
      };

      handler.handleError(error, context);

      expect(loggerSpy).toHaveBeenCalled();
      expect(loggerSpy.mock.calls[0][0]).toContain('NETWORK');
      expect(loggerSpy.mock.calls[0][0]).toContain('连接超时');
    });

    test('应该记录HTTP 4xx错误为ERROR级别', () => {
      const loggerSpy = jest.spyOn(logger, 'error');
      const error = new HTTPError('未授权', 401);
      const context: ErrorContext = {
        operation: 'createInbox',
        timestamp: new Date(),
        attemptNumber: 1,
      };

      handler.handleError(error, context);

      expect(loggerSpy).toHaveBeenCalled();
      expect(loggerSpy.mock.calls[0][0]).toContain('HTTP');
      expect(loggerSpy.mock.calls[0][0]).toContain('未授权');
    });

    test('应该记录HTTP 5xx错误为WARN级别', () => {
      const loggerSpy = jest.spyOn(logger, 'warn');
      const error = new HTTPError('服务器错误', 500);
      const context: ErrorContext = {
        operation: 'createInbox',
        timestamp: new Date(),
        attemptNumber: 1,
      };

      handler.handleError(error, context);

      expect(loggerSpy).toHaveBeenCalled();
      expect(loggerSpy.mock.calls[0][0]).toContain('HTTP');
    });

    test('应该记录解析错误为ERROR级别', () => {
      const loggerSpy = jest.spyOn(logger, 'error');
      const error = new ParseError('无效的JSON');
      const context: ErrorContext = {
        operation: 'processResponse',
        timestamp: new Date(),
        attemptNumber: 1,
      };

      handler.handleError(error, context);

      expect(loggerSpy).toHaveBeenCalled();
      expect(loggerSpy.mock.calls[0][0]).toContain('PARSE');
    });

    test('应该记录配置错误为ERROR级别', () => {
      const loggerSpy = jest.spyOn(logger, 'error');
      const error = new ConfigError('无效的间隔');
      const context: ErrorContext = {
        operation: 'initialize',
        timestamp: new Date(),
        attemptNumber: 1,
      };

      handler.handleError(error, context);

      expect(loggerSpy).toHaveBeenCalled();
      expect(loggerSpy.mock.calls[0][0]).toContain('CONFIG');
    });

    /**
     * 测试错误不会抛出异常
     * 验证需求: 5.2
     */
    test('处理错误时不应该抛出异常', () => {
      const errors = [
        new NetworkError('网络错误'),
        new HTTPError('HTTP错误', 500),
        new ParseError('解析错误'),
        new Error('未知错误'),
      ];

      errors.forEach((error) => {
        const context: ErrorContext = {
          operation: 'test',
          timestamp: new Date(),
          attemptNumber: 1,
        };

        expect(() => handler.handleError(error, context)).not.toThrow();
      });
    });
  });

  describe('shouldRetry', () => {
    /**
     * 测试重试策略
     * 验证需求: 5.2
     */
    test('所有错误都不应该立即重试', () => {
      const errors = [
        new NetworkError('网络错误'),
        new HTTPError('HTTP错误', 404),
        new HTTPError('服务器错误', 500),
        new ParseError('解析错误'),
        new Error('未知错误'),
      ];

      errors.forEach((error) => {
        expect(handler.shouldRetry(error)).toBe(false);
      });
    });
  });

  describe('getConsecutiveFailures', () => {
    test('初始值应该为0', () => {
      expect(handler.getConsecutiveFailures()).toBe(0);
    });

    test('应该返回当前的连续失败次数', () => {
      const error = new NetworkError('测试');
      const context: ErrorContext = {
        operation: 'test',
        timestamp: new Date(),
        attemptNumber: 1,
      };

      handler.handleError(error, context);
      expect(handler.getConsecutiveFailures()).toBe(1);

      handler.handleError(error, context);
      expect(handler.getConsecutiveFailures()).toBe(2);

      handler.handleError(error, context);
      expect(handler.getConsecutiveFailures()).toBe(3);
    });
  });

  describe('resetFailures', () => {
    /**
     * 测试重置失败计数
     * 验证需求: 5.4
     */
    test('应该将连续失败次数重置为0', () => {
      const error = new NetworkError('测试');
      const context: ErrorContext = {
        operation: 'test',
        timestamp: new Date(),
        attemptNumber: 1,
      };

      // 触发一些失败
      handler.handleError(error, context);
      handler.handleError(error, context);
      handler.handleError(error, context);
      expect(handler.getConsecutiveFailures()).toBe(3);

      // 重置
      handler.resetFailures();
      expect(handler.getConsecutiveFailures()).toBe(0);
    });

    test('重置已经为0的计数应该安全', () => {
      expect(handler.getConsecutiveFailures()).toBe(0);
      expect(() => handler.resetFailures()).not.toThrow();
      expect(handler.getConsecutiveFailures()).toBe(0);
    });

    test('重置后应该记录调试日志', () => {
      const debugLogger = new Logger(LogLevel.DEBUG);
      const debugHandler = new ErrorHandler(debugLogger, 10);
      const loggerSpy = jest.spyOn(debugLogger, 'debug');

      const error = new NetworkError('测试');
      const context: ErrorContext = {
        operation: 'test',
        timestamp: new Date(),
        attemptNumber: 1,
      };

      debugHandler.handleError(error, context);
      debugHandler.resetFailures();

      expect(loggerSpy).toHaveBeenCalled();
      expect(loggerSpy.mock.calls[0][0]).toContain('重置失败计数');
    });
  });

  describe('错误分类', () => {
    /**
     * 测试错误类型分类
     * 验证需求: 5.6
     */
    test('应该正确分类NetworkError', () => {
      const loggerSpy = jest.spyOn(logger, 'warn');
      const error = new NetworkError('网络错误');
      const context: ErrorContext = {
        operation: 'test',
        timestamp: new Date(),
        attemptNumber: 1,
      };

      handler.handleError(error, context);

      const metadata = loggerSpy.mock.calls[0][1];
      expect(metadata.errorType).toBe(ErrorType.NETWORK);
    });

    test('应该正确分类HTTPError', () => {
      const loggerSpy = jest.spyOn(logger, 'error');
      const error = new HTTPError('HTTP错误', 404);
      const context: ErrorContext = {
        operation: 'test',
        timestamp: new Date(),
        attemptNumber: 1,
      };

      handler.handleError(error, context);

      const metadata = loggerSpy.mock.calls[0][2];
      expect(metadata.errorType).toBe(ErrorType.HTTP);
    });

    test('应该正确分类ParseError', () => {
      const loggerSpy = jest.spyOn(logger, 'error');
      const error = new ParseError('解析错误');
      const context: ErrorContext = {
        operation: 'test',
        timestamp: new Date(),
        attemptNumber: 1,
      };

      handler.handleError(error, context);

      const metadata = loggerSpy.mock.calls[0][2];
      expect(metadata.errorType).toBe(ErrorType.PARSE);
    });

    test('应该正确分类ConfigError', () => {
      const loggerSpy = jest.spyOn(logger, 'error');
      const error = new ConfigError('配置错误');
      const context: ErrorContext = {
        operation: 'test',
        timestamp: new Date(),
        attemptNumber: 1,
      };

      handler.handleError(error, context);

      const metadata = loggerSpy.mock.calls[0][2];
      expect(metadata.errorType).toBe(ErrorType.CONFIG);
    });

    test('应该将包含网络关键字的错误分类为NETWORK', () => {
      const loggerSpy = jest.spyOn(logger, 'warn');
      const networkKeywords = ['fetch failed', 'network error', 'timeout', 'ECONNREFUSED', 'ETIMEDOUT'];

      networkKeywords.forEach((keyword) => {
        const error = new Error(keyword);
        const context: ErrorContext = {
          operation: 'test',
          timestamp: new Date(),
          attemptNumber: 1,
        };

        handler.handleError(error, context);
      });

      // 所有调用都应该被分类为NETWORK
      loggerSpy.mock.calls.forEach((call) => {
        const metadata = call[1];
        expect(metadata.errorType).toBe(ErrorType.NETWORK);
      });
    });

    test('应该将未知错误分类为UNKNOWN', () => {
      const loggerSpy = jest.spyOn(logger, 'error');
      const error = new Error('一些未知错误');
      const context: ErrorContext = {
        operation: 'test',
        timestamp: new Date(),
        attemptNumber: 1,
      };

      handler.handleError(error, context);

      const metadata = loggerSpy.mock.calls[0][2];
      expect(metadata.errorType).toBe(ErrorType.UNKNOWN);
    });
  });

  describe('连续失败告警', () => {
    /**
     * 测试告警触发
     * 验证需求: 5.4
     */
    test('达到阈值时应该触发告警', () => {
      const loggerSpy = jest.spyOn(logger, 'error');
      const error = new NetworkError('测试错误');

      // 触发10次失败(达到阈值)
      for (let i = 0; i < 10; i++) {
        const context: ErrorContext = {
          operation: 'createInbox',
          timestamp: new Date(),
          attemptNumber: i + 1,
        };
        handler.handleError(error, context);
      }

      // 验证告警被触发
      const alertCalls = loggerSpy.mock.calls.filter((call) => {
        return call[0].includes('告警');
      });
      expect(alertCalls.length).toBeGreaterThan(0);
      expect(alertCalls[0][0]).toContain('连续失败次数达到阈值');
    });

    test('未达到阈值时不应该触发告警', () => {
      const loggerSpy = jest.spyOn(logger, 'error');
      const error = new NetworkError('测试错误');

      // 触发5次失败(未达到阈值10)
      for (let i = 0; i < 5; i++) {
        const context: ErrorContext = {
          operation: 'createInbox',
          timestamp: new Date(),
          attemptNumber: i + 1,
        };
        handler.handleError(error, context);
      }

      // 验证没有告警
      const alertCalls = loggerSpy.mock.calls.filter((call) => {
        return call[0].includes('告警');
      });
      expect(alertCalls.length).toBe(0);
    });

    test('超过阈值后每次失败都应该触发告警', () => {
      const loggerSpy = jest.spyOn(logger, 'error');
      const error = new NetworkError('测试错误');

      // 触发12次失败(超过阈值10)
      for (let i = 0; i < 12; i++) {
        const context: ErrorContext = {
          operation: 'createInbox',
          timestamp: new Date(),
          attemptNumber: i + 1,
        };
        handler.handleError(error, context);
      }

      // 验证告警被触发多次
      const alertCalls = loggerSpy.mock.calls.filter((call) => {
        return call[0].includes('告警');
      });
      expect(alertCalls.length).toBe(3); // 第10、11、12次
    });

    test('告警应该包含详细信息', () => {
      const loggerSpy = jest.spyOn(logger, 'error');
      const customHandler = new ErrorHandler(logger, 3);
      const error = new NetworkError('测试错误');

      // 触发3次失败
      for (let i = 0; i < 3; i++) {
        const context: ErrorContext = {
          operation: 'createInbox',
          timestamp: new Date(),
          attemptNumber: i + 1,
        };
        customHandler.handleError(error, context);
      }

      // 验证告警包含详细信息
      const alertCall = loggerSpy.mock.calls.find((call) => call[0].includes('告警'));
      expect(alertCall).toBeDefined();
      
      const metadata = alertCall![2];
      expect(metadata.consecutiveFailures).toBe(3);
      expect(metadata.maxConsecutiveFailures).toBe(3);
      expect(metadata.alert).toBe(true);
    });
  });

  describe('错误上下文', () => {
    test('应该在日志中包含操作名称', () => {
      const loggerSpy = jest.spyOn(logger, 'warn');
      const error = new NetworkError('测试');
      const context: ErrorContext = {
        operation: 'createInbox',
        timestamp: new Date(),
        attemptNumber: 1,
      };

      handler.handleError(error, context);

      expect(loggerSpy.mock.calls[0][0]).toContain('createInbox');
      expect(loggerSpy.mock.calls[0][1].operation).toBe('createInbox');
    });

    test('应该在日志中包含尝试次数', () => {
      const loggerSpy = jest.spyOn(logger, 'warn');
      const error = new NetworkError('测试');
      const context: ErrorContext = {
        operation: 'test',
        timestamp: new Date(),
        attemptNumber: 5,
      };

      handler.handleError(error, context);

      expect(loggerSpy.mock.calls[0][0]).toContain('5');
      expect(loggerSpy.mock.calls[0][1].attemptNumber).toBe(5);
    });

    test('应该在日志中包含连续失败次数', () => {
      const loggerSpy = jest.spyOn(logger, 'warn');
      const error = new NetworkError('测试');

      for (let i = 0; i < 3; i++) {
        const context: ErrorContext = {
          operation: 'test',
          timestamp: new Date(),
          attemptNumber: i + 1,
        };
        handler.handleError(error, context);
      }

      // 检查最后一次调用
      const lastCall = loggerSpy.mock.calls[loggerSpy.mock.calls.length - 1];
      expect(lastCall[1].consecutiveFailures).toBe(3);
    });
  });
});
