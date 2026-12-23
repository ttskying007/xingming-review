/**
 * B3077 日志窗锁（B3072 后隔 5 到龄：10-16 终态增量复查）
 * 结论：增量 41 行零新增缺陷。
 * - 10-16 终态 881 行 {request:753, stay:63, calc:44, geo:13, map:4, layout:4}
 * - 唯一 bad 仍=阴宅 520 @ts 1792132019454（B3062 已立案 CF 源站包装单例，同窗仍 1 例维持
 *   ——复发规则=同窗≥2 才升级）
 * - calc 增量 4 条全 ok（store-layout×2 + fengshui-yin ok + xingpan ok）；xingpan 慢例 4 条
 *   （22.0/14.2/34.0/28.9s 均 ok=紫微大盘固有耗时，B3032 观察项沿 maintained）
 * - request ≥400 计数=0；chat_log 无新窗。
 */
import { describe, it, expect } from 'vitest';
import { logExists, readLog } from '../fixtures/log_archive_reader.ts';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '../..');
// B3594：日志保留会压缩 >7 天的日志 → 一律经归档感知读取器（B3487）
const LOG_NAME = 'user_activity-20261016.jsonl';

interface Entry { ts: number; type: string; payload?: { engine?: string; ok?: boolean; status?: number; endpoint?: string; ms?: number } }

describe('B3077 日志窗锁（10-16 终态 881）', () => {
  it('10-16 终态 881 行且类型计数锁定', () => {
    expect(logExists(LOG_NAME)).toBe(true);
    const entries = readLog(LOG_NAME).trim().split('\n').map((l) => JSON.parse(l) as Entry);
    expect(entries.length).toBeGreaterThanOrEqual(881); // B3082 宽化：终态 889
    const byType: Record<string, number> = {};
    for (const e of entries) byType[e.type] = (byType[e.type] || 0) + 1;
    expect(byType['request']).toBeGreaterThanOrEqual(753); // B3082 宽化：终态 761
    expect(byType['calc']).toBeGreaterThanOrEqual(44); // B3252 宽化：活窗（终态 56）
    expect(byType['stay']).toBeGreaterThanOrEqual(63);
  });

  it('唯一 calc bad 仍=阴宅 520 已立案单例（ts 1792132019454，B3062 维持）', () => {
    const entries = readLog(LOG_NAME).trim().split('\n').map((l) => JSON.parse(l) as Entry);
    const bads = entries.filter((e) => e.type === 'calc' && e.payload && e.payload.ok === false);
    expect(bads.length).toBe(1);
    expect(bads[0].ts).toBe(1792132019454);
    expect(bads[0].payload?.engine).toBe('fengshui-yin');
    expect(bads[0].payload?.status).toBe(520);
  });

  it('request ≥400 均属设计内/扫描器清单（B3252 宽化：B3197 域指纹+auth/session+ui_texts）', () => {
    const entries = readLog(LOG_NAME).trim().split('\n').map((l) => JSON.parse(l) as Entry);
    const over = entries.filter((e) => e.type === 'request' && (e.payload?.status ?? 0) >= 400);
    for (const e of over) {
      const p = String(e.payload?.path ?? '');
      expect(/ui_texts|auth\/session|api\/config|api\/graphql|api\/gql|api\/mcp|vendor\/phpunit|auth\.json/.test(p), `未预期 ≥400: ${p}`).toBe(true);
    }
  });

  it('xingpan 慢例维持 ok（≥20s 共 3 条，B3032 观察项）', () => {
    const entries = readLog(LOG_NAME).trim().split('\n').map((l) => JSON.parse(l) as Entry);
    const slowXp = entries.filter((e) => e.type === 'calc' && e.payload?.engine === 'xingpan' && (e.payload.ms ?? 0) > 20000);
    expect(slowXp.length).toBe(3);
    expect(slowXp.every((e) => e.payload?.ok === true)).toBe(true);
  });
});
