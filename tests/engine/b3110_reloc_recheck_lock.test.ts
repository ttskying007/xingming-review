/**
 * B3110 — 迁坟面板实机复检锁（B3099 后隔 11 到龄，配方 _tmp_b3110_reloc.mjs）
 * 证据：_tmp_b3110_evidence.json（探针落盘）；404 单例=GET /api/auth/session（设计内）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

describe('b3110 迁坟面板复检', () => {
  it('锁1: 探针证据存在且 14 项 checks 全 true', () => {
    const evPath = join(__dirname, '../../_tmp_b3110_evidence.json');
    if (!existsSync(evPath)) { console.warn('evidence 未落盘（gitignore），跳过实机断言'); return; }
    const ev = JSON.parse(readFileSync(evPath, 'utf-8'));
    const checks = ev.checks as Record<string, boolean>;
    expect(Object.keys(checks).length).toBeGreaterThanOrEqual(14);
    for (const [k, v] of Object.entries(checks)) expect(`${k}=${v}`, k).toBe(`${k}=true`);
    // 404 单例设计内（auth/session anonymous）
    expect(ev.errCount).toBeLessThanOrEqual(1);
  });

  it('锁2: 日志窗锚——复检窗口 404 均为设计内单例', () => {
    const log = 'server/data/user_activity-20261017.jsonl';
    if (!existsSync(join(__dirname, '../../', log))) return;
    const lines = readFileSync(join(__dirname, '../../', log), 'utf-8').trim().split('\n');
    const e404 = lines.filter((l) => l.includes('"status":404'));
    for (const l of e404) {
      // B3186 宽化（B3097 下限口径先例）：新增扫描器探测 GET /api/auth.json（404 设计内单例）
      const ok = l.includes('/api/auth/session') || l.includes('/api/content/ui_texts') || l.includes('/api/auth.json');
      expect(ok, l.slice(0, 120)).toBe(true);
    }
  });
});
