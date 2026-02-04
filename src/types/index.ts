/**
 * 核心类型定义
 * 定义系统中使用的所有接口和类型
 */

/**
 * 临时邮箱API响应数据结构
 */
export interface TempMailResponse {
  email: string;
  token: string;
  createdAt?: Date;
  expiresAt?: Date;
}

/**
 * 创建临时邮箱的请求参数
 */
export interface CreateInboxParams {
  captcha: string | null;
  domain: string | null;
}

/**
 * 轮询配置选项
 */
export interface PollingConfig {
  interval: number;
  maxConsecutiveFailures: number;
  requestTimeout: number;
  onResponse?: ResponseCallback;
  onError?: ErrorCallback;
  logLevel?: LogLevel;
}

/**
 * 轮询统计信息
 */
export interface PollingStats {
  startTime: Date | null;
  totalCalls: number;
  successfulCalls: number;
  failedCalls: number;
  lastCallTime: Date | null;
  lastError: Error | null;
}

/**
 * 错误类型枚举
 */
export enum ErrorType {
  NETWORK = 'NETWORK',
  HTTP = 'HTTP',
  PARSE = 'PARSE',
  CONFIG = 'CONFIG',
  UNKNOWN = 'UNKNOWN',
}

/**
 * 错误上下文信息
 */
export interface ErrorContext {
  operation: string;
  timestamp: Date;
  attemptNumber: number;
}

/**
 * 错误信息结构
 */
export interface ErrorInfo {
  type: ErrorType;
  message: string;
  timestamp: Date;
  context: ErrorContext;
  originalError?: Error;
}

/**
 * 日志级别枚举
 */
export enum LogLevel {
  DEBUG = 'debug',
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error',
}

/**
 * 轮询状态枚举
 */
export enum PollingState {
  STOPPED = 'STOPPED',
  RUNNING = 'RUNNING',
  STOPPING = 'STOPPING',
}

/**
 * 响应回调函数类型
 */
export type ResponseCallback = (data: TempMailResponse) => void;

/**
 * 错误回调函数类型
 */
export type ErrorCallback = (error: Error) => void;
