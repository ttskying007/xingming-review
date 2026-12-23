/**
 * B4146 — `sanyuansanhe` **恢复默认选中**（B2466 的排除理由已不成立）
 *
 * B2466 把它从默认 `selectedSchools` 移除，理由是"引擎未实装 ⇒ 总览永远挂 0 分卡"。
 * B4144 已实装（并列 + 一致性 + 均值）⇒ 恢复；冲突时它自己会写「不一致（需人工取舍）」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PANEL = fs.readFileSync('src/components/panels/FengshuiYangPanel.tsx', 'utf8');
const CONSTS = fs.readFileSync('src/components/panels/yang/yang_constants.ts', 'utf8');

describe('B4146 sanyuansanhe 默认选中', () => {
  it('锁1：默认 selectedSchools 含 sanyuansanhe', () => {
    const m = PANEL.match(/useState<FengshuiSchool\[\]>\(\[([\s\S]*?)\]\);/);
    expect(m).toBeTruthy();
    expect(m![1]).toContain("'sanyuansanhe'");
  });

  it('锁2：默认数量与 YANG_SCHOOLS（23）一致 —— 不漏不多', () => {
    const m = PANEL.match(/useState<FengshuiSchool\[\]>\(\[([\s\S]*?)\]\);/);
    const inPanel = [...m![1].matchAll(/'([a-z_0-9]+)'/g)].map((x) => x[1]);
    const constAll = [...CONSTS.matchAll(/^\s+'([a-z_0-9]+)',?\s*$/gm)].map((x) => x[1]);
    const allSchools = [...CONSTS.match(/YANG_SCHOOLS_PRIMARY[\s\S]*?YANG_SCHOOLS_SECONDARY[\s\S]*?\];/)! [0]
      .matchAll(/'([a-z_0-9]+)'/g)].map((x) => x[1]);
    expect(inPanel.length).toBe(23);
    expect(new Set(inPanel).size).toBe(23);
    // 面板默认必须覆盖常量里的全部流派（不因"未实装"再漏）
    const missing = allSchools.filter((s) => !inPanel.includes(s));
    expect(missing).toEqual([]);
  });

  it('锁3：留痕（B4146 + 引用 B2466 的排除理由）', () => {
    expect(PANEL).toContain('B4146');
    expect(PANEL).toContain('B2466');
  });
});
