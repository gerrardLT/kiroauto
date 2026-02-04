/**
 * 间隔管理器接口
 * 负责管理和验证轮询间隔配置
 */
export interface IIntervalManager {
  /**
   * 获取当前轮询间隔（毫秒）
   * @returns 间隔时间（毫秒）
   */
  getInterval(): number;

  /**
   * 设置新的轮询间隔
   * @param seconds 间隔时间（秒）
   * @throws 当间隔值无效时抛出异常
   */
  setInterval(seconds: number): void;

  /**
   * 验证间隔值是否有效
   * @param seconds 待验证的间隔值（秒）
   * @returns 验证是否通过
   */
  validateInterval(seconds: number): boolean;
}
