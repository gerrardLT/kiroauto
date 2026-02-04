import {
  BaseError,
  NetworkError,
  HTTPError,
  ParseError,
  ConfigError,
  PollingStateError,
} from './CustomErrors';
import { ErrorType } from '../types';

describe('自定义错误类', () => {
  describe('BaseError', () => {
    it('应该能够创建BaseError实例', () => {
      const error = new BaseError('测试错误', ErrorType.UNKNOWN);

      expect(error).toBeInstanceOf(Error);
      expect(error).toBeInstanceOf(BaseError);
      expect(error.message).toBe('测试错误');
      expect(error.type).toBe(ErrorType.UNKNOWN);
      expect(error.timestamp).toBeInstanceOf(Date);
      expect(error.name).toBe('BaseError');
    });

    it('应该包含堆栈跟踪信息', () => {
      const error = new BaseError('测试错误', ErrorType.UNKNOWN);
      expect(error.stack).toBeDefined();
    });
  });

  describe('NetworkError', () => {
    it('应该能够创建NetworkError实例', () => {
      const error = new NetworkError('网络连接失败');

      expect(error).toBeInstanceOf(BaseError);
      expect(error).toBeInstanceOf(NetworkError);
      expect(error.message).toBe('网络连接失败');
      expect(error.type).toBe(ErrorType.NETWORK);
      expect(error.name).toBe('NetworkError');
    });

    it('应该能够包含原始错误对象', () => {
      const originalError = new Error('原始错误');
      const error = new NetworkError('网络连接失败', originalError);

      expect(error.originalError).toBe(originalError);
    });
  });

  describe('HTTPError', () => {
    it('应该能够创建HTTPError实例', () => {
      const error = new HTTPError('HTTP请求失败', 500);

      expect(error).toBeInstanceOf(BaseError);
      expect(error).toBeInstanceOf(HTTPError);
      expect(error.message).toBe('HTTP请求失败');
      expect(error.type).toBe(ErrorType.HTTP);
      expect(error.statusCode).toBe(500);
      expect(error.name).toBe('HTTPError');
    });

    it('应该能够包含响应体', () => {
      const responseBody = { error: '服务器错误' };
      const error = new HTTPError('HTTP请求失败', 500, responseBody);

      expect(error.responseBody).toEqual(responseBody);
    });
  });

  describe('ParseError', () => {
    it('应该能够创建ParseError实例', () => {
      const error = new ParseError('JSON解析失败');

      expect(error).toBeInstanceOf(BaseError);
      expect(error).toBeInstanceOf(ParseError);
      expect(error.message).toBe('JSON解析失败');
      expect(error.type).toBe(ErrorType.PARSE);
      expect(error.name).toBe('ParseError');
    });

    it('应该能够包含原始错误对象', () => {
      const originalError = new SyntaxError('无效的JSON');
      const error = new ParseError('JSON解析失败', originalError);

      expect(error.originalError).toBe(originalError);
    });
  });

  describe('ConfigError', () => {
    it('应该能够创建ConfigError实例', () => {
      const error = new ConfigError('无效的配置参数');

      expect(error).toBeInstanceOf(BaseError);
      expect(error).toBeInstanceOf(ConfigError);
      expect(error.message).toBe('无效的配置参数');
      expect(error.type).toBe(ErrorType.CONFIG);
      expect(error.name).toBe('ConfigError');
    });
  });

  describe('PollingStateError', () => {
    it('应该能够创建PollingStateError实例', () => {
      const error = new PollingStateError('轮询已经在运行');

      expect(error).toBeInstanceOf(Error);
      expect(error).toBeInstanceOf(PollingStateError);
      expect(error.message).toBe('轮询已经在运行');
      expect(error.name).toBe('PollingStateError');
    });

    it('应该包含堆栈跟踪信息', () => {
      const error = new PollingStateError('轮询已经在运行');
      expect(error.stack).toBeDefined();
    });
  });
});
