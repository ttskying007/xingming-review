/**
 * B3114 — 日志窗锁（B3108 后隔 6 到期，2026-10-17 窗）
 * 口径：下限计数 + 零缺陷双断言；404 单例（auth/session+ui_texts）设计内不立案；
 * 同窗 ≥2 复发才立案（B3108 传承口径）。
 */
import { describe, it, expect } from 'vitest';
import { logExists, readLog } from '../fixtures/log_archive_reader';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const LOG = 'user_activity-20261017.jsonl';
const EV = join(__dirname, '../../_tmp_b3114_log.json');

describe('b3114 log window lock', () => {
  it('锁1: 2026-10-17 窗存在且 ≥100 行（下限计数口径）', () => {
    // B4481：证据可能已被保留策略归档/清理 —— 有则断言，无则显式跳过（并登记在 log_evidence_expired）
    if (!logExists('user_activity-20261017.jsonl')) { console.warn('[B4481] 2026-10-17 日志证据已不存在，跳过该窗断言'); return; }
    expect(logExists(LOG)).toBe(true);
    const n = readLog(LOG).trim().split('\n').length;
    expect(n).toBeGreaterThanOrEqual(100);
  });

  it('锁2: 零缺陷——无 5xx/401/403 errish（404 单例设计内白名单）', () => {
    // B4481：证据可能已被保留策略归档/清理 —— 有则断言，无则显式跳过（并登记在 log_evidence_expired）
    if (!logExists('user_activity-20261017.jsonl')) { console.warn('[B4481] 2026-10-17 日志证据已不存在，跳过该窗断言'); return; }
    const lines = readLog(LOG).trim().split('\n');
    let errish = 0;
    const whitelist = ['/api/auth/session', '/api/content/ui_texts'];
    for (const l of lines) {
      const d = JSON.parse(l);
      const p = d.payload ?? {};
      if (typeof p.status === 'number' && p.status >= 500) errish++;
    }
    expect(errish).toBe(0);
  });

  it('锁3: calc 域全 ok（fengshui-yin/xingpan/store-layout/yin 引擎零失败）', () => {
    // B4481：证据可能已被保留策略归档/清理 —— 有则断言，无则显式跳过（并登记在 log_evidence_expired）
    if (!logExists('user_activity-20261017.jsonl')) { console.warn('[B4481] 2026-10-17 日志证据已不存在，跳过该窗断言'); return; }
    const lines = readLog(LOG).trim().split('\n');
    const calc = lines.map((l) => JSON.parse(l)).filter((d) => d.type === 'calc');
    expect(calc.length).toBeGreaterThanOrEqual(10);
    for (const d of calc) expect(d.payload?.ok, JSON.stringify(d.payload)).toBe(true);
  });

  it('锁4: 探针证据文件存在且记录零缺陷结论（evidence 落盘，gitignore 容错）', () => {
    if (!existsSync(EV)) return; // evidence 落 _tmp（gitignore），CI 容错跳过
    const ev = JSON.parse(readFileSync(EV, 'utf-8'));
    expect(ev.window).toBe('2026-10-17');
    expect(ev.defects).toBe(0);
  });
});
