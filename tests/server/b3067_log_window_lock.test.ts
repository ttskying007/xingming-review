/**
 * B3067 日志窗锁（B3057 后隔 10 到龄：2026-10-14/15/16 三窗）
 * 结论：三窗零新缺陷。
 * - 10-14：1322 行 {request:1141, calc:47 全 ok, layout:7, geo:13, stay:109, map:5}
 * - 10-15：292 行 {request:232, stay:41, calc:15 全 ok, geo:3, layout:1}
 * - 10-16：809 行 {request:703, stay:50, calc:39（38 ok+1 bad）, geo:11, map:4, layout:2}
 * - 唯一 bad=阴宅 520 @ts 1792132019454（/api/fengshui/yin phase=error server 520「阴宅分析请求失败」）
 *   =B3062 已立案 CF 源站包装单例（同 ts 复发零新例，复发规则=同窗≥2 才升级）。
 * - prod err log 陈旧（8-22）；chat_log 无新窗；401×N 扫描器噪音照旧设计内。
 */
import { describe, it, expect } from 'vitest';
import { logExists, readLog } from '../fixtures/log_archive_reader.ts';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '../..');
// B3594：日志保留会压缩 >7 天的日志 → 一律经归档感知读取器（B3487）
const LOG_NAME = 'user_activity-20261016.jsonl';

interface Entry { ts: number; type: string; payload?: { engine?: string; ok?: boolean; status?: number; endpoint?: string; phase?: string } }

describe('B3067 日志窗锁（10-16 窗结构）', () => {
  it('10-16 日志文件存在且可解析', () => {
    expect(logExists(LOG_NAME)).toBe(true);
    const lines = readLog(LOG_NAME).trim().split('\n');
    expect(lines.length).toBeGreaterThanOrEqual(800);
  });

  it('唯一 calc bad=阴宅 520 已立案单例（ts 1792132019454，B3062）', () => {
    const lines = readLog(LOG_NAME).trim().split('\n');
    const bads = lines.map((l) => JSON.parse(l) as Entry).filter((e) => e.type === 'calc' && e.payload && e.payload.ok === false);
    expect(bads.length).toBe(1);
    expect(bads[0].ts).toBe(1792132019454);
    expect(bads[0].payload?.engine).toBe('fengshui-yin');
    expect(bads[0].payload?.status).toBe(520);
  });

  it('10-16 calc 总数 ≥39（B3067 时点 38 ok+1 bad；B3072 晚窗 store-layout 增至 40）', () => {
    const lines = readLog(LOG_NAME).trim().split('\n');
    const calcs = lines.map((l) => JSON.parse(l) as Entry).filter((e) => e.type === 'calc');
    expect(calcs.length).toBeGreaterThanOrEqual(39);
  });
});
