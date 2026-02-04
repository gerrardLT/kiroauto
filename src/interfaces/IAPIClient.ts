import { CreateInboxParams, TempMailResponse } from '../types';

/**
 * API客户端接口
 * 负责与临时邮箱API通信
 */
export interface IAPIClient {
  /**
   * 创建临时邮箱
   * @param params 创建参数
   * @returns 临时邮箱响应数据
   * @throws 当API调用失败时抛出异常
   */
  createInbox(params: CreateInboxParams): Promise<TempMailResponse>;
}
