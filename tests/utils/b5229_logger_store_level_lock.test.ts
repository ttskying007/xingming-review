/**
 * B5229 —— **注释与实现不一致**：`logger` 注释写「默认 INFO 起存，DEBUG 只打控制台」，代码是 `DEBUG`。
 *
 * 现场：`private storeLevel: LogLevel = LogLevel.DEBUG;` 上一行注释却是
 * 「存储级别：低于此级别的日志不进入存储（默认 INFO 起存，DEBUG 只打控制台）」。
 * 影响被 B5217 放大：13 处业务 `console.*` 改成 `logger.debug` 后，**每次分析新增十余条 DEBUG**，
 * 它们会进 800 条环形缓冲（把真正的 WARN/ERROR 挤出去）、每 2s 节流持久化到
 * `localStorage['xmsy_logs_v1']`、并通知订阅者 ⇒ 无谓存储抖动 + 真错误更易丢失。
 */
import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import { logger, LogLevel } from '../../src/utils/logger.ts';

describe('B5229 logger 存储级别与注释一致', () => {
  beforeEach(() => {
    logger.clearLogs?.();
  });

  it('① 默认 INFO 起存：debug 不进缓冲', () => {
    const before = logger.getLogs().length;
    logger.debug('b5229', 'debug-should-not-store');
    expect(logger.getLogs().length).toBe(before);
  });

  it('② 反证·info/warn 仍然入库（不是"什么都不存"）', () => {
    const before = logger.getLogs().length;
    logger.info('b5229', 'info-should-store');
    logger.warn('b5229', 'warn-should-store');
    const after = logger.getLogs().filter((e) => e.module === 'b5229');
    expect(logger.getLogs().length).toBeGreaterThan(before);
    expect(after.length).toBeGreaterThanOrEqual(2);
  });

  it('③ 源码：storeLevel 默认值必须是 INFO（与注释同义）', () => {
    const s = fs.readFileSync('src/utils/logger.ts', 'utf8');
    expect(s).toContain('private storeLevel: LogLevel = LogLevel.INFO;');
    expect(s).not.toContain('private storeLevel: LogLevel = LogLevel.DEBUG;');
    // 注释仍然描述"默认 INFO 起存"
    expect(s).toContain('默认 INFO 起存');
    expect(LogLevel.INFO).toBe(1);
  });
});
