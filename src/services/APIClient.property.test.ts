import * as fc from 'fast-check';
import { APIClient } from './APIClient';
import { HTTPError } from '../errors';

/**
 * APIClient属性测试
 * 
 * 使用fast-check进行基于属性的测试，验证系统在各种输入下的通用属性
 * 
 * Feature: tempmail-polling
 * 
 * 验证需求: 1.3, 1.5
 */

// Mock全局fetch
global.fetch = jest.fn();

describe('APIClient - 属性测试', () => {
  let apiClient: APIClient;
  let mockFetch: jest.MockedFunction<typeof fetch>;

  beforeEach(() => {
    apiClient = new APIClient();
    mockFetch = global.fetch as jest.MockedFunction<typeof fetch>;
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  /**
   * 属性2: 状态码验证
   * 
   * 对于任意API响应，只有状态码为201的响应应该被接受，
   * 其他状态码应该抛出异常
   * 
   * 验证需求: 1.3, 1.5
   * 
   * Validates: Requirements 1.3, 1.5
   */
  describe('属性2: 状态码验证', () => {
    it('只有状态码201应该被接受，其他状态码应该抛出HTTPError', async () => {
      await fc.assert(
        fc.asyncProperty(
          // 生成任意HTTP状态码 (100-599)
          fc.integer({ min: 100, max: 599 }),
          // 生成任意请求参数
          fc.record({
            captcha: fc.oneof(fc.string(), fc.constant(null)),
            domain: fc.oneof(fc.string(), fc.constant(null)),
          }),
          // 生成任意响应数据
          fc.record({
            email: fc.emailAddress(),
            token: fc.string({ minLength: 1 }),
          }),
          async (statusCode, params, responseData) => {
            // 准备mock响应
            mockFetch.mockResolvedValueOnce({
              status: statusCode,
              statusText: `Status ${statusCode}`,
              json: async () => responseData,
            } as Response);

            if (statusCode === 201) {
              // 状态码201应该成功返回数据
              const result = await apiClient.createInbox(params);
              expect(result.email).toBe(responseData.email);
              expect(result.token).toBe(responseData.token);
            } else {
              // 其他状态码应该抛出HTTPError
              await expect(apiClient.createInbox(params)).rejects.toThrow(HTTPError);
              
              // 验证错误包含正确的状态码
              try {
                // 重新mock以便再次测试
                mockFetch.mockResolvedValueOnce({
                  status: statusCode,
                  statusText: `Status ${statusCode}`,
                  json: async () => responseData,
                } as Response);
                
                await apiClient.createInbox(params);
                fail('应该抛出HTTPError');
              } catch (error) {
                expect(error).toBeInstanceOf(HTTPError);
                const httpError = error as HTTPError;
                expect(httpError.statusCode).toBe(statusCode);
                expect(httpError.message).toContain(`${statusCode}`);
              }
            }
          }
        ),
        { numRuns: 100 } // 运行100次迭代
      );
    });

    it('对于任意非201状态码，HTTPError应该包含状态码和响应体', async () => {
      await fc.assert(
        fc.asyncProperty(
          // 生成非201的HTTP状态码
          fc.integer({ min: 100, max: 599 }).filter(code => code !== 201),
          // 生成任意请求参数
          fc.record({
            captcha: fc.oneof(fc.string(), fc.constant(null)),
            domain: fc.oneof(fc.string(), fc.constant(null)),
          }),
          // 生成任意错误响应体
          fc.oneof(
            fc.record({
              error: fc.string(),
              message: fc.string(),
            }),
            fc.record({
              error: fc.string(),
            }),
            fc.string(),
          ),
          async (statusCode, params, errorBody) => {
            // 准备mock响应
            mockFetch.mockResolvedValueOnce({
              status: statusCode,
              statusText: `Status ${statusCode}`,
              json: async () => errorBody,
            } as Response);

            try {
              await apiClient.createInbox(params);
              fail('应该抛出HTTPError');
            } catch (error) {
              // 验证错误类型
              expect(error).toBeInstanceOf(HTTPError);
              
              const httpError = error as HTTPError;
              
              // 验证错误包含状态码
              expect(httpError.statusCode).toBe(statusCode);
              
              // 验证错误消息包含状态码
              expect(httpError.message).toContain(`${statusCode}`);
              
              // 验证错误包含响应体
              expect(httpError.responseBody).toEqual(errorBody);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('对于任意4xx状态码，应该抛出HTTPError', async () => {
      await fc.assert(
        fc.asyncProperty(
          // 生成4xx状态码 (400-499)
          fc.integer({ min: 400, max: 499 }),
          fc.record({
            captcha: fc.oneof(fc.string(), fc.constant(null)),
            domain: fc.oneof(fc.string(), fc.constant(null)),
          }),
          async (statusCode, params) => {
            mockFetch.mockResolvedValueOnce({
              status: statusCode,
              statusText: `Client Error ${statusCode}`,
              json: async () => ({ error: 'Client error' }),
            } as Response);

            await expect(apiClient.createInbox(params)).rejects.toThrow(HTTPError);
          }
        ),
        { numRuns: 50 }
      );
    });

    it('对于任意5xx状态码，应该抛出HTTPError', async () => {
      await fc.assert(
        fc.asyncProperty(
          // 生成5xx状态码 (500-599)
          fc.integer({ min: 500, max: 599 }),
          fc.record({
            captcha: fc.oneof(fc.string(), fc.constant(null)),
            domain: fc.oneof(fc.string(), fc.constant(null)),
          }),
          async (statusCode, params) => {
            mockFetch.mockResolvedValueOnce({
              status: statusCode,
              statusText: `Server Error ${statusCode}`,
              json: async () => ({ error: 'Server error' }),
            } as Response);

            await expect(apiClient.createInbox(params)).rejects.toThrow(HTTPError);
          }
        ),
        { numRuns: 50 }
      );
    });

    it('对于任意2xx状态码（除201外），应该抛出HTTPError', async () => {
      await fc.assert(
        fc.asyncProperty(
          // 生成2xx状态码但排除201 (200, 202-299)
          fc.oneof(
            fc.constant(200),
            fc.integer({ min: 202, max: 299 })
          ),
          fc.record({
            captcha: fc.oneof(fc.string(), fc.constant(null)),
            domain: fc.oneof(fc.string(), fc.constant(null)),
          }),
          async (statusCode, params) => {
            mockFetch.mockResolvedValueOnce({
              status: statusCode,
              statusText: `Success ${statusCode}`,
              json: async () => ({ email: 'test@test.com', token: 'token' }),
            } as Response);

            await expect(apiClient.createInbox(params)).rejects.toThrow(HTTPError);
          }
        ),
        { numRuns: 50 }
      );
    });

    it('状态码201应该总是成功返回，无论响应体内容如何（只要包含必需字段）', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            captcha: fc.oneof(fc.string(), fc.constant(null)),
            domain: fc.oneof(fc.string(), fc.constant(null)),
          }),
          fc.record({
            email: fc.emailAddress(),
            token: fc.string({ minLength: 1 }),
            // 可选字段
            createdAt: fc.option(fc.date().map(d => d.toISOString())),
            expiresAt: fc.option(fc.date().map(d => d.toISOString())),
            // 额外的任意字段
            extraField1: fc.option(fc.string()),
            extraField2: fc.option(fc.integer()),
          }),
          async (params, responseData) => {
            mockFetch.mockResolvedValueOnce({
              status: 201,
              statusText: 'Created',
              json: async () => responseData,
            } as Response);

            // 应该成功返回，不抛出异常
            const result = await apiClient.createInbox(params);
            
            // 验证返回的数据包含必需字段
            expect(result.email).toBe(responseData.email);
            expect(result.token).toBe(responseData.token);
            
            // 验证可选字段的处理
            if (responseData.createdAt) {
              expect(result.createdAt).toBeInstanceOf(Date);
            }
            if (responseData.expiresAt) {
              expect(result.expiresAt).toBeInstanceOf(Date);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
