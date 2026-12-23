// B1871 锁：旬空表统一重构（三表并存→bazi_kongwang.ts 单源）
// 背景（B1865/B1861 滚动池登记）：旬空表曾有 4 处独立实现——
//   ①bazi_kongwang.ts XUN_KONGWANG（旬名→双支，主表）
//   ②bazi_piancai_lun.ts XUN_KONGWANG（同构复制）
//   ③bazi_yangren_lun.ts KONGWANG_XUN（[idx,'支支'] 串接式）
//   ④bazi_yangren_lun.ts KW_PAIR_B1865（[idx,支,支] 分立式）
// B1871 统一：单源 = bazi_kongwang.ts 导出 XUN_KONGWANG +
// JIAZI60_KW + kongwangOfIdx60(idx60)；消费点全部改 import，
// 本地复制表删除。算式与 bazi_engine.getGanzhiEmpty 同式
// （旬首地支序+10/+11），跨表一致性由本锁 2.x 行为断言保证。
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { kongwangOfIdx60, XUN_KONGWANG, JIAZI60_KW } from '../../src/engine/bazi/bazi_kongwang';
import { assessLuJi } from '../../src/engine/bazi/bazi_yangren_lun';
import { getGanzhiEmpty } from '../../src/engine/bazi/bazi_engine';

type P = { gan: string; zhi: string };
const p = (gan: string, zhi: string): P => ({ gan, zhi });

describe('B1871 旬空表统一重构', () => {
  it('1.1 单源表在场且六旬完整', () => {
    expect(Object.keys(XUN_KONGWANG).length).toBe(6);
    expect(XUN_KONGWANG['甲子']).toEqual(['戌', '亥']);
    expect(XUN_KONGWANG['甲寅']).toEqual(['子', '丑']);
  });

  it('1.2 kongwangOfIdx60 与 getGanzhiEmpty 算式一致（抽查 6 旬首）', () => {
    for (const [xun, kw] of Object.entries(XUN_KONGWANG)) {
      const idx = JIAZI60_KW.indexOf(xun) / 2;
      expect(kongwangOfIdx60(idx)).toEqual([kw[0], kw[1]]);
      const gz = getGanzhiEmpty(xun[0], xun[1]);
      expect(gz).toEqual([kw[0], kw[1]]);
    }
  });

  it('1.3 越界 idx 安全（-1/60 → 空串对）', () => {
    expect(kongwangOfIdx60(-1)).toEqual(['', '']);
    expect(kongwangOfIdx60(60)).toEqual(['', '']);
  });

  it('2.1 yangren_lun 本地复制表已删（KONGWANG_XUN/KW_PAIR_B1865 不复现）', () => {
    const src = readFileSync(join(process.cwd(), 'src/engine/bazi/bazi_yangren_lun.ts'), 'utf-8');
    expect(src).not.toContain('const KONGWANG_XUN');
    expect(src).not.toContain('const KW_PAIR_B1865');
    expect(src).toContain("from './bazi_kongwang.ts'");
  });

  it('2.2 piancai_lun 本地复制表已删（import 单源）', () => {
    const src = readFileSync(join(process.cwd(), 'src/engine/bazi/bazi_piancai_lun.ts'), 'utf-8');
    expect(src).not.toMatch(/const XUN_KONGWANG/);
    expect(src).toContain("from './bazi_kongwang.ts'");
  });

  it('3.1 行为回归·闲禄线（B1863）：甲辰旬禄支寅落空→闲禄命中', () => {
    // 甲日主禄在寅；日柱甲辰旬（甲辰 idx=40）空寅卯——寅禄落空
    // 构造：年支卯（同空不冲禄），他柱无申冲、无亥合、无寅
    const r = assessLuJi([p('甲', '子'), p('丁', '卯'), p('甲', '辰'), p('庚', '午')], '甲');
    expect(r?.grid).toBe('闲禄');
    expect(r?.verdict).toContain('寅卯空');
  });

  it('3.2 行为回归·天中线（B1865 经 kongwangOfIdx60）：甲辰旬日柱+空亡支在柱→「与天中并」', () => {
    // 天中线在 assessJianLuShaBing（经 assessJianLu verdict）——
    // 直接行为验证难（需建禄格前提），此处验证 kongwangOfIdx60
    // 对 B1865 旬位算法等价：甲辰日 cIdx=40, first=40 → 空寅卯
    const kw = kongwangOfIdx60(40);
    expect(kw).toEqual(['寅', '卯']);
  });
});
