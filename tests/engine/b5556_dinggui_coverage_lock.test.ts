/** B5556 —— 外部〈定贵局〉27 格 vs 本仓规则覆盖：缺口必须显式锁定 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { ZIWEI_PATTERNS } from '../../src/engine/ziwei/ziwei_patterns';

const ext = JSON.parse(fs.readFileSync('tests/fixtures/oracle_ziwei/dinggui_names.json', 'utf8')) as { names: string[]; aliases?: Record<string, string>; dynamic?: string[]; deferred?: Record<string, string> };
const ours = new Set(ZIWEI_PATTERNS.map((p) => p.name));
const aliases = ext.aliases ?? {};
const dynamic = new Set(ext.dynamic ?? []);
const covered = ext.names.filter((n) => ours.has(n) || (aliases[n] && ours.has(aliases[n])) || dynamic.has(n));
const missing = ext.names.filter((n) => !covered.includes(n));

describe('B5556 定贵局覆盖', () => {
  it('① 外部 27 格：22 同名 + 2 别名 + 1 动态 = 25 覆盖', () => {
    expect(ext.names.length).toBe(27);
    expect(ext.names.filter((n) => ours.has(n)).length).toBe(22);
    expect(covered.length).toBe(25);
  });
  it('② 真实缺口只剩 2 格，且两格都有裁定理由（B5558）', () => {
    expect(missing.sort()).toEqual(['七杀朝斗', '日出扶桑'].sort());
    expect(Object.keys(ext.deferred ?? {}).sort()).toEqual(['七杀朝斗', '日出扶桑'].sort());
    for (const [name, why] of Object.entries(ext.deferred ?? {})) {
      expect(String(why).length, `${name} 缺理由`).toBeGreaterThan(10);
    }
  });
  it('③ 裁定文档存在并引用原文/转述证据', () => {
    const doc = fs.readFileSync('docs/定贵局两格裁定_20261205.md', 'utf8');
    expect(doc).toContain('zw_gsf_055');
    expect(doc).toContain('paraphrased');
    expect(doc).toContain('待产品/流派口径');
  });
});
