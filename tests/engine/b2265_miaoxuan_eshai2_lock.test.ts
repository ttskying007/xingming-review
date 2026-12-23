/**
 * B2265 锁：兰台妙选中篇余段负向格十九格补收
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { MIAOXUAN_GEJU, getMiaoxuanGeju } from '../../src/engine/bazi/bazi_miaoxuan_geju';

const NEG19 = ['四干繁冗', '烛影当风', '丘壑滞水', '羊刃重重', '金神叠叠', '蛟龙失水', '凤凰焚巢', '太阳损明', '太阴薄食', '夫妻反目', '父子悖逆', '寒冰冻结', '龙蟠泥沙', '鬼投母腹', '剑殒锋芒', '源清流浊', '天乙星嗔', '枭神入命', '飞廉值煞'];

describe('B2265 恶煞余段负向格十九格', () => {
  it('r1 十九格存在且 negative:true', () => {
    for (const n of NEG19) {
      const g = getMiaoxuanGeju(n);
      expect(g, n).not.toBeNull();
      expect(g!.negative, n).toBe(true);
    }
  });
  it('r2 判据落锁', () => {
    expect(getMiaoxuanGeju('烛影当风')!.condition).toContain('甲辰乙巳');
    expect(getMiaoxuanGeju('寒冰冻结')!.inputDeps).toContain('月令');
    expect(getMiaoxuanGeju('鬼投母腹')!.condition).toContain('胎无一土');
    expect(getMiaoxuanGeju('飞廉值煞')!.condition).toContain('正五九酉');
    expect(getMiaoxuanGeju('天乙星嗔')!.condition).toContain('甲寅见丑');
  });
  it('r3 总数 106 且前批不回退', () => {
    expect(MIAOXUAN_GEJU.length).toBe(131); // B2454：B2267/69 后续批次增量同步漂移 106→123；B3205 补收四批 131
    expect(getMiaoxuanGeju('白虎衔尸')!.negative).toBe(true);
    expect(getMiaoxuanGeju('龙跃天门')!.negative).toBeFalsy();
  });
  it('r4 存疑照录登记（己未太阴水矛盾）', () => {
    expect(getMiaoxuanGeju('太阴薄食')!.variantNotes).toContain('存疑');
  });
  it('r5 台账 B2265（八百二十）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2265（八百二十');
  });
  it('r6 语料原文对齐', () => {
    const raw = readFileSync('docs/gj/txt/lantai_miaoxuan.txt', 'utf-8');
    expect(raw).toContain('烛影当风，岂有长久富贵');
    expect(raw).toContain('寒冰冻结，毕世天涯');
    expect(raw).toContain('飞廉，正五九酉');
  });
  it('r7 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2264_yin3d_live_recheck184_lock.test.ts', 'utf-8')).toContain('B2264');
    expect(readFileSync('tests/engine/b2263_miaoxuan_eshai_lock.test.ts', 'utf-8')).toContain('B2263');
  });
});
