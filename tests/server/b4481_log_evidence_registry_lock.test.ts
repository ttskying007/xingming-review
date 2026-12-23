/**
 * B4481 —— 日志证据缺失**必须登记**（否则"证据没了"与"真的发现缺陷"完全同形）
 *
 * 现场（2026-11-16 全量 `tests/server`）：6 个历史窗锁全红，查证发现
 * `user_activity-20261017.jsonl` 既无明文也无归档（归档止于 10-16、明文自 10-18 起）——历史丢失。
 * 其中两个锁（b3103/b3108）还在模块级 `readLog(...)`，连"跳过"的机会都没有（直接套件失败）。
 *
 * 处置：①六锁统一改走 `log_archive_reader`（明文/`.gz` 皆可）；②缺失时**显式跳过 + 登记**在
 * `tests/fixtures/log_evidence_expired.ts`（窗口名/发现日期/原因）。
 *
 * 判据：
 *  ① 登记表每条都有 ≥20 字的原因与 ISO 发现日期；
 *  ② 登记表里的窗口**确实不存在**（若被恢复，锁会红 ⇒ 提醒删登记，避免"登记腐化"）；
 *  ③ **全仓普查**：`tests/**` 中出现的 `user_activity-YYYYMMDD.jsonl` / `client_errors-YYYY-MM-DD.jsonl`
 *     字面量，必须满足 `available` 或 `registered-missing`；`unregistered-missing` 一律失败；
 *  ④ 三态纯函数语义（含反证：未登记且不存在 ⇒ unregistered-missing）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { logExists } from '../fixtures/log_archive_reader';
import { LOG_EVIDENCE_EXPIRED, classifyEvidence } from '../fixtures/log_evidence_expired';

const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));

describe('B4481 日志证据缺失登记', () => {
  it('① 登记表字段完整（原因 ≥20 字）', () => {
    const entries = Object.entries(LOG_EVIDENCE_EXPIRED);
    expect(entries.length).toBeGreaterThanOrEqual(1);
    for (const [name, e] of entries) {
      expect(name, name).toMatch(/\.jsonl$/);
      expect(e.reason.length).toBeGreaterThanOrEqual(20);
      expect(Number.isFinite(Date.parse(e.foundAt)), `${name} foundAt`).toBe(true);
    }
  });

  it('② 反证：登记过的窗口必须仍然不存在（被恢复则要求删登记）', () => {
    for (const name of Object.keys(LOG_EVIDENCE_EXPIRED)) {
      expect(logExists(name), `${name} 已存在 ⇒ 请从登记表移除`).toBe(false);
    }
  });

  it('③ 全仓普查：经 log_archive_reader 读取的窗口名不得"未登记就缺失"', () => {
    /**
     * 只查**真正被当作证据读取**的名字（`readLog('…')` / `logExists('…')`）。
     * 排除"负例字面量"——例如 b4461 用 `20261120` 断言"区间内没有日志文件"，
     * 那类名字**本来就不该存在**（把它算进来会把判据变成噪音，B4099 同族）。
     */
    const files = walk('tests').filter((f) => /\.(ts|tsx)$/.test(f));
    const names = new Set<string>();
    for (const f of files) {
      const t = fs.readFileSync(f, 'utf8');
      for (const m of t.matchAll(/(?:readLog|logExists)\(\s*['"]([^'"]+\.jsonl)['"]/g)) names.add(m[1]);
      // 常量间接引用：`const LOG = 'x.jsonl'` 且文件里 readLog(LOG)
      const consts = new Map<string, string>();
      for (const c of t.matchAll(/const\s+(\w+)\s*=\s*['"]([^'"]+_activity-\d{8}\.jsonl|client_errors-\d{4}-\d{2}-\d{2}\.jsonl)['"]/g)) consts.set(c[1], c[2]);
      for (const [id, name] of consts) {
        if (new RegExp(`(?:readLog|logExists)\(\s*${id}\s*\)`).test(t)) names.add(name);
      }
    }
    expect(names.size).toBeGreaterThan(5);
    const unregistered = [...names].filter((n) => classifyEvidence(n, logExists(n)) === 'unregistered-missing');
    expect(unregistered, `未登记但缺失：${unregistered.join(', ')}`).toEqual([]);
  });

  it('④ 三态纯函数语义（含反证）', () => {
    expect(classifyEvidence('x.jsonl', true)).toBe('available');
    expect(classifyEvidence('user_activity-20261017.jsonl', false)).toBe('registered-missing');
    expect(classifyEvidence('nope-20260101.jsonl', false)).toBe('unregistered-missing');
    // 登记表里的窗口即使"存在"也判 available（先看存在性，再看登记）
    expect(classifyEvidence('user_activity-20261017.jsonl', true)).toBe('available');
  });
});
