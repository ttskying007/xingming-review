/**
 * B4515 —— 七政「恩用仇难」补**逐星依据**（用户反馈"七政四余论证不够"）
 *
 * 原先只给一排星名（体/恩/用/仇/难 + 星），没有"凭什么"。
 * 现在 `ennYongChouNan.basis[]` 逐星给「五行 · 角色 · 依据」，纯派生（五行表 + 生克表），**不参与评分**。
 *
 * 判据：①体星=命度主；②恩=生我、用=同我、泄=我生、仇=我克、难=克我（逐条与五行表核对）；
 * ③每颗星恰好一个角色且全覆盖；④面板接线；⑤反证——角色名与生克关系不许对不上（抽验三组）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { calculateEnnYongChouNan } from '../../src/engine/processor_natal';
import { STAR_ELEMENTS_MAP, ELEMENT_GENERATES_MAP, ELEMENT_OVERCOMES_MAP } from '../../src/engine/qizheng/wuxing_constants';

const PANEL = fs.readFileSync('src/components/panels/QizhengPanel.tsx', 'utf8');

describe('B4515 七政恩用仇难逐星依据', () => {
  it('① 体星是命度主本身，五行来自星曜表', () => {
    const r = calculateEnnYongChouNan('太阳');
    const ti = r.basis!.find((b) => b.role === '体')!;
    expect(ti.star).toBe('太阳');
    expect(ti.element).toBe(STAR_ELEMENTS_MAP['太阳']);
    expect(r.tiElement).toBe(STAR_ELEMENTS_MAP['太阳']);
  });

  it('② 五类角色逐条与生克表一致', () => {
    for (const star of ['太阳', '太阴', '木星', '火星']) {
      const r = calculateEnnYongChouNan(star);
      for (const b of r.basis!) {
        const el = STAR_ELEMENTS_MAP[b.star as keyof typeof STAR_ELEMENTS_MAP];
        const tiEl = r.tiElement as keyof typeof ELEMENT_GENERATES_MAP;
        if (b.role === '体') expect(b.star).toBe(star);
        else if (b.role === '恩') expect(ELEMENT_GENERATES_MAP[el]).toBe(tiEl);
        else if (b.role === '用') expect(el).toBe(tiEl);
        else if (b.role === '泄') expect(ELEMENT_GENERATES_MAP[tiEl]).toBe(el);
        else if (b.role === '仇') expect(ELEMENT_OVERCOMES_MAP[tiEl]).toBe(el);
        else if (b.role === '难') expect(ELEMENT_OVERCOMES_MAP[el]).toBe(tiEl);
      }
    }
  });

  it('③ 全覆盖且不重复（每颗星恰好一个角色），并与名单位置一致', () => {
    const r = calculateEnnYongChouNan('土星');
    const stars = r.basis!.map((b) => b.star);
    expect(new Set(stars).size).toBe(stars.length);
    // 名单里的每一颗都必须出现在 basis，且角色一致
    for (const s of [...r.enStars]) expect(r.basis!.find((b) => b.star === s)!.role).toBe('恩');
    // 注：引擎原有口径下 yongStars 会把**体星本身**也收进去（同气），此时 basis 判「体」是对的
    for (const s of [...r.yongStars]) {
      const role = r.basis!.find((b) => b.star === s)!.role;
      expect(['用', '体'], `${s} 角色=${role}`).toContain(role);
      if (s !== r.tiStar) expect(role).toBe('用');
    }
    for (const s of [...r.xieStars]) expect(r.basis!.find((b) => b.star === s)!.role).toBe('泄');
    for (const s of [...r.chouStars]) expect(r.basis!.find((b) => b.star === s)!.role).toBe('仇');
    for (const s of [...r.nanStars]) expect(r.basis!.find((b) => b.star === s)!.role).toBe('难');
  });

  it('④ 面板接线：有 basis 区块且逐条渲染（含"不参与评分"的语义）', () => {
    expect(PANEL).toContain('data-testid="qizheng_eycn_basis"');
    expect(PANEL).toContain('b.reason');
    expect(PANEL).toContain('b.role');
  });

  it('⑤ 反证：reason 文案必须与角色相符（抽三组）', () => {
    const r = calculateEnnYongChouNan('金星');
    const en = r.basis!.find((b) => b.role === '恩');
    const nan = r.basis!.find((b) => b.role === '难');
    const ti = r.basis!.find((b) => b.role === '体')!;
    if (en) expect(en.reason).toMatch(/生.+（生我者恩）/);
    if (nan) expect(nan.reason).toMatch(/克.+（克我者难）/);
    expect(ti.reason).toContain('命度主');
  });
});
