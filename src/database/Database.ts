/**
 * 数据库管理模块
 * 使用SQLite存储轮询结果
 */

import Database from 'better-sqlite3';
import { TempMailResponse } from '../types';

export interface EmailRecord {
  id: number;
  email: string;
  token: string;
  timestamp: string;
  createdAt: string;
}

export interface StatsRecord {
  id: number;
  totalCalls: number;
  successfulCalls: number;
  failedCalls: number;
  consecutiveFailures: number;
  timestamp: string;
}

export class EmailDatabase {
  private db: Database.Database;

  constructor(dbPath: string = 'tempmail.db') {
    this.db = new Database(dbPath);
    this.initTables();
  }

  /**
   * 初始化数据库表
   */
  private initTables(): void {
    // 邮箱记录表
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS emails (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL,
        token TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        createdAt TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 统计记录表
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS stats (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        totalCalls INTEGER NOT NULL,
        successfulCalls INTEGER NOT NULL,
        failedCalls INTEGER NOT NULL,
        consecutiveFailures INTEGER NOT NULL,
        timestamp TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 创建索引
    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_emails_timestamp ON emails(timestamp);
      CREATE INDEX IF NOT EXISTS idx_stats_timestamp ON stats(timestamp);
    `);
  }

  /**
   * 保存邮箱记录
   */
  saveEmail(data: TempMailResponse): void {
    const stmt = this.db.prepare(`
      INSERT INTO emails (email, token, timestamp)
      VALUES (?, ?, ?)
    `);

    stmt.run(data.email, data.token, new Date().toISOString());
  }

  /**
   * 获取最近的邮箱记录
   */
  getRecentEmails(limit: number = 10): EmailRecord[] {
    const stmt = this.db.prepare(`
      SELECT * FROM emails
      ORDER BY createdAt DESC
      LIMIT ?
    `);

    return stmt.all(limit) as EmailRecord[];
  }

  /**
   * 获取所有邮箱记录
   */
  getAllEmails(): EmailRecord[] {
    const stmt = this.db.prepare(`
      SELECT * FROM emails
      ORDER BY createdAt DESC
    `);

    return stmt.all() as EmailRecord[];
  }

  /**
   * 根据邮箱地址搜索
   */
  searchByEmail(email: string): EmailRecord[] {
    const stmt = this.db.prepare(`
      SELECT * FROM emails
      WHERE email LIKE ?
      ORDER BY createdAt DESC
    `);

    return stmt.all(`%${email}%`) as EmailRecord[];
  }

  /**
   * 保存统计记录
   */
  saveStats(stats: {
    totalCalls: number;
    successfulCalls: number;
    failedCalls: number;
    consecutiveFailures: number;
  }): void {
    const stmt = this.db.prepare(`
      INSERT INTO stats (totalCalls, successfulCalls, failedCalls, consecutiveFailures)
      VALUES (?, ?, ?, ?)
    `);

    stmt.run(
      stats.totalCalls,
      stats.successfulCalls,
      stats.failedCalls,
      stats.consecutiveFailures
    );
  }

  /**
   * 获取最近的统计记录
   */
  getRecentStats(limit: number = 100): StatsRecord[] {
    const stmt = this.db.prepare(`
      SELECT * FROM stats
      ORDER BY timestamp DESC
      LIMIT ?
    `);

    return stmt.all(limit) as StatsRecord[];
  }

  /**
   * 获取统计摘要
   */
  getStatsSummary(): {
    totalEmails: number;
    totalCalls: number;
    successRate: number;
  } {
    const emailCount = this.db
      .prepare('SELECT COUNT(*) as count FROM emails')
      .get() as { count: number };

    const latestStats = this.db
      .prepare('SELECT * FROM stats ORDER BY timestamp DESC LIMIT 1')
      .get() as StatsRecord | undefined;

    const totalCalls = latestStats?.totalCalls || 0;
    const successfulCalls = latestStats?.successfulCalls || 0;
    const successRate = totalCalls > 0 ? (successfulCalls / totalCalls) * 100 : 0;

    return {
      totalEmails: emailCount.count,
      totalCalls,
      successRate: Math.round(successRate * 100) / 100,
    };
  }

  /**
   * 清空所有数据
   */
  clearAll(): void {
    this.db.exec('DELETE FROM emails');
    this.db.exec('DELETE FROM stats');
  }

  /**
   * 关闭数据库连接
   */
  close(): void {
    this.db.close();
  }
}
