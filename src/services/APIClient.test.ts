import { APIClient } from './APIClient';
import { HTTPError, NetworkError } from '../errors';
import { CreateInboxParams } from '../types';

/**
 * APIClient单元测试
 * 
 * 测试覆盖:
 * - 成功请求场景
 * - 网络错误场景
 * - HTTP错误状态码
 * - 超时处理
 * - 请求格式验证
 * 
 * 验证需求: 1.1, 1.2, 1.3, 1.5
 */

// Mock全局fetch
global.fetch = jest.fn();

describe('APIClient', () => {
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

  describe('createInbox - 成功场景', () => {
    it('应该成功创建临时邮箱并返回响应数据', async () => {
      // 准备测试数据
      const params: CreateInboxParams = {
        captcha: 'test-captcha',
        domain: 'test.com',
      };

      const mockResponse = {
        email: 'test@test.com',
        token: 'test-token-123',
        createdAt: '2024-01-01T00:00:00Z',
        expiresAt: '2024-01-02T00:00:00Z',
      };

      // Mock fetch响应
      mockFetch.mockResolvedValueOnce({
        status: 201,
        statusText: 'Created',
        json: async () => mockResponse,
      } as Response);

      // 执行测试
      const result = await apiClient.createInbox(params);

      // 验证结果
      expect(result.email).toBe('test@test.com');
      expect(result.token).toBe('test-token-123');
      expect(result.createdAt).toBeInstanceOf(Date);
      expect(result.expiresAt).toBeInstanceOf(Date);

      // 验证fetch调用
      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.tempmail.lol/v2/inbox/create',
        expect.objectContaining({
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            captcha: params.captcha,
            domain: params.domain,
          }),
        })
      );
    });

    it('应该正确处理null参数', async () => {
      const params: CreateInboxParams = {
        captcha: null,
        domain: null,
      };

      const mockResponse = {
        email: 'test@test.com',
        token: 'test-token-123',
      };

      mockFetch.mockResolvedValueOnce({
        status: 201,
        statusText: 'Created',
        json: async () => mockResponse,
      } as Response);

      const result = await apiClient.createInbox(params);

      expect(result.email).toBe('test@test.com');
      expect(result.token).toBe('test-token-123');
      expect(result.createdAt).toBeUndefined();
      expect(result.expiresAt).toBeUndefined();
    });
  });

  describe('createInbox - HTTP错误场景', () => {
    it('应该在收到400状态码时抛出HTTPError', async () => {
      const params: CreateInboxParams = {
        captcha: 'test-captcha',
        domain: 'test.com',
      };

      const errorResponse = { error: 'Bad Request' };

      mockFetch.mockResolvedValueOnce({
        status: 400,
        statusText: 'Bad Request',
        json: async () => errorResponse,
      } as Response);

      await expect(apiClient.createInbox(params)).rejects.toThrow(HTTPError);
      
      // 为第二次调用准备mock
      mockFetch.mockResolvedValueOnce({
        status: 400,
        statusText: 'Bad Request',
        json: async () => errorResponse,
      } as Response);
      
      await expect(apiClient.createInbox(params)).rejects.toThrow(
        'API returned status 400'
      );
    });

    it('应该在收到401状态码时抛出HTTPError', async () => {
      const params: CreateInboxParams = {
        captcha: 'test-captcha',
        domain: 'test.com',
      };

      mockFetch.mockResolvedValueOnce({
        status: 401,
        statusText: 'Unauthorized',
        json: async () => ({ error: 'Unauthorized' }),
      } as Response);

      await expect(apiClient.createInbox(params)).rejects.toThrow(HTTPError);
    });

    it('应该在收到404状态码时抛出HTTPError', async () => {
      const params: CreateInboxParams = {
        captcha: 'test-captcha',
        domain: 'test.com',
      };

      mockFetch.mockResolvedValueOnce({
        status: 404,
        statusText: 'Not Found',
        json: async () => ({ error: 'Not Found' }),
      } as Response);

      await expect(apiClient.createInbox(params)).rejects.toThrow(HTTPError);
    });

    it('应该在收到500状态码时抛出HTTPError', async () => {
      const params: CreateInboxParams = {
        captcha: 'test-captcha',
        domain: 'test.com',
      };

      mockFetch.mockResolvedValueOnce({
        status: 500,
        statusText: 'Internal Server Error',
        json: async () => ({ error: 'Server Error' }),
      } as Response);

      await expect(apiClient.createInbox(params)).rejects.toThrow(HTTPError);
    });

    it('应该在收到502状态码时抛出HTTPError', async () => {
      const params: CreateInboxParams = {
        captcha: 'test-captcha',
        domain: 'test.com',
      };

      mockFetch.mockResolvedValueOnce({
        status: 502,
        statusText: 'Bad Gateway',
        json: async () => ({ error: 'Bad Gateway' }),
      } as Response);

      await expect(apiClient.createInbox(params)).rejects.toThrow(HTTPError);
    });

    it('应该在响应体不是JSON时仍能抛出HTTPError', async () => {
      const params: CreateInboxParams = {
        captcha: 'test-captcha',
        domain: 'test.com',
      };

      mockFetch.mockResolvedValueOnce({
        status: 500,
        statusText: 'Internal Server Error',
        json: async () => {
          throw new Error('Invalid JSON');
        },
        text: async () => 'Server Error Text',
      } as any);

      await expect(apiClient.createInbox(params)).rejects.toThrow(HTTPError);
    });

    it('应该在HTTPError中包含状态码和响应体', async () => {
      const params: CreateInboxParams = {
        captcha: 'test-captcha',
        domain: 'test.com',
      };

      const errorResponse = { error: 'Bad Request', details: 'Invalid captcha' };

      mockFetch.mockResolvedValueOnce({
        status: 400,
        statusText: 'Bad Request',
        json: async () => errorResponse,
      } as Response);

      try {
        await apiClient.createInbox(params);
        fail('应该抛出HTTPError');
      } catch (error) {
        expect(error).toBeInstanceOf(HTTPError);
        const httpError = error as HTTPError;
        expect(httpError.statusCode).toBe(400);
        expect(httpError.responseBody).toEqual(errorResponse);
      }
    });
  });

  describe('createInbox - 网络错误场景', () => {
    it('应该在网络请求失败时抛出NetworkError', async () => {
      const params: CreateInboxParams = {
        captcha: 'test-captcha',
        domain: 'test.com',
      };

      mockFetch.mockRejectedValueOnce(new Error('Network failure'));

      await expect(apiClient.createInbox(params)).rejects.toThrow(NetworkError);
      await expect(apiClient.createInbox(params)).rejects.toThrow(
        'Network request failed'
      );
    });

    it('应该在请求超时时抛出NetworkError', async () => {
      const params: CreateInboxParams = {
        captcha: 'test-captcha',
        domain: 'test.com',
      };

      // 模拟超时错误
      const abortError = new Error('The operation was aborted');
      abortError.name = 'AbortError';
      mockFetch.mockRejectedValueOnce(abortError);

      await expect(apiClient.createInbox(params)).rejects.toThrow(NetworkError);
      
      // 为第二次调用准备mock
      const abortError2 = new Error('The operation was aborted');
      abortError2.name = 'AbortError';
      mockFetch.mockRejectedValueOnce(abortError2);
      
      await expect(apiClient.createInbox(params)).rejects.toThrow(
        'Request timeout after 10000ms'
      );
    });

    it('应该在DNS解析失败时抛出NetworkError', async () => {
      const params: CreateInboxParams = {
        captcha: 'test-captcha',
        domain: 'test.com',
      };

      mockFetch.mockRejectedValueOnce(new Error('getaddrinfo ENOTFOUND'));

      await expect(apiClient.createInbox(params)).rejects.toThrow(NetworkError);
    });

    it('应该在连接被拒绝时抛出NetworkError', async () => {
      const params: CreateInboxParams = {
        captcha: 'test-captcha',
        domain: 'test.com',
      };

      mockFetch.mockRejectedValueOnce(new Error('connect ECONNREFUSED'));

      await expect(apiClient.createInbox(params)).rejects.toThrow(NetworkError);
    });
  });

  describe('createInbox - 请求格式验证', () => {
    it('应该设置正确的Content-Type请求头', async () => {
      const params: CreateInboxParams = {
        captcha: 'test-captcha',
        domain: 'test.com',
      };

      mockFetch.mockResolvedValueOnce({
        status: 201,
        statusText: 'Created',
        json: async () => ({ email: 'test@test.com', token: 'token' }),
      } as Response);

      await apiClient.createInbox(params);

      const fetchCall = mockFetch.mock.calls[0];
      const options = fetchCall[1] as RequestInit;
      expect(options.headers).toEqual({
        'Content-Type': 'application/json',
      });
    });

    it('应该使用POST方法', async () => {
      const params: CreateInboxParams = {
        captcha: 'test-captcha',
        domain: 'test.com',
      };

      mockFetch.mockResolvedValueOnce({
        status: 201,
        statusText: 'Created',
        json: async () => ({ email: 'test@test.com', token: 'token' }),
      } as Response);

      await apiClient.createInbox(params);

      const fetchCall = mockFetch.mock.calls[0];
      const options = fetchCall[1] as RequestInit;
      expect(options.method).toBe('POST');
    });

    it('应该向正确的URL发送请求', async () => {
      const params: CreateInboxParams = {
        captcha: 'test-captcha',
        domain: 'test.com',
      };

      mockFetch.mockResolvedValueOnce({
        status: 201,
        statusText: 'Created',
        json: async () => ({ email: 'test@test.com', token: 'token' }),
      } as Response);

      await apiClient.createInbox(params);

      const fetchCall = mockFetch.mock.calls[0];
      expect(fetchCall[0]).toBe('https://api.tempmail.lol/v2/inbox/create');
    });

    it('应该在请求体中包含captcha和domain参数', async () => {
      const params: CreateInboxParams = {
        captcha: 'test-captcha-value',
        domain: 'example.com',
      };

      mockFetch.mockResolvedValueOnce({
        status: 201,
        statusText: 'Created',
        json: async () => ({ email: 'test@test.com', token: 'token' }),
      } as Response);

      await apiClient.createInbox(params);

      const fetchCall = mockFetch.mock.calls[0];
      const options = fetchCall[1] as RequestInit;
      const body = JSON.parse(options.body as string);
      
      expect(body).toHaveProperty('captcha', 'test-captcha-value');
      expect(body).toHaveProperty('domain', 'example.com');
    });
  });
});
