/**
 * B280 纳音释六十甲子精论柱对组合规则对拍测试
 *
 * 语料锚：《三命通会》卷一 @16245 起「甲子从革之金……癸亥具纯阳之数」30 组纳音对精论+十家引注。
 * 落表原则：逐段直录（红线 4）；解释型+结构化规则数据不计分（红线 5）。
 */
import { describe, it, expect } from 'vitest';
import {
  NAYIN_PAIR_RULES, NAYIN_FULUN_NOTES, getNayinPairRule, getNayinPairXi, getNayinPairJi,
  isNayinFavorablePair, isNayinUnfavorablePair,
} from '../../src/engine/bazi/bazi_nayin_jinglun';
import { getNayin } from '../../src/engine/bazi/bazi_nayin';

const JIAZI60 = (() => {
  const gan = '甲乙丙丁戊己庚辛壬癸'.split('');
  const zhi = '子丑寅卯辰巳午未申酉戌亥'.split('');
  const out: string[] = [];
  for (let i = 0; i < 60; i++) out.push(gan[i % 10] + zhi[i % 12]);
  return out;
})();

describe('B280 精论 30 对完整性', () => {
  it('恰好 30 对且两两覆盖六十甲子无重无漏', () => {
    expect(NAYIN_PAIR_RULES.length).toBe(30);
    const seen = new Set<string>();
    for (const r of NAYIN_PAIR_RULES) {
      expect(r.members.length).toBe(2);
      for (const m of r.members) {
        expect(seen.has(m.jiazi), `${m.jiazi} 重复`).toBe(false);
        seen.add(m.jiazi);
      }
    }
    expect([...seen].sort()).toEqual([...JIAZI60].sort());
  });

  it('每对纳音名与引擎 NAYIN_MAP 一致（60 柱全对）', () => {
    for (const r of NAYIN_PAIR_RULES) {
      for (const m of r.members) {
        expect(getNayin(m.jiazi)).toBe(r.nayin);
      }
    }
  });

  it('每对含 raw 原文留痕与 members 体性', () => {
    for (const r of NAYIN_PAIR_RULES) {
      expect(r.raw.length).toBeGreaterThan(10);
      for (const m of r.members) {
        expect(m.status.length).toBeGreaterThan(0);
      }
    }
  });
});

describe('B280 原文直证关键规则抽查', () => {
  it('甲子得戊申土癸巳水相之则吉；忌丁卯丁酉戊午之火', () => {
    expect(isNayinFavorablePair('甲子', '戊申').length).toBeGreaterThan(0);
    expect(isNayinFavorablePair('甲子', '癸巳').length).toBeGreaterThan(0);
    for (const jz of ['丁卯', '丁酉', '戊午']) {
      expect(isNayinUnfavorablePair('甲子', jz).length).toBeGreaterThan(0);
    }
  });

  it('乙丑独忌己丑己未之火', () => {
    const ji = getNayinPairJi('乙丑').map((t) => t.target);
    expect(ji).toEqual(['己丑', '己未']);
  });

  it('壬申利见水土，忌丙申丙寅戊午之火；癸酉惟忌丁酉', () => {
    expect(isNayinUnfavorablePair('壬申', '丙寅').length).toBeGreaterThan(0);
    expect(isNayinUnfavorablePair('癸酉', '丁酉').length).toBeGreaterThan(0);
    // 癸酉见火何伤（唯丁酉就位克）——癸酉忌集只含丁酉
    expect(getNayinPairJi('癸酉').map((t) => t.target)).toEqual(['丁酉']);
  });

  it('戊午忌丙午丁未天上之水（原文段）', () => {
    expect(isNayinUnfavorablePair('戊午', '丙午').length).toBeGreaterThan(0);
    expect(isNayinUnfavorablePair('己未', '丁未').length).toBeGreaterThan(0);
  });

  it('癸卯自胎之金逢丙寅丁卯炉火不为鬼（三命纂局）', () => {
    const xi = getNayinPairXi('癸卯').map((t) => t.target);
    expect(xi).toContain('丙寅');
    expect(xi).toContain('丁卯');
  });

  it('朝元禄：丙寅独爱甲寅之水', () => {
    const xi = getNayinPairXi('丙寅');
    expect(xi.length).toBe(1);
    expect(xi[0].target).toBe('甲寅');
    expect(xi[0].note).toContain('朝元禄');
  });
});

describe('B280 十家引注完整性', () => {
  it('注释家清单覆盖八家', () => {
    const sources = new Set(NAYIN_PAIR_RULES.flatMap((r) => r.comments.map((c) => c.source)));
    for (const s of ['阎东叟', '五行要论', '玉霄宝鉴', '烛神经', '鬼谷遗文', '李虚中', '三命纂局', '珞琭子']) {
      expect(sources.has(s), `缺 ${s}`).toBe(true);
    }
  });

  it('附论段落登记六则（B281 候选留痕）', () => {
    expect(NAYIN_FULUN_NOTES.length).toBe(6);
    expect(NAYIN_FULUN_NOTES.some((n) => n.topic.includes('十二纳音神祇'))).toBe(true);
  });
});
