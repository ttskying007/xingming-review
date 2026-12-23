/**
 * B3435：住宅布局「八宅吉凶方位」逐位实机核验锁（补 B3343/B3434 的探针限制）
 *
 * 旧探针（probe_home_layout_recheck）里 `eightDirs` 恒为 null —— 该区块是收起的
 * `renderSection('📊 八宅 + 紫白飞星综合分析','bazhai')` 手风琴，从未展开核验。
 * 本批展开后逐位读取，并与**引擎规则表**交叉对齐：
 *   `bazhai_residential.ts` 坎卦 = ['伏位','五鬼','天医','生气','延年','绝命','祸害','六煞']
 *   × DIRECTION_ORDER ['北','东北','东','东南','南','西南','西','西北']
 *   → 北伏位/东北五鬼/东天医/东南生气/南延年/西南绝命/西祸害/西北六煞
 * 实机结果与表**逐位一致**，且 8 星名齐全（各出现一次）、吉星正分 / 凶星负分。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const j = JSON.parse(readFileSync(join(ROOT, 'docs/evidence/_tmp_b3435_bazhai_dirs.json'), 'utf-8'));

describe('B3435 八宅八方位逐位核验', () => {
  it('锁1：探针先展开手风琴再逐位读取（token 顺序，不用正则）', () => {
    const s = readFileSync(join(ROOT, 'scripts/probe_b3435_bazhai_dirs.mjs'), 'utf-8');
    expect(s).toContain('八宅 + 紫白飞星综合分析');
    expect(s).toContain('启动多维风水推算');
    expect(s).toContain('命卦');
    expect(s).toContain('token');
  });

  it('锁2：实机八方位与坎卦规则表逐位一致（黄金锚）', () => {
    const expected: Record<string, { star: string; score: string }> = {
      北: { star: '伏位', score: '+15' },
      东北: { star: '五鬼', score: '-35' },
      东: { star: '天医', score: '+30' },
      东南: { star: '生气', score: '+40' },
      南: { star: '延年', score: '+35' },
      西南: { star: '绝命', score: '-40' },
      西: { star: '祸害', score: '-15' },
      西北: { star: '六煞', score: '-25' },
    };
    expect(j.ok).toBe(true);
    expect(j.errors).toEqual([]);
    expect(j.steps.foundCount).toBe(8);
    expect(j.dirs).toEqual(expected);
  });

  it('锁3：星名集合完整且吉凶符号自洽', () => {
    expect(j.steps.uniqueStars).toBe(8);
    expect(j.steps.starSetComplete).toBe(true);
    expect(j.steps.signConsistent).toBe(true);
    expect(j.steps.hasHeader).toBe(true);
    expect(j.steps.hasZibai).toBe(true);
  });
});
