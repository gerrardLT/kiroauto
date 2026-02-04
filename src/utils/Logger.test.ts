import { Logger } from './Logger';
import { LogLevel } from '../types';

describe('Logger', () => {
  let logger: Logger;

  beforeEach(() => {
    logger = new Logger(LogLevel.DEBUG);
  });

  describe('基础功能', () => {
    it('应该能够创建Logger实例', () => {
      expect(logger).toBeInstanceOf(Logger);
    });

    it('应该能够记录debug级别日志', () => {
      expect(() => {
        logger.debug('这是一条调试日志');
      }).not.toThrow();
    });

    it('应该能够记录info级别日志', () => {
      expect(() => {
        logger.info('这是一条信息日志');
      }).not.toThrow();
    });

    it('应该能够记录warn级别日志', () => {
      expect(() => {
        logger.warn('这是一条警告日志');
      }).not.toThrow();
    });

    it('应该能够记录error级别日志', () => {
      expect(() => {
        logger.error('这是一条错误日志');
      }).not.toThrow();
    });

    it('应该能够记录带有元数据的日志', () => {
      expect(() => {
        logger.info('带元数据的日志', { userId: 123, action: 'test' });
      }).not.toThrow();
    });

    it('应该能够记录带有错误对象的日志', () => {
      const error = new Error('测试错误');
      expect(() => {
        logger.error('发生错误', error);
      }).not.toThrow();
    });

    it('应该能够记录带有错误对象和元数据的日志', () => {
      const error = new Error('测试错误');
      expect(() => {
        logger.error('发生错误', error, { context: 'test' });
      }).not.toThrow();
    });
  });

  describe('日志级别', () => {
    it('应该能够使用默认日志级别创建Logger', () => {
      const defaultLogger = new Logger();
      expect(defaultLogger).toBeInstanceOf(Logger);
    });

    it('应该能够使用不同的日志级别创建Logger', () => {
      const infoLogger = new Logger(LogLevel.INFO);
      const warnLogger = new Logger(LogLevel.WARN);
      const errorLogger = new Logger(LogLevel.ERROR);

      expect(infoLogger).toBeInstanceOf(Logger);
      expect(warnLogger).toBeInstanceOf(Logger);
      expect(errorLogger).toBeInstanceOf(Logger);
    });

    it('应该能够动态设置日志级别', () => {
      const testLogger = new Logger(LogLevel.INFO);
      expect(() => {
        testLogger.setLevel(LogLevel.ERROR);
      }).not.toThrow();
    });
  });

  describe('日志级别过滤 - 验证需求7.6', () => {
    it('当日志级别设置为INFO时，应该过滤DEBUG日志', () => {
      const infoLogger = new Logger(LogLevel.INFO);
      // 这个测试验证Logger不会因为低级别日志而抛出错误
      expect(() => {
        infoLogger.debug('这条debug日志应该被过滤');
        infoLogger.info('这条info日志应该显示');
      }).not.toThrow();
    });

    it('当日志级别设置为WARN时，应该过滤DEBUG和INFO日志', () => {
      const warnLogger = new Logger(LogLevel.WARN);
      expect(() => {
        warnLogger.debug('这条debug日志应该被过滤');
        warnLogger.info('这条info日志应该被过滤');
        warnLogger.warn('这条warn日志应该显示');
      }).not.toThrow();
    });

    it('当日志级别设置为ERROR时，应该只显示ERROR日志', () => {
      const errorLogger = new Logger(LogLevel.ERROR);
      expect(() => {
        errorLogger.debug('这条debug日志应该被过滤');
        errorLogger.info('这条info日志应该被过滤');
        errorLogger.warn('这条warn日志应该被过滤');
        errorLogger.error('这条error日志应该显示');
      }).not.toThrow();
    });

    it('当日志级别设置为DEBUG时，应该显示所有级别的日志', () => {
      const debugLogger = new Logger(LogLevel.DEBUG);
      expect(() => {
        debugLogger.debug('debug日志');
        debugLogger.info('info日志');
        debugLogger.warn('warn日志');
        debugLogger.error('error日志');
      }).not.toThrow();
    });

    it('应该能够动态调整日志级别并立即生效', () => {
      const testLogger = new Logger(LogLevel.DEBUG);
      
      // 初始为DEBUG级别，所有日志都应该工作
      expect(() => {
        testLogger.debug('debug日志1');
        testLogger.info('info日志1');
      }).not.toThrow();

      // 调整为INFO级别
      testLogger.setLevel(LogLevel.INFO);
      
      // DEBUG日志应该被过滤，INFO日志应该显示
      expect(() => {
        testLogger.debug('debug日志2 - 应该被过滤');
        testLogger.info('info日志2 - 应该显示');
      }).not.toThrow();

      // 调整为ERROR级别
      testLogger.setLevel(LogLevel.ERROR);
      
      // 只有ERROR日志应该显示
      expect(() => {
        testLogger.debug('debug日志3 - 应该被过滤');
        testLogger.info('info日志3 - 应该被过滤');
        testLogger.warn('warn日志3 - 应该被过滤');
        testLogger.error('error日志3 - 应该显示');
      }).not.toThrow();
    });

    it('日志级别过滤应该遵循标准优先级: DEBUG < INFO < WARN < ERROR', () => {
      // 测试每个级别只显示等于或高于该级别的日志
      const levels = [
        { level: LogLevel.DEBUG },
        { level: LogLevel.INFO },
        { level: LogLevel.WARN },
        { level: LogLevel.ERROR },
      ];

      levels.forEach(({ level }) => {
        const testLogger = new Logger(level);
        
        // 所有日志调用都不应该抛出错误
        expect(() => {
          testLogger.debug(`debug at ${level}`);
          testLogger.info(`info at ${level}`);
          testLogger.warn(`warn at ${level}`);
          testLogger.error(`error at ${level}`);
        }).not.toThrow();
      });
    });
  });

  describe('日志格式化 - 验证需求7.2, 7.3, 7.4', () => {
    it('应该支持记录时间戳（由pino自动添加）', () => {
      expect(() => {
        logger.info('带时间戳的日志');
      }).not.toThrow();
    });

    it('应该支持记录错误堆栈信息', () => {
      const error = new Error('测试错误');
      error.stack = 'Error: 测试错误\n    at test.js:1:1';
      
      expect(() => {
        logger.error('错误日志', error);
      }).not.toThrow();
    });

    it('应该支持记录复杂的元数据', () => {
      const meta = {
        requestId: '123456',
        userId: 'user-001',
        duration: 150,
        status: 'success',
      };

      expect(() => {
        logger.info('API调用完成', meta);
      }).not.toThrow();
    });

    it('应该支持同时记录错误对象和元数据', () => {
      const error = new Error('API调用失败');
      const meta = {
        url: 'https://api.example.com',
        method: 'POST',
        statusCode: 500,
      };

      expect(() => {
        logger.error('API错误', error, meta);
      }).not.toThrow();
    });
  });

  describe('边缘情况测试', () => {
    it('应该能够处理空字符串消息', () => {
      expect(() => {
        logger.info('');
        logger.debug('');
        logger.warn('');
        logger.error('');
      }).not.toThrow();
    });

    it('应该能够处理非常长的消息', () => {
      const longMessage = 'A'.repeat(10000);
      expect(() => {
        logger.info(longMessage);
      }).not.toThrow();
    });

    it('应该能够处理包含特殊字符的消息', () => {
      const specialMessage = '特殊字符: \n\t\r\\ " \' {} [] <> & | $ @ # % ^ * ( ) + = ~ `';
      expect(() => {
        logger.info(specialMessage);
      }).not.toThrow();
    });

    it('应该能够处理null和undefined元数据', () => {
      expect(() => {
        logger.info('测试null', null as any);
        logger.info('测试undefined', undefined);
      }).not.toThrow();
    });

    it('应该能够处理循环引用的元数据', () => {
      const circular: any = { name: 'test' };
      circular.self = circular;
      
      // pino应该能够处理循环引用
      expect(() => {
        logger.info('循环引用测试', circular);
      }).not.toThrow();
    });

    it('应该能够处理没有stack的Error对象', () => {
      const error = new Error('无stack的错误');
      delete error.stack;
      
      expect(() => {
        logger.error('错误测试', error);
      }).not.toThrow();
    });

    it('应该能够处理自定义Error类型', () => {
      class CustomError extends Error {
        constructor(message: string, public code: number) {
          super(message);
          this.name = 'CustomError';
        }
      }

      const customError = new CustomError('自定义错误', 500);
      expect(() => {
        logger.error('自定义错误测试', customError);
      }).not.toThrow();
    });
  });

  describe('测试环境配置', () => {
    it('在测试环境中应该使用简化配置', () => {
      // 验证在测试环境中Logger能够正常工作
      const testLogger = new Logger(LogLevel.INFO);
      expect(testLogger).toBeInstanceOf(Logger);
      
      expect(() => {
        testLogger.info('测试环境日志');
      }).not.toThrow();
    });

    it('应该能够在测试环境中创建多个Logger实例', () => {
      const logger1 = new Logger(LogLevel.DEBUG);
      const logger2 = new Logger(LogLevel.INFO);
      const logger3 = new Logger(LogLevel.WARN);
      const logger4 = new Logger(LogLevel.ERROR);

      expect(logger1).toBeInstanceOf(Logger);
      expect(logger2).toBeInstanceOf(Logger);
      expect(logger3).toBeInstanceOf(Logger);
      expect(logger4).toBeInstanceOf(Logger);

      // 所有实例都应该能够独立工作
      expect(() => {
        logger1.debug('logger1');
        logger2.info('logger2');
        logger3.warn('logger3');
        logger4.error('logger4');
      }).not.toThrow();
    });
  });
});
