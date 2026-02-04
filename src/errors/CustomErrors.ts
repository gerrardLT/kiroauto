import { ErrorType } from '../types';

/**
 * 基础自定义错误类
 */
export class BaseError extends Error {
  public readonly type: ErrorType;
  public readonly timestamp: Date;

  constructor(message: string, type: ErrorType) {
    super(message);
    this.name = this.constructor.name;
    this.type = type;
    this.timestamp = new Date();
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * 网络错误
 */
export class NetworkError extends BaseError {
  constructor(message: string, public readonly originalError?: Error) {
    super(message, ErrorType.NETWORK);
  }
}

/**
 * HTTP错误
 */
export class HTTPError extends BaseError {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly responseBody?: any
  ) {
    super(message, ErrorType.HTTP);
  }
}

/**
 * 解析错误
 */
export class ParseError extends BaseError {
  constructor(message: string, public readonly originalError?: Error) {
    super(message, ErrorType.PARSE);
  }
}

/**
 * 配置错误
 */
export class ConfigError extends BaseError {
  constructor(message: string) {
    super(message, ErrorType.CONFIG);
  }
}

/**
 * 轮询状态错误
 */
export class PollingStateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PollingStateError';
    Error.captureStackTrace(this, this.constructor);
  }
}
