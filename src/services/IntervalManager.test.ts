import { IntervalManager } from './IntervalManager';
import { ConfigError } from '../errors';

/**
 * IntervalManager单元测试
 * 
 * 测试特定示例、边缘情况和错误条件
 * 
 * 验证需求: 4.1, 4.2, 4.3, 4.4
 */

describe('IntervalManager', () => {
  describe('构造函数', () => {
    /**
     * 测试默认间隔值
     * 验证需求: 4.4
     */
    test('应该使用默认间隔60秒(60000毫秒)', () => {
      const manager = new IntervalManager();
      expect(manager.getInterval()).toBe(60000);
    });

    /**
     * 测试有效间隔设置
     * 验证需求: 4.1
     */
    test('应该接受有效的间隔值', () => {
      const testCases = [
        { seconds: 1, expectedMs: 1000 },
        { seconds: 30, expectedMs: 30000 },
        { seconds: 60, expectedMs: 60000 },
        { seconds: 300, expectedMs: 300000 },
        { seconds: 3600, expectedMs: 3600000 },
      ];

      testCases.forEach(({ seconds, expectedMs }) => {
        const manager = new IntervalManager(seconds);
        expect(manager.getInterval()).toBe(expectedMs);
      });
    });

    /**
     * 测试无效间隔 - 零
     * 验证需求: 4.2, 4.3
     */
    test('应该拒绝零间隔', () => {
      expect(() => new IntervalManager(0)).toThrow(ConfigError);
      expect(() => new IntervalManager(0)).toThrow(/Invalid interval/);
    });

    /**
     * 测试无效间隔 - 负数
     * 验证需求: 4.2, 4.3
     */
    test('应该拒绝负数间隔', () => {
      const negativeValues = [-1, -10, -100];
      
      negativeValues.forEach((value) => {
        expect(() => new IntervalManager(value)).toThrow(ConfigError);
        expect(() => new IntervalManager(value)).toThrow(/Invalid interval/);
      });
    });

    /**
     * 测试无效间隔 - 过大值
     * 验证需求: 4.2, 4.3
     */
    test('应该拒绝超过最大值的间隔', () => {
      const tooLargeValues = [3601, 5000, 10000];
      
      tooLargeValues.forEach((value) => {
        expect(() => new IntervalManager(value)).toThrow(ConfigError);
        expect(() => new IntervalManager(value)).toThrow(/Invalid interval/);
      });
    });

    /**
     * 测试边界值
     */
    test('应该接受最小和最大边界值', () => {
      // 最小值: 1秒
      const minManager = new IntervalManager(1);
      expect(minManager.getInterval()).toBe(1000);

      // 最大值: 3600秒
      const maxManager = new IntervalManager(3600);
      expect(maxManager.getInterval()).toBe(3600000);
    });
  });

  describe('getInterval', () => {
    test('应该返回当前间隔(毫秒)', () => {
      const manager = new IntervalManager(120);
      expect(manager.getInterval()).toBe(120000);
    });

    test('应该返回最新设置的间隔', () => {
      const manager = new IntervalManager(60);
      expect(manager.getInterval()).toBe(60000);
      
      manager.setInterval(90);
      expect(manager.getInterval()).toBe(90000);
    });
  });

  describe('setInterval', () => {
    /**
     * 测试设置有效间隔
     * 验证需求: 4.1
     */
    test('应该成功设置有效的新间隔', () => {
      const manager = new IntervalManager(60);
      
      manager.setInterval(120);
      expect(manager.getInterval()).toBe(120000);
      
      manager.setInterval(30);
      expect(manager.getInterval()).toBe(30000);
    });

    /**
     * 测试设置无效间隔
     * 验证需求: 4.2, 4.3
     */
    test('应该拒绝无效的间隔值', () => {
      const manager = new IntervalManager(60);
      
      // 零
      expect(() => manager.setInterval(0)).toThrow(ConfigError);
      
      // 负数
      expect(() => manager.setInterval(-10)).toThrow(ConfigError);
      
      // 过大
      expect(() => manager.setInterval(5000)).toThrow(ConfigError);
      
      // 验证原值未被改变
      expect(manager.getInterval()).toBe(60000);
    });

    test('设置失败后应该保持原值', () => {
      const manager = new IntervalManager(100);
      const originalInterval = manager.getInterval();
      
      try {
        manager.setInterval(-1);
      } catch (error) {
        // 预期会抛出异常
      }
      
      // 验证间隔未被改变
      expect(manager.getInterval()).toBe(originalInterval);
    });
  });

  describe('validateInterval', () => {
    let manager: IntervalManager;

    beforeEach(() => {
      manager = new IntervalManager();
    });

    /**
     * 测试有效间隔验证
     * 验证需求: 4.2
     */
    test('应该验证有效的间隔值为true', () => {
      const validValues = [1, 10, 60, 300, 1800, 3600];
      
      validValues.forEach((value) => {
        expect(manager.validateInterval(value)).toBe(true);
      });
    });

    /**
     * 测试无效间隔验证
     * 验证需求: 4.2, 4.3
     */
    test('应该验证无效的间隔值为false', () => {
      const invalidValues = [
        0,      // 零
        -1,     // 负数
        -100,   // 负数
        0.5,    // 小于最小值
        3601,   // 超过最大值
        10000,  // 超过最大值
      ];
      
      invalidValues.forEach((value) => {
        expect(manager.validateInterval(value)).toBe(false);
      });
    });

    test('应该正确验证边界值', () => {
      // 边界内
      expect(manager.validateInterval(1)).toBe(true);
      expect(manager.validateInterval(3600)).toBe(true);
      
      // 边界外
      expect(manager.validateInterval(0)).toBe(false);
      expect(manager.validateInterval(3601)).toBe(false);
    });
  });

  describe('单位转换', () => {
    /**
     * 测试秒到毫秒的转换
     * 验证需求: 4.5
     */
    test('应该正确将秒转换为毫秒', () => {
      const testCases = [
        { seconds: 1, expectedMs: 1000 },
        { seconds: 5, expectedMs: 5000 },
        { seconds: 60, expectedMs: 60000 },
        { seconds: 600, expectedMs: 600000 },
      ];

      testCases.forEach(({ seconds, expectedMs }) => {
        const manager = new IntervalManager(seconds);
        expect(manager.getInterval()).toBe(expectedMs);
      });
    });

    test('转换应该精确(无浮点误差)', () => {
      const manager = new IntervalManager(123);
      expect(manager.getInterval()).toBe(123000);
      expect(manager.getInterval()).not.toBe(123000.1);
    });
  });

  describe('错误消息', () => {
    test('ConfigError应该包含有用的错误信息', () => {
      try {
        new IntervalManager(-5);
        fail('应该抛出异常');
      } catch (error) {
        expect(error).toBeInstanceOf(ConfigError);
        expect((error as Error).message).toContain('Invalid interval');
        expect((error as Error).message).toContain('-5');
      }
    });

    test('setInterval的错误应该包含有用的信息', () => {
      const manager = new IntervalManager();
      
      try {
        manager.setInterval(5000);
        fail('应该抛出异常');
      } catch (error) {
        expect(error).toBeInstanceOf(ConfigError);
        expect((error as Error).message).toContain('5000');
      }
    });
  });
});
