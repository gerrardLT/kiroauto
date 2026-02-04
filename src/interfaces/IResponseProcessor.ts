import { TempMailResponse } from '../types';

/**
 * 响应处理器接口
 * 负责解析和验证API响应数据
 */
export interface IResponseProcessor {
  /**
   * 处理API响应
   * @param response HTTP响应对象
   * @returns 解析后的临时邮箱数据
   * @throws 当响应无效或解析失败时抛出异常
   */
  process(response: Response): Promise<TempMailResponse>;

  /**
   * 验证响应数据是否包含必需字段
   * @param data 待验证的数据
   * @returns 验证是否通过
   */
  validate(data: any): boolean;

  /**
   * 从原始数据中提取关键字段
   * @param data 原始响应数据
   * @returns 结构化的临时邮箱数据
   */
  extract(data: any): TempMailResponse;
}
