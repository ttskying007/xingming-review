/**
 * B3952 — 六爻旺衰：月建/日辰五行缺表按「土」算生克、上下卦名缺表按「坤」
 *
 * B3950 只清了 `liuyao_engine.ts`；`liuyao_wangshuai.ts` 里还留着一整套同族兜底：
 *  `BRANCH_ELEMENT[..] || "土"`（月建/日辰/爻支/变爻）⇒ shengkeScore 给 **比和 +12 / 生我 +20 / 克我 −15**；
 *  `CODE_TO_TRIGRAM[..] || "坤"` ⇒ 变卦上下卦变坤。
 *
 * 处置：五行查不到 ⇒ 空串 + **该爻生克不评分**（写明原因）；卦名走唯一入口 `trigramNameOfCode()`，
 * 未解析 ⇒ 跳过"变爻回头生克"。另：`domain` 普查新增 **proper（专有名词兜底）** 分档（B3952）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const WS = fs.readFileSync('src/engine/liuyao/liuyao_wangshuai.ts', 'utf8');
const CODE = WS.split(String.fromCharCode(10))
  .filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*'))
  .join(String.fromCharCode(10));
const CENSUS = fs.readFileSync('scripts/audit_domain_fallbacks.mjs', 'utf8');

describe('B3952 六爻旺衰兜底', () => {
  it('锁1：代码里不再有 `|| "土"` / `|| "坤"`', () => {
    expect(CODE.includes('|| "土"')).toBe(false);
    expect(CODE.includes('|| "坤"')).toBe(false);
  });

  it('锁2：五行未解析时该爻不评分并写明原因（不是静默 0 分）', () => {
    expect(WS).toContain('五行未解析（爻/月建/日辰），生克不作评分');
    expect(WS).toContain('const skResolved = !!yaoElement && !!monthElement && !!dayElement;');
  });

  it('锁3：卦名走唯一入口，变爻生克有前置守卫', () => {
    expect(WS).toContain('trigramNameOfCode(lowerCode)');
    expect(WS).toContain('const bianGuaName = isUpper ? upperName : lowerName;');
    expect(WS).toContain('if (bianZhi && bianElement) {');
  });

  it('锁4：普查脚本有 proper 分档（专有名词兜底可见）', () => {
    expect(CENSUS).toContain('PROPER_NOUNS');
    expect(CENSUS).toContain("return 'proper'");
  });
});
