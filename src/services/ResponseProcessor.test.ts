import { ResponseProcessor } from './ResponseProcessor';
import { ParseError, HTTPError } from '../errors';
import { Logger } from '../utils/Logger';
import { LogLevel } from '../types';

/**
 * ResponseProcessor单元测试
 * 
 * 测试覆盖:
 * - 有效响应解析
 * - 无效JSON处理
 * - 缺少字段的响应
 * - 状态码验证
 * - 字段提取逻辑
 * 
 * 验证需求: 6.1, 6.2, 6.3, 6.4
 */

describe('ResponseProcessor', () => {
  let processor: ResponseProcessor;
  let logger: Logger;

  beforeEach(() => {
    logger = new Logger(LogLevel.ERROR); // 使用ERROR级别减少测试输出
    processor = new ResponseProcessor(logger);
  });

  describe('process - 成功场景', () => {
    it('应该成功处理包含所有必需字段的响应', async () => {
      const mockResponse = {
        status: 201,
        statusText: 'Created',
        json: async () => ({
          email: 'test@example.com',
          token: 'test-token-123',
        }),
      } as Response;

      const result = await processor.process(mockResponse);

      expect(result.email).toBe('test@example.com');
      expect(result.token).toBe('test-token-123');
      expect(result.createdAt).toBeUndefined();
      expect(result.expiresAt).toBeUndefined();
    });

    it('应该成功处理包含可选字段的响应', async () => {
      const mockResponse = {
        status: 201,
        statusText: 'Created',
        json: async () => ({
          email: 'test@example.com',
          token: 'test-token-123',
          createdAt: '2024-01-01T00:00:00Z',
          expiresAt: '2024-01-02T00:00:00Z',
        }),
      } as Response;

      const result = await processor.process(mockResponse);

      expect(result.email).toBe('test@example.com');
      expect(result.token).toBe('test-token-123');
      expect(result.createdAt).toBeInstanceOf(Date);
      expect(result.expiresAt).toBeInstanceOf(Date);
      expect(result.createdAt?.toISOString()).toBe('2024-01-01T00:00:00.000Z');
      expect(result.expiresAt?.toISOString()).toBe('2024-01-02T00:00:00.000Z');
    });

    it('应该忽略额外的未知字段', async () => {
      const mockResponse = {
        status: 201,
        statusText: 'Created',
        json: async () => ({
          email: 'test@example.com',
          token: 'test-token-123',
          extraField1: 'should be ignored',
          extraField2: 12345,
        }),
      } as Response;

      const result = await processor.process(mockResponse);

      expect(result.email).toBe('test@example.com');
      expect(result.token).toBe('test-token-123');
      expect(result).not.toHaveProperty('extraField1');
      expect(result).not.toHaveProperty('extraField2');
    });

    it('应该正确处理只有createdAt的响应', async () => {
      const mockResponse = {
        status: 201,
        statusText: 'Created',
        json: async () => ({
          email: 'test@example.com',
          token: 'test-token-123',
          createdAt: '2024-01-01T00:00:00Z',
        }),
      } as Response;

      const result = await processor.process(mockResponse);

      expect(result.createdAt).toBeInstanceOf(Date);
      expect(result.expiresAt).toBeUndefined();
    });

    it('应该正确处理只有expiresAt的响应', async () => {
      const mockResponse = {
        status: 201,
        statusText: 'Created',
        json: async () => ({
          email: 'test@example.com',
          token: 'test-token-123',
          expiresAt: '2024-01-02T00:00:00Z',
        }),
      } as Response;

      const result = await processor.process(mockResponse);

      expect(result.createdAt).toBeUndefined();
      expect(result.expiresAt).toBeInstanceOf(Date);
    });
  });

  describe('process - HTTP错误场景', () => {
    it('应该在收到200状态码时抛出HTTPError', async () => {
      const mockResponse = {
        status: 200,
        statusText: 'OK',
        json: async () => ({
          email: 'test@example.com',
          token: 'test-token-123',
        }),
      } as Response;

      await expect(processor.process(mockResponse)).rejects.toThrow(HTTPError);
      await expect(processor.process(mockResponse)).rejects.toThrow(
        'API返回非201状态码: 200'
      );
    });

    it('应该在收到400状态码时抛出HTTPError', async () => {
      const mockResponse = {
        status: 400,
        statusText: 'Bad Request',
        json: async () => ({ error: 'Bad Request' }),
      } as Response;

      await expect(processor.process(mockResponse)).rejects.toThrow(HTTPError);
    });

    it('应该在收到404状态码时抛出HTTPError', async () => {
      const mockResponse = {
        status: 404,
        statusText: 'Not Found',
        json: async () => ({ error: 'Not Found' }),
      } as Response;

      await expect(processor.process(mockResponse)).rejects.toThrow(HTTPError);
    });

    it('应该在收到500状态码时抛出HTTPError', async () => {
      const mockResponse = {
        status: 500,
        statusText: 'Internal Server Error',
        json: async () => ({ error: 'Server Error' }),
      } as Response;

      await expect(processor.process(mockResponse)).rejects.toThrow(HTTPError);
    });

    it('HTTPError应该包含正确的状态码', async () => {
      const mockResponse = {
        status: 403,
        statusText: 'Forbidden',
        json: async () => ({ error: 'Forbidden' }),
      } as Response;

      try {
        await processor.process(mockResponse);
        fail('应该抛出HTTPError');
      } catch (error) {
        expect(error).toBeInstanceOf(HTTPError);
        const httpError = error as HTTPError;
        expect(httpError.statusCode).toBe(403);
      }
    });
  });

  describe('process - JSON解析错误场景', () => {
    it('应该在JSON解析失败时抛出ParseError', async () => {
      const mockResponse = {
        status: 201,
        statusText: 'Created',
        json: async () => {
          throw new SyntaxError('Unexpected token');
        },
      } as unknown as Response;

      await expect(processor.process(mockResponse)).rejects.toThrow(ParseError);
      await expect(processor.process(mockResponse)).rejects.toThrow(
        '无法解析JSON响应体'
      );
    });

    it('ParseError应该包含原始错误', async () => {
      const originalError = new SyntaxError('Invalid JSON');
      const mockResponse = {
        status: 201,
        statusText: 'Created',
        json: async () => {
          throw originalError;
        },
      } as unknown as Response;

      try {
        await processor.process(mockResponse);
        fail('应该抛出ParseError');
      } catch (error) {
        expect(error).toBeInstanceOf(ParseError);
        const parseError = error as ParseError;
        expect(parseError.originalError).toBe(originalError);
      }
    });
  });

  describe('process - 数据验证错误场景', () => {
    it('应该在缺少email字段时抛出ParseError', async () => {
      const mockResponse = {
        status: 201,
        statusText: 'Created',
        json: async () => ({
          token: 'test-token-123',
        }),
      } as Response;

      await expect(processor.process(mockResponse)).rejects.toThrow(ParseError);
      await expect(processor.process(mockResponse)).rejects.toThrow(
        '响应数据缺少必需字段(email或token)'
      );
    });

    it('应该在缺少token字段时抛出ParseError', async () => {
      const mockResponse = {
        status: 201,
        statusText: 'Created',
        json: async () => ({
          email: 'test@example.com',
        }),
      } as Response;

      await expect(processor.process(mockResponse)).rejects.toThrow(ParseError);
      await expect(processor.process(mockResponse)).rejects.toThrow(
        '响应数据缺少必需字段(email或token)'
      );
    });

    it('应该在email为空字符串时抛出ParseError', async () => {
      const mockResponse = {
        status: 201,
        statusText: 'Created',
        json: async () => ({
          email: '',
          token: 'test-token-123',
        }),
      } as Response;

      await expect(processor.process(mockResponse)).rejects.toThrow(ParseError);
    });

    it('应该在token为空字符串时抛出ParseError', async () => {
      const mockResponse = {
        status: 201,
        statusText: 'Created',
        json: async () => ({
          email: 'test@example.com',
          token: '',
        }),
      } as Response;

      await expect(processor.process(mockResponse)).rejects.toThrow(ParseError);
    });

    it('应该在响应数据不是对象时抛出ParseError', async () => {
      const mockResponse = {
        status: 201,
        statusText: 'Created',
        json: async () => 'not an object',
      } as Response;

      await expect(processor.process(mockResponse)).rejects.toThrow(ParseError);
    });

    it('应该在响应数据为null时抛出ParseError', async () => {
      const mockResponse = {
        status: 201,
        statusText: 'Created',
        json: async () => null,
      } as Response;

      await expect(processor.process(mockResponse)).rejects.toThrow(ParseError);
    });

    it('应该在响应数据为数组时抛出ParseError', async () => {
      const mockResponse = {
        status: 201,
        statusText: 'Created',
        json: async () => ['email', 'token'],
      } as Response;

      await expect(processor.process(mockResponse)).rejects.toThrow(ParseError);
    });
  });

  describe('validate - 验证逻辑', () => {
    it('应该对包含email和token的对象返回true', () => {
      const data = {
        email: 'test@example.com',
        token: 'test-token-123',
      };

      expect(processor.validate(data)).toBe(true);
    });

    it('应该对缺少email的对象返回false', () => {
      const data = {
        token: 'test-token-123',
      };

      expect(processor.validate(data)).toBe(false);
    });

    it('应该对缺少token的对象返回false', () => {
      const data = {
        email: 'test@example.com',
      };

      expect(processor.validate(data)).toBe(false);
    });

    it('应该对email为空字符串的对象返回false', () => {
      const data = {
        email: '',
        token: 'test-token-123',
      };

      expect(processor.validate(data)).toBe(false);
    });

    it('应该对token为空字符串的对象返回false', () => {
      const data = {
        email: 'test@example.com',
        token: '',
      };

      expect(processor.validate(data)).toBe(false);
    });

    it('应该对null返回false', () => {
      expect(processor.validate(null)).toBe(false);
    });

    it('应该对undefined返回false', () => {
      expect(processor.validate(undefined)).toBe(false);
    });

    it('应该对字符串返回false', () => {
      expect(processor.validate('not an object')).toBe(false);
    });

    it('应该对数字返回false', () => {
      expect(processor.validate(123)).toBe(false);
    });

    it('应该对数组返回false', () => {
      expect(processor.validate([])).toBe(false);
    });

    it('应该对包含额外字段的有效对象返回true', () => {
      const data = {
        email: 'test@example.com',
        token: 'test-token-123',
        extraField: 'should be ignored',
      };

      expect(processor.validate(data)).toBe(true);
    });
  });

  describe('extract - 字段提取', () => {
    it('应该正确提取email和token', () => {
      const data = {
        email: 'test@example.com',
        token: 'test-token-123',
      };

      const result = processor.extract(data);

      expect(result.email).toBe('test@example.com');
      expect(result.token).toBe('test-token-123');
      expect(result.createdAt).toBeUndefined();
      expect(result.expiresAt).toBeUndefined();
    });

    it('应该正确提取createdAt字段', () => {
      const data = {
        email: 'test@example.com',
        token: 'test-token-123',
        createdAt: '2024-01-01T00:00:00Z',
      };

      const result = processor.extract(data);

      expect(result.createdAt).toBeInstanceOf(Date);
      expect(result.createdAt?.toISOString()).toBe('2024-01-01T00:00:00.000Z');
    });

    it('应该正确提取expiresAt字段', () => {
      const data = {
        email: 'test@example.com',
        token: 'test-token-123',
        expiresAt: '2024-01-02T00:00:00Z',
      };

      const result = processor.extract(data);

      expect(result.expiresAt).toBeInstanceOf(Date);
      expect(result.expiresAt?.toISOString()).toBe('2024-01-02T00:00:00.000Z');
    });

    it('应该正确提取所有字段', () => {
      const data = {
        email: 'test@example.com',
        token: 'test-token-123',
        createdAt: '2024-01-01T00:00:00Z',
        expiresAt: '2024-01-02T00:00:00Z',
      };

      const result = processor.extract(data);

      expect(result.email).toBe('test@example.com');
      expect(result.token).toBe('test-token-123');
      expect(result.createdAt).toBeInstanceOf(Date);
      expect(result.expiresAt).toBeInstanceOf(Date);
    });

    it('应该忽略额外的未知字段', () => {
      const data = {
        email: 'test@example.com',
        token: 'test-token-123',
        extraField1: 'should be ignored',
        extraField2: 12345,
      };

      const result = processor.extract(data);

      expect(result.email).toBe('test@example.com');
      expect(result.token).toBe('test-token-123');
      expect(result).not.toHaveProperty('extraField1');
      expect(result).not.toHaveProperty('extraField2');
    });

    it('应该正确处理不同的日期格式', () => {
      const data = {
        email: 'test@example.com',
        token: 'test-token-123',
        createdAt: '2024-01-01',
        expiresAt: '2024-01-02T12:30:45.123Z',
      };

      const result = processor.extract(data);

      expect(result.createdAt).toBeInstanceOf(Date);
      expect(result.expiresAt).toBeInstanceOf(Date);
    });
  });
});
