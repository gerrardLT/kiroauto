import {
  ErrorType,
  LogLevel,
  PollingState,
  TempMailResponse,
  PollingStats,
  ErrorInfo,
  ErrorContext,
} from './index';

describe('类型定义', () => {
  describe('ErrorType枚举', () => {
    it('应该包含所有错误类型', () => {
      expect(ErrorType.NETWORK).toBe('NETWORK');
      expect(ErrorType.HTTP).toBe('HTTP');
      expect(ErrorType.PARSE).toBe('PARSE');
      expect(ErrorType.CONFIG).toBe('CONFIG');
      expect(ErrorType.UNKNOWN).toBe('UNKNOWN');
    });
  });

  describe('LogLevel枚举', () => {
    it('应该包含所有日志级别', () => {
      expect(LogLevel.DEBUG).toBe('debug');
      expect(LogLevel.INFO).toBe('info');
      expect(LogLevel.WARN).toBe('warn');
      expect(LogLevel.ERROR).toBe('error');
    });
  });

  describe('PollingState枚举', () => {
    it('应该包含所有轮询状态', () => {
      expect(PollingState.STOPPED).toBe('STOPPED');
      expect(PollingState.RUNNING).toBe('RUNNING');
      expect(PollingState.STOPPING).toBe('STOPPING');
    });
  });

  describe('TempMailResponse接口', () => {
    it('应该能够创建有效的TempMailResponse对象', () => {
      const response: TempMailResponse = {
        email: 'test@tempmail.lol',
        token: 'abc123',
      };

      expect(response.email).toBe('test@tempmail.lol');
      expect(response.token).toBe('abc123');
    });

    it('应该支持可选的createdAt和expiresAt字段', () => {
      const response: TempMailResponse = {
        email: 'test@tempmail.lol',
        token: 'abc123',
        createdAt: new Date(),
        expiresAt: new Date(),
      };

      expect(response.createdAt).toBeInstanceOf(Date);
      expect(response.expiresAt).toBeInstanceOf(Date);
    });
  });

  describe('PollingStats接口', () => {
    it('应该能够创建有效的PollingStats对象', () => {
      const stats: PollingStats = {
        startTime: new Date(),
        totalCalls: 10,
        successfulCalls: 8,
        failedCalls: 2,
        lastCallTime: new Date(),
        lastError: null,
      };

      expect(stats.totalCalls).toBe(10);
      expect(stats.successfulCalls).toBe(8);
      expect(stats.failedCalls).toBe(2);
    });
  });

  describe('ErrorContext接口', () => {
    it('应该能够创建有效的ErrorContext对象', () => {
      const context: ErrorContext = {
        operation: 'createInbox',
        timestamp: new Date(),
        attemptNumber: 1,
      };

      expect(context.operation).toBe('createInbox');
      expect(context.timestamp).toBeInstanceOf(Date);
      expect(context.attemptNumber).toBe(1);
    });
  });

  describe('ErrorInfo接口', () => {
    it('应该能够创建有效的ErrorInfo对象', () => {
      const errorInfo: ErrorInfo = {
        type: ErrorType.NETWORK,
        message: '网络连接失败',
        timestamp: new Date(),
        context: {
          operation: 'createInbox',
          timestamp: new Date(),
          attemptNumber: 1,
        },
      };

      expect(errorInfo.type).toBe(ErrorType.NETWORK);
      expect(errorInfo.message).toBe('网络连接失败');
    });
  });
});
