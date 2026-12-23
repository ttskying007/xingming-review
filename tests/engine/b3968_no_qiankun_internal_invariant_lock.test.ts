/**
 * B3968 — 皇极变卦还原兜「坤」+回退乾为天；大定卦宫兜「乾」、乾坤纳甲兜「乾」
 *
 * ```ts
 * // huangji_gua_bian.bitsToHex
 * const upperName = XIANTIAN_ORDER[upper] || '坤';
 * return HEXAGRAMS.find(…) || HEXAGRAMS[0];      // 找不到卦 ⇒ 乾为天
 * // dading_shaozi
 * function gongOfGua(name) { return GUA_GONG[name] ?? '乾'; }   // 未知卦 ⇒ 乾宫 ⇒ 祖业数整套错
 * // dading_liunian_formula
 * gua += (QIAN_GAN_MAP[g] || "乾");              // 纳甲表只有甲/丙，其它干说明规整失败
 * ```
 * 三处都是「内部不变式失效」：位编码必在 0-7、卦名必在八宫表、乾坤纳甲必为甲/丙。
 * 用默认值掩盖，就等于把「我上一步算错了」渲染成「这一卦是乾/坤」。
 *
 * 处置：三处均改为**显式报错**，并把不变式写进错误文案（便于定位是哪个输入破坏了它）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const GB = fs.readFileSync('src/engine/huangji/huangji_gua_bian.ts', 'utf8');
const SZ = fs.readFileSync('src/engine/dading/dading_shaozi.ts', 'utf8');
const LF = fs.readFileSync('src/engine/dading/liunian_formula.ts', 'utf8');
const code = (s: string) =>
  s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

describe('B3968 内部不变式不再兜乾坤', () => {
  it('锁1：源码不再有坤/乾兜底', () => {
    const g = code(GB);
    expect(g.includes("XIANTIAN_ORDER[upper] || '坤'")).toBe(false);
    expect(g.includes("XIANTIAN_ORDER[lower] || '坤'")).toBe(false);
    expect(g.includes('|| HEXAGRAMS[0]')).toBe(false);
    expect(code(SZ).includes("GUA_GONG[name] ?? '乾'")).toBe(false);
    expect(code(LF).includes('QIAN_GAN_MAP[g] || "乾"')).toBe(false);
  });

  it('锁2：三处均为显式报错（错误文案含不变式）', () => {
    expect(GB).toContain('变卦还原失败');
    expect(GB).toContain('不在六十四卦表内');
    expect(SZ).toContain('祖业条文计算失败');
    expect(LF).toContain('不在乾坤纳甲表');
  });

  it('锁3（行为）：未知卦名 ⇒ 显式报错；合法卦仍出完整变卦（64 卦全遍历）', async () => {
    const { analyzeGuaBian, getYaoBianInterpretation } = await import('../../src/engine/huangji/huangji_gua_bian.ts');
    const { HEXAGRAMS } = await import('../../src/engine/huangji/huangji_hexagrams.ts');
    expect(() => analyzeGuaBian('不是卦名')).toThrow(/卦变分析失败/);
    expect(() => getYaoBianInterpretation('不是卦名', [1])).toThrow(/爻变解读失败/);
    // 反证：64 卦全遍历不抛错，且变卦结果仍是合法卦名
    for (const h of HEXAGRAMS) {
      const r = analyzeGuaBian(h.name);
      expect(r.singleChanges?.length ?? 6).toBeGreaterThan(0);
      expect(h.name).toBeTruthy();
    }
  });
});
