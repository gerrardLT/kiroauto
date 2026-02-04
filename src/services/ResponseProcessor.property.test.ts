import * as fc from 'fast-check';
import { ResponseProcessor } from './ResponseProcessor';
import { ParseError, HTTPError } from '../errors';
import { Logger } from '../utils/Logger';
import { LogLevel } from '../types';

/**
 * ResponseProcessor属性测试
 * 
 * 使用fast-check进行基于属性的测试，验证系统在各种输入下的通用属性
 * 
 * Feature: tempmail-polling
 * 
 * 验证需求: 1.4, 6.1, 6.3, 6.4
 */

describe('ResponseProcessor - 属性测试', () => {
  let processor: ResponseProcessor;
  let logger: Logger;

  beforeEach(() => {
    logger = new Logger(LogLevel.ERROR); // 使用ERROR级别减少测试输出
    processor = new ResponseProcessor(logger);
  });

  /**
   * 属性3: 响应数据提取
   * 
   * 对于任意成功的API响应，应该能够提取出email和token字段并返回结构化数据
   * 
   * 验证需求: 1.4
   * 
   * Validates: Requirements 1.4
   */
  describe('属性3: 响应数据提取', () => {
    it('对于任意包含email和token的响应，应该成功提取数据', async () => {
      await fc.assert(
        fc.asyncProperty(
          // 生成任意有效的响应数据
          fc.record({
            email: fc.emailAddress(),
            token: fc.string({ minLength: 1 }),
            // 可选字段
            createdAt: fc.option(fc.date().map(d => d.toISOString())),
            expiresAt: fc.option(fc.date().map(d => d.toISOString())),
            // 额外的任意字段（应该被忽略）
            extraField: fc.option(fc.string()),
          }),
          async (responseData) => {
            // 创建mock Response对象
            const mockResponse = {
              status: 201,
              statusText: 'Created',
              json: async () => responseData,
            } as Response;

            // 处理响应
            const result = await processor.process(mockResponse);

            // 验证必需字段被正确提取
            expect(result.email).toBe(responseData.email);
            expect(result.token).toBe(responseData.token);

            // 验证可选字段的处理
            if (responseData.createdAt) {
              expect(result.createdAt).toBeInstanceOf(Date);
              expect(result.createdAt?.toISOString()).toBe(responseData.createdAt);
            }
            if (responseData.expiresAt) {
              expect(result.expiresAt).toBeInstanceOf(Date);
              expect(result.expiresAt?.toISOString()).toBe(responseData.expiresAt);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('extract方法应该正确提取任意有效数据的字段', () => {
      fc.assert(
        fc.property(
          fc.record({
            email: fc.emailAddress(),
            token: fc.string({ minLength: 1 }),
            createdAt: fc.option(fc.date().map(d => d.toISOString())),
            expiresAt: fc.option(fc.date().map(d => d.toISOString())),
          }),
          (data) => {
            const result = processor.extract(data);

            // 验证必需字段
            expect(result.email).toBe(data.email);
            expect(result.token).toBe(data.token);

            // 验证可选字段
            if (data.createdAt) {
              expect(result.createdAt).toBeInstanceOf(Date);
            } else {
              expect(result.createdAt).toBeUndefined();
            }

            if (data.expiresAt) {
              expect(result.expiresAt).toBeInstanceOf(Date);
            } else {
              expect(result.expiresAt).toBeUndefined();
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * 属性15: JSON解析正确性
   * 
   * 对于任意有效的JSON响应体，响应处理器应该能够成功解析并提取数据
   * 
   * 验证需求: 6.1
   * 
   * Validates: Requirements 6.1
   */
  describe('属性15: JSON解析正确性', () => {
    it('对于任意有效的JSON响应，应该成功解析', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            email: fc.emailAddress(),
            token: fc.string({ minLength: 1 }),
            createdAt: fc.option(fc.date().map(d => d.toISOString())),
            expiresAt: fc.option(fc.date().map(d => d.toISOString())),
          }),
          async (responseData) => {
            // 创建返回有效JSON的Response
            const mockResponse = {
              status: 201,
              statusText: 'Created',
              json: async () => responseData,
            } as Response;

            // 应该成功解析，不抛出异常
            const result = await processor.process(mockResponse);
            expect(result).toBeDefined();
            expect(result.email).toBe(responseData.email);
            expect(result.token).toBe(responseData.token);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('对于任意无效的JSON响应，应该抛出ParseError', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.constant(null), // 使用常量以简化测试
          async () => {
            // 创建返回无效JSON的Response
            const mockResponse = {
              status: 201,
              statusText: 'Created',
              json: async () => {
                throw new SyntaxError('Unexpected token');
              },
            } as unknown as Response;

            // 应该抛出ParseError
            await expect(processor.process(mockResponse)).rejects.toThrow(ParseError);
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  /**
   * 属性16: 必需字段验证
   * 
   * 对于任意响应数据，如果缺少email或token字段，应该抛出验证错误
   * 
   * 验证需求: 6.4
   * 
   * Validates: Requirements 6.4
   */
  describe('属性16: 必需字段验证', () => {
    it('validate方法对于任意包含email和token的对象应该返回true', () => {
      fc.assert(
        fc.property(
          fc.record({
            email: fc.emailAddress(),
            token: fc.string({ minLength: 1 }),
            // 任意额外字段
            extra: fc.option(fc.anything()),
          }),
          (data) => {
            const result = processor.validate(data);
            expect(result).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('validate方法对于任意缺少email的对象应该返回false', () => {
      fc.assert(
        fc.property(
          fc.record({
            token: fc.string({ minLength: 1 }),
            // 任意额外字段，但不包含email
            extra: fc.option(fc.anything()),
          }),
          (data) => {
            const result = processor.validate(data);
            expect(result).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('validate方法对于任意缺少token的对象应该返回false', () => {
      fc.assert(
        fc.property(
          fc.record({
            email: fc.emailAddress(),
            // 任意额外字段，但不包含token
            extra: fc.option(fc.anything()),
          }),
          (data) => {
            const result = processor.validate(data);
            expect(result).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('validate方法对于任意空字符串email应该返回false', () => {
      fc.assert(
        fc.property(
          fc.record({
            email: fc.constant(''),
            token: fc.string({ minLength: 1 }),
          }),
          (data) => {
            const result = processor.validate(data);
            expect(result).toBe(false);
          }
        ),
        { numRuns: 50 }
      );
    });

    it('validate方法对于任意空字符串token应该返回false', () => {
      fc.assert(
        fc.property(
          fc.record({
            email: fc.emailAddress(),
            token: fc.constant(''),
          }),
          (data) => {
            const result = processor.validate(data);
            expect(result).toBe(false);
          }
        ),
        { numRuns: 50 }
      );
    });

    it('对于任意缺少必需字段的响应，process应该抛出ParseError', async () => {
      await fc.assert(
        fc.asyncProperty(
          // 生成缺少email或token的数据
          fc.oneof(
            fc.record({ token: fc.string({ minLength: 1 }) }), // 缺少email
            fc.record({ email: fc.emailAddress() }), // 缺少token
            fc.record({ email: fc.constant(''), token: fc.string({ minLength: 1 }) }), // email为空
            fc.record({ email: fc.emailAddress(), token: fc.constant('') }), // token为空
          ),
          async (invalidData) => {
            const mockResponse = {
              status: 201,
              statusText: 'Created',
              json: async () => invalidData,
            } as Response;

            await expect(processor.process(mockResponse)).rejects.toThrow(ParseError);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('validate方法对于任意非对象类型应该返回false', () => {
      fc.assert(
        fc.property(
          fc.oneof(
            fc.string(),
            fc.integer(),
            fc.boolean(),
            fc.constant(null),
            fc.constant(undefined),
            fc.array(fc.anything()),
          ),
          (invalidData) => {
            const result = processor.validate(invalidData);
            expect(result).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * 属性21: 解析错误处理
   * 
   * 对于任意无效的JSON响应，响应处理器应该抛出解析错误异常而不是崩溃
   * 
   * 验证需求: 6.3
   * 
   * Validates: Requirements 6.3
   */
  describe('属性21: 解析错误处理', () => {
    it('对于任意JSON解析失败的响应，应该抛出ParseError而不是崩溃', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string(), // 任意错误消息
          async (errorMessage) => {
            const mockResponse = {
              status: 201,
              statusText: 'Created',
              json: async () => {
                throw new SyntaxError(errorMessage);
              },
            } as unknown as Response;

            // 应该抛出ParseError，而不是让SyntaxError传播
            await expect(processor.process(mockResponse)).rejects.toThrow(ParseError);

            // 验证不会抛出其他类型的错误
            try {
              await processor.process(mockResponse);
              fail('应该抛出ParseError');
            } catch (error) {
              expect(error).toBeInstanceOf(ParseError);
              expect((error as ParseError).type).toBe('PARSE');
            }
          }
        ),
        { numRuns: 50 }
      );
    });

    it('对于任意非201状态码，应该抛出HTTPError而不是ParseError', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 100, max: 599 }).filter(code => code !== 201),
          fc.record({
            email: fc.emailAddress(),
            token: fc.string({ minLength: 1 }),
          }),
          async (statusCode, responseData) => {
            const mockResponse = {
              status: statusCode,
              statusText: `Status ${statusCode}`,
              json: async () => responseData,
            } as Response;

            // 应该抛出HTTPError
            await expect(processor.process(mockResponse)).rejects.toThrow(HTTPError);

            // 验证错误类型
            try {
              await processor.process(mockResponse);
              fail('应该抛出HTTPError');
            } catch (error) {
              expect(error).toBeInstanceOf(HTTPError);
              expect((error as HTTPError).statusCode).toBe(statusCode);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('对于任意格式错误的响应数据，应该抛出ParseError', async () => {
      await fc.assert(
        fc.asyncProperty(
          // 生成各种无效的数据格式
          fc.oneof(
            fc.constant(null),
            fc.constant(undefined),
            fc.string(),
            fc.integer(),
            fc.boolean(),
            fc.array(fc.anything()),
            fc.record({}), // 空对象
          ),
          async (invalidData) => {
            const mockResponse = {
              status: 201,
              statusText: 'Created',
              json: async () => invalidData,
            } as Response;

            await expect(processor.process(mockResponse)).rejects.toThrow(ParseError);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * 额外属性测试: 验证process方法的完整流程
   */
  describe('完整流程属性测试', () => {
    it('对于任意有效的201响应，process应该成功返回结构化数据', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            email: fc.emailAddress(),
            token: fc.string({ minLength: 1, maxLength: 100 }),
            createdAt: fc.option(fc.date().map(d => d.toISOString())),
            expiresAt: fc.option(fc.date().map(d => d.toISOString())),
          }),
          async (responseData) => {
            const mockResponse = {
              status: 201,
              statusText: 'Created',
              json: async () => responseData,
            } as Response;

            const result = await processor.process(mockResponse);

            // 验证返回的数据结构
            expect(result).toHaveProperty('email');
            expect(result).toHaveProperty('token');
            expect(typeof result.email).toBe('string');
            expect(typeof result.token).toBe('string');
            expect(result.email.length).toBeGreaterThan(0);
            expect(result.token.length).toBeGreaterThan(0);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
