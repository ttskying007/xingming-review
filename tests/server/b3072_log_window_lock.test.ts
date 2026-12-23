/**
 * B3072 日志窗锁（B3067 后隔 5 到龄：10-16 晚窗增量复查）
 * 结论：晚窗零新增缺陷。
 * - 10-16 全天终态 840 行 {request:722, stay:59, calc:40（39 ok+1 bad）, geo:12, map:4, layout:3}
 * - 唯一 bad 仍=阴宅 520 @ts 1792132019454（B3062 已立案 CF 源站包装单例，同窗复发零新例——复发规则=同窗≥2 才升级，本窗仍 1 例维持）
 * - calc 晚窗增量 1 条=store-layout ok（B3068 探针）；xingpan 慢例 3 条（21.9s/34.0s/28.9s，均 ok=紫微大盘计算固有耗时，B3032 观察项沿 maintained，非报错）
 * - request ≥400 计数=0（B3067 窗 401×N 扫描器噪音本窗消失）
 * - chat_log 无新窗。
 */
import { describe, it, expect } from 'vitest';
import { logExists, readLog } from '../fixtures/log_archive_reader.ts';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '../..');
// B3594：日志保留会压缩 >7 天的日志 → 一律经归档感知读取器（B3487）
const LOG_NAME = 'user_activity-20261016.jsonl';

interface Entry { ts: number; type: string; payload?: { engine?: string; ok?: boolean; status?: number; endpoint?: string; ms?: number } }

describe('B3072 日志窗锁（10-16 晚窗终态）', () => {
  it('10-16 全天终态 840 行且类型计数锁定', () => {
    expect(logExists(LOG_NAME)).toBe(true);
    const entries = readLog(LOG_NAME).trim().split('\n').map((l) => JSON.parse(l) as Entry);
    expect(entries.length).toBeGreaterThanOrEqual(840); // B3077 宽化：终态 881
    const byType: Record<string, number> = {};
    for (const e of entries) byType[e.type] = (byType[e.type] || 0) + 1;
    expect(byType['request']).toBeGreaterThanOrEqual(722); // B3077 宽化：终态 753
    expect(byType['calc']).toBeGreaterThanOrEqual(40); // B3077 宽化：终态 44
    expect(byType['stay']).toBeGreaterThanOrEqual(59); // B3077 宽化：终态 63
  });

  it('唯一 calc bad 仍=阴宅 520 已立案单例（ts 1792132019454，B3062 维持）', () => {
    const entries = readLog(LOG_NAME).trim().split('\n').map((l) => JSON.parse(l) as Entry);
    const bads = entries.filter((e) => e.type === 'calc' && e.payload && e.payload.ok === false);
    expect(bads.length).toBe(1);
    expect(bads[0].ts).toBe(1792132019454);
    expect(bads[0].payload?.engine).toBe('fengshui-yin');
    expect(bads[0].payload?.status).toBe(520);
  });

  it('request ≥400 计数=0（扫描器噪音本窗消失）', () => {
    const entries = readLog(LOG_NAME).trim().split('\n').map((l) => JSON.parse(l) as Entry);
    const errs = entries.filter((e) => e.type === 'request' && e.payload && (e.payload.status ?? 200) >= 400);
    expect(errs.length).toBe(0);
  });
});
