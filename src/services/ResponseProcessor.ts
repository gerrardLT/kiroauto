import { IResponseProcessor } from '../interfaces/IResponseProcessor';
import { TempMailResponse } from '../types';
import { ParseError, HTTPError } from '../errors/CustomErrors';
import { ILogger } from '../interfaces/ILogger';

/**
 * 响应处理器实现
 * 负责解析和验证API响应数据
 */
export class ResponseProcessor implements IResponseProcessor {
  constructor(private readonly logger: ILogger) {}

  /**
   * 处理API响应
   * @param response HTTP响应对象
   * @returns 解析后的临时邮箱数据
   * @throws ParseError 当响应数据格式不正确时
   * @throws HTTPError 当响应状态码不是201时
   */
  async process(response: Response): Promise<TempMailResponse> {
    this.logger.debug('开始处理API响应', {
      status: response.status,
      statusText: response.statusText,
    });

    // 验证状态码
    if (response.status !== 201) {
      const errorMessage = `API返回非201状态码: ${response.status}`;
      this.logger.error(errorMessage, undefined, {
        status: response.status,
        statusText: response.statusText,
      });
      throw new HTTPError(errorMessage, response.status);
    }

    // 解析JSON响应体
    let data: any;
    try {
      data = await response.json();
      this.logger.debug('成功解析JSON响应', { data });
    } catch (error) {
      const errorMessage = '无法解析JSON响应体';
      this.logger.error(errorMessage, error as Error);
      throw new ParseError(errorMessage, error as Error);
    }

    // 验证必需字段
    if (!this.validate(data)) {
      const errorMessage = '响应数据缺少必需字段(email或token)';
      this.logger.error(errorMessage, undefined, { data });
      throw new ParseError(errorMessage);
    }

    // 提取并返回结构化数据
    const result = this.extract(data);
    this.logger.info('成功处理API响应', {
      email: result.email,
      hasToken: !!result.token,
    });

    return result;
  }

  /**
   * 验证响应数据是否包含必需字段
   * @param data 待验证的数据
   * @returns 验证是否通过
   */
  validate(data: any): boolean {
    if (!data || typeof data !== 'object') {
      this.logger.debug('验证失败: 数据不是对象', { data });
      return false;
    }

    // 检查email字段(APIClient已经将address转换为email)
    const hasEmail = typeof data.email === 'string' && data.email.length > 0;
    const hasToken = typeof data.token === 'string' && data.token.length > 0;

    const isValid = hasEmail && hasToken;
    this.logger.debug('数据验证结果', {
      hasEmail,
      hasToken,
      isValid,
    });

    return isValid;
  }

  /**
   * 从原始数据中提取关键字段
   * @param data 原始响应数据
   * @returns 结构化的临时邮箱数据
   */
  extract(data: any): TempMailResponse {
    const result: TempMailResponse = {
      email: data.address || data.email, // API返回address字段
      token: data.token,
    };

    // 提取可选字段
    if (data.createdAt) {
      result.createdAt = new Date(data.createdAt);
    }

    if (data.expiresAt) {
      result.expiresAt = new Date(data.expiresAt);
    }

    this.logger.debug('提取响应数据字段', {
      email: result.email,
      hasCreatedAt: !!result.createdAt,
      hasExpiresAt: !!result.expiresAt,
    });

    return result;
  }
}
