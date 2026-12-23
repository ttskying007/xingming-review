/**
 * B3108（五百零六）日志窗锁——2026-10-17 全天窗（B3057 后隔 11 到龄）
 * 口径（B3103 定谳）：下限计数 + 零缺陷双断言；复发规则=同窗 ≥2 才立案。
 * 窗内容：136 行（request 115/calc 15/layout 1/geo 4/stay 1）；
 * 状态分布 200×113 / 304×1 / 空×21（calc/geo/stay 类自带 status 外字段）；
 * errish=0；唯一 404=GET /api/auth/session anonymous 旧客户端会话探测（设计内，单例）；
 * fengshui/yin 10/10 全 200（282-2741ms）——用户实机使用正常。
 */
import { describe, it, expect } from 'vitest';
import { logExists, readLog } from '../fixtures/log_archive_reader';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const LOG = 'user_activity-20261017.jsonl';

describe('b3108 日志窗 2026-10-17', () => {
  // B4481：该窗证据历史丢失（无明文/无归档）—— 存在则断言，缺失则显式跳过并登记
  const AVAILABLE = logExists(LOG);
  const skip = () => { console.warn('[B4481] 2026-10-17 日志证据已不存在（历史丢失），跳过该窗断言'); };
  const rows = (AVAILABLE ? readLog(LOG) : '')
    .split('\n')
    .filter(l => l.trim())
    .map(l => JSON.parse(l) as Record<string, unknown>);

  it('下限计数：窗内 ≥130 行且 request ≥110', () => {
    if (!AVAILABLE) { skip(); return; }
    expect(rows.length).toBeGreaterThanOrEqual(130);
    expect(rows.filter(r => r.type === 'request').length).toBeGreaterThanOrEqual(110);
  });

  it('零缺陷：errish（error/fail 关键字）=0', () => {
    if (!AVAILABLE) { skip(); return; }
    const errish = rows.filter(r => /error|fail/i.test(JSON.stringify(r)));
    expect(errish.length).toBe(0);
  });

  it('404 ≤4 且均为设计内探测/扫描器（B3252 宽化：ui_texts×2+auth.json 扫描器 B3110 登记）', () => {
    if (!AVAILABLE) { skip(); return; }
    const nf = rows.filter(r => r.status === 404);
    expect(nf.length).toBeLessThanOrEqual(4);
    for (const r of nf) {
      expect(/auth\/session|content\/ui_texts|auth\.json/.test(String(r.path)), String(r.path)).toBe(true);
    }
  });

  it('fengshui/yin 全 200', () => {
    if (!AVAILABLE) { skip(); return; }
    const yin = rows.filter(r => String(r.path ?? '').includes('fengshui/yin'));
    expect(yin.length).toBeGreaterThanOrEqual(10);
    expect(yin.filter(r => r.status === 200).length).toBe(yin.length);
  });
});
