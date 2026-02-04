import { IAPIClient } from '../interfaces';
import { CreateInboxParams, TempMailResponse } from '../types';
import { HTTPError, NetworkError } from '../errors';

/**
 * API客户端实现
 * 负责与临时邮箱API通信
 * 
 * 功能特性:
 * - 发送POST请求到临时邮箱API
 * - 配置请求超时(10秒)
 * - 设置正确的请求头
 * - 验证响应状态码
 * - 处理网络错误和HTTP错误
 * 
 * 验证需求: 1.1, 1.2, 1.3, 1.5
 */
export class APIClient implements IAPIClient {
  private readonly apiUrl = 'https://api.tempmail.lol/v2/inbox/create';
  private readonly timeout = 10000; // 10秒超时

  /**
   * 创建临时邮箱
   * @param params 创建参数(captcha和domain)
   * @returns 临时邮箱响应数据
   * @throws NetworkError 当网络请求失败时
   * @throws HTTPError 当API返回非201状态码时
   * 
   * 验证需求:
   * - 1.1: 向正确的URL发送POST请求
   * - 1.2: 请求体包含captcha和domain参数
   * - 1.3: 验证响应状态码为201
   * - 1.5: 非201状态码抛出包含状态码和错误信息的异常
   */
  async createInbox(params: CreateInboxParams): Promise<TempMailResponse> {
    try {
      // 创建AbortController用于超时控制
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeout);

      try {
        // 发送POST请求
        // 只在domain有值时才包含domain参数
        const requestBody: any = {
          captcha: params.captcha,
        };
        if (params.domain) {
          requestBody.domain = params.domain;
        }

        const response = await fetch(this.apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(requestBody),
          signal: controller.signal,
        });

        // 清除超时定时器
        clearTimeout(timeoutId);

        // 验证响应状态码
        if (response.status !== 201) {
          // 尝试读取响应体以获取错误信息
          let responseBody: any;
          try {
            responseBody = await response.json();
          } catch {
            responseBody = await response.text();
          }

          throw new HTTPError(
            `API returned status ${response.status}: ${response.statusText}`,
            response.status,
            responseBody
          );
        }

        // 解析响应数据
        const data = await response.json() as any;
        
        return {
          email: data.address || data.email, // API返回address字段
          token: data.token,
          createdAt: data.createdAt ? new Date(data.createdAt) : undefined,
          expiresAt: data.expiresAt ? new Date(data.expiresAt) : undefined,
        };
      } finally {
        clearTimeout(timeoutId);
      }
    } catch (error) {
      // 处理超时错误
      if (error instanceof Error && error.name === 'AbortError') {
        throw new NetworkError(
          `Request timeout after ${this.timeout}ms`,
          error
        );
      }

      // 如果已经是我们的自定义错误,直接抛出
      if (error instanceof HTTPError || error instanceof NetworkError) {
        throw error;
      }

      // 其他网络错误
      throw new NetworkError(
        `Network request failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        error instanceof Error ? error : undefined
      );
    }
  }
}
