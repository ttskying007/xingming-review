/**
 * B4148 — `SCHOOL_DESC` 必须覆盖 `YANG_SCHOOLS` 全部流派（防"新加流派忘写描述"）
 *
 * 起因：B4144 实装 `sanyuansanhe` 后我一度以为它没有描述 —— 实际有（23 条全在）。
 * 误判原因：**统计脚本按行首键匹配，而这里一行写多个键**（`bazhai: '…', xuankong: '…'`）。
 * 这是 B3872 记过的同一坑（"键表常见一行多个键，按行取会漏"）。
 *
 * 本锁把"23/23 有描述"钉住：面板 `title={SCHOOL_DESC[school]}` 悬停才有说明。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const CONSTS = fs.readFileSync('src/components/panels/yang/yang_constants.ts', 'utf8');

/** 从 SCHOOL_DESC 块里抽键（**不按行首**，直接全局匹配 `key: '`） */
function descKeys(): string[] {
  const m = CONSTS.match(/export const SCHOOL_DESC[^{]*\{([\s\S]*?)\n\};/);
  expect(m).toBeTruthy();
  return [...m![1].matchAll(/([a-z_0-9]+):\s*'/g)].map((x) => x[1]);
}

/** YANG_SCHOOLS = 两组常量合并 */
function allSchools(): string[] {
  const block = CONSTS.match(/YANG_SCHOOLS_PRIMARY[\s\S]*?YANG_SCHOOLS_SECONDARY[\s\S]*?\];/);
  expect(block).toBeTruthy();
  return [...block![0].matchAll(/'([a-z_0-9]+)'/g)].map((x) => x[1]);
}

describe('B4148 流派描述覆盖', () => {
  it('锁1：SCHOOL_DESC 覆盖 YANG_SCHOOLS 全部（23/23）', () => {
    const desc = descKeys();
    const all = allSchools();
    expect(all.length).toBeGreaterThanOrEqual(23);
    const missing = all.filter((s) => !desc.includes(s));
    expect(missing, `缺描述：${missing.join(',')}`).toEqual([]);
  });

  it('锁2：描述都非空（不是占位空串）', () => {
    const m = CONSTS.match(/export const SCHOOL_DESC[^{]*\{([\s\S]*?)\n\};/)!;
    const pairs = [...m[1].matchAll(/([a-z_0-9]+):\s*'([^']*)'/g)];
    expect(pairs.length).toBeGreaterThanOrEqual(23);
    for (const [, k, v] of pairs) expect(v.length, k).toBeGreaterThan(1);
  });

  it('锁3（口径自证）：一行多键 —— 按行首匹配会漏（本批的误判原因）', () => {
    // 用"行首键"统计会显著少于总数 ⇒ 证明判据必须全局匹配
    const lineStartCount = [...CONSTS.matchAll(/^\s{2}([a-z_0-9]+):\s*'/gm)].length;
    const globalCount = descKeys().length;
    expect(globalCount).toBeGreaterThan(lineStartCount);
  });

  it('锁4：sanyuansanhe 的描述与其实现边界一致（不称"新判据"）', () => {
    const desc = CONSTS.match(/sanyuansanhe:\s*'([^']*)'/);
    expect(desc).toBeTruthy();
    expect(desc![1]).toContain('综合断');
  });
});
