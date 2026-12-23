/**
 * B3962 — 皇极六亲：本命卦五行缺表兜「土」+ 卦名查不到伪造乾卦（element 金）
 *
 * 两处叠起来会产出完整的一套六亲断语：
 * ```ts
 * const hex = HEXAGRAM_MAP[natalGua] || { …upperTrigram:'乾', lowerTrigram:'乾', element:'金'… };
 * const natalElement = hex.element || TRIGRAM_ELEMENT[hex.upperTrigram] || '土';
 * targetElement = BEI_KE[natalElem] || '火';   // 生克表都是 5 键全集，缺键只能是上游非法
 * ```
 * 卦名写错（或传了别体系的卦名）⇒ 六亲全按「乾为天·金」推；上卦不在八卦表 ⇒ 四亲五行全按土生克推。
 * 报告上写的是「本命卦 X 五行属…」，看不出 X 根本不在六十四卦里。
 *
 * 处置：卦名未命中 ⇒ 直接返回未判定（liuqin 空 + summary 说明）；五行未解析 ⇒ 六亲不判；
 * 四张生克表缺键 ⇒ `unresolvedLiuqin()` 返回未判定，不再落「火/土/水」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeHuangjiLiuqin, type HuangjiLiuqinResult } from '../../src/engine/huangji/huangji_liuqin';
import { HEXAGRAM_MAP } from '../../src/engine/huangji/huangji_hexagrams';

const SRC = fs.readFileSync('src/engine/huangji/huangji_liuqin.ts', 'utf8');
const code = (s: string) =>
  s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

describe('B3962 皇极六亲缺表兜底', () => {
  it('锁1：源码不再有 土/火/水 兜底，且不再伪造乾卦', () => {
    const c = code(SRC);
    expect(c.includes("TRIGRAM_ELEMENT[natalHex.upperTrigram] || '土'")).toBe(false);
    expect(c.includes("BEI_KE[natalElem] || '火'")).toBe(false);
    expect(c.includes("BEI_SHENG[natalElem] || '土'")).toBe(false);
    expect(c.includes("KE[natalElem] || '土'")).toBe(false);
    expect(c.includes("SHENG[natalElem] || '水'")).toBe(false);
    expect(c.includes("upperTrigram: '乾', lowerTrigram: '乾'")).toBe(false);
    expect(c).toContain('unresolvedLiuqin');
  });

  it('锁2：卦名不在六十四卦表 ⇒ liuqin 空 + 明示未判定（不按乾金推）', () => {
    const r: HuangjiLiuqinResult = analyzeHuangjiLiuqin('这不是卦名');
    expect(r.liuqin).toEqual([]);
    expect(r.natalElement).toBe('');
    expect(r.overallConfidence).toBe(0);
    expect(r.summary).toContain('未在六十四卦表');
    expect(r.summary).not.toContain('五行属金');
  });

  it('锁3：上卦不在八卦五行表 ⇒ 六亲不判（不再按土生克推四亲）', () => {
    const r = analyzeHuangjiLiuqin({
      number: 1, name: '假卦', upperTrigram: 'X', lowerTrigram: 'X',
      energy: 50, element: '', direction: '中', nature: 'ping', description: '',
    });
    expect(r.liuqin).toEqual([]);
    expect(r.natalElement).toBe('');
    expect(r.summary).toContain('五行未解析');
  });

  it('锁4（反证）：合法卦仍出完整五亲（功能没被关掉）', () => {
    const guaName = Object.keys(HEXAGRAM_MAP)[0];
    const r = analyzeHuangjiLiuqin(guaName);
    expect(r.liuqin.length).toBe(5);
    expect(r.natalElement.length).toBeGreaterThan(0);
    expect(r.overallConfidence).toBeGreaterThan(0);
    for (const item of r.liuqin) {
      expect(item.element.length).toBeGreaterThan(0);
      expect(item.zodiacText).not.toBe('未判定');
    }
  });
});
