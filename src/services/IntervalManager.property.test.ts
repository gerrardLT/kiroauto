import * as fc from 'fast-check';
import { IntervalManager } from './IntervalManager';
import { ConfigError } from '../errors';

/**
 * IntervalManager属性测试
 * 
 * 使用fast-check进行基于属性的测试,验证通用正确性属性
 * 
 * Feature: tempmail-polling
 */

describe('IntervalManager - Property Tests', () => {
  /**
   * 属性9: 间隔配置验证
   * 对于任意提供的间隔值,只有正数应该被接受,零和负数应该抛出配置错误异常
   * 
   * 验证需求: 4.2, 4.3
   */
  describe('Property 9: 间隔配置验证', () => {
    test('正数间隔应该被接受', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 3600 }), // 有效范围内的正数
          (interval) => {
            // 创建IntervalManager不应该抛出异常
            expect(() => new IntervalManager(interval)).not.toThrow();
            
            const manager = new IntervalManager(interval);
            // 验证间隔被正确设置
            expect(manager.getInterval()).toBe(interval * 1000);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('零和负数应该抛出ConfigError', () => {
      fc.assert(
        fc.property(
          fc.integer({ max: 0 }), // 零和负数
          (interval) => {
            // 应该抛出ConfigError
            expect(() => new IntervalManager(interval)).toThrow(ConfigError);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('超出最大值的间隔应该抛出ConfigError', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 3601, max: 10000 }), // 超过最大值
          (interval) => {
            // 应该抛出ConfigError
            expect(() => new IntervalManager(interval)).toThrow(ConfigError);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('validateInterval方法应该正确验证所有间隔值', () => {
      const manager = new IntervalManager();
      
      fc.assert(
        fc.property(
          fc.integer({ min: -1000, max: 10000 }),
          (interval) => {
            const isValid = manager.validateInterval(interval);
            
            // 只有在1到3600之间的正数才应该有效
            if (interval >= 1 && interval <= 3600) {
              expect(isValid).toBe(true);
            } else {
              expect(isValid).toBe(false);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * 属性10: 间隔单位转换
   * 对于任意以秒为单位提供的间隔值,内部应该正确转换为毫秒(乘以1000)
   * 
   * 验证需求: 4.5
   */
  describe('Property 10: 间隔单位转换', () => {
    test('秒应该正确转换为毫秒', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 3600 }),
          (seconds) => {
            const manager = new IntervalManager(seconds);
            const intervalMs = manager.getInterval();
            
            // 验证转换: 秒 * 1000 = 毫秒
            expect(intervalMs).toBe(seconds * 1000);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('setInterval应该正确转换秒为毫秒', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 3600 }),
          fc.integer({ min: 1, max: 3600 }),
          (initialSeconds, newSeconds) => {
            const manager = new IntervalManager(initialSeconds);
            manager.setInterval(newSeconds);
            
            const intervalMs = manager.getInterval();
            
            // 验证新间隔被正确转换
            expect(intervalMs).toBe(newSeconds * 1000);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('默认间隔应该是60秒(60000毫秒)', () => {
      const manager = new IntervalManager();
      expect(manager.getInterval()).toBe(60000);
    });
  });

  /**
   * 额外属性测试: setInterval的幂等性和一致性
   */
  describe('Additional Properties: setInterval behavior', () => {
    test('多次设置相同间隔应该保持一致', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 3600 }),
          (interval) => {
            const manager = new IntervalManager();
            
            // 多次设置相同值
            manager.setInterval(interval);
            const firstValue = manager.getInterval();
            
            manager.setInterval(interval);
            const secondValue = manager.getInterval();
            
            // 应该保持一致
            expect(firstValue).toBe(secondValue);
            expect(firstValue).toBe(interval * 1000);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('setInterval应该覆盖之前的值', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 3600 }),
          fc.integer({ min: 1, max: 3600 }),
          (interval1, interval2) => {
            fc.pre(interval1 !== interval2); // 确保两个值不同
            
            const manager = new IntervalManager(interval1);
            expect(manager.getInterval()).toBe(interval1 * 1000);
            
            manager.setInterval(interval2);
            expect(manager.getInterval()).toBe(interval2 * 1000);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
