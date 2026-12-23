/**
 * B3950 — 六爻：爻码→卦名查不到就按「坤」处理，整卦静默换成另一卦
 *
 * 旧写法在 `liuyao_engine` 出现 **10 处** `CODE_TO_TRIGRAM[code] || "坤"`：
 * 卦名是**专有名词**（B3915 口径）—— 任一处查不到，整卦就变成坤卦，排出来的是另一卦，报告看不出异常。
 * 另 4 处变卦用 `TRIGRAM_TO_HEXAGRAM[key] || "未知卦"`：落一个假卦名继续往下传。
 *
 * 处置：`hexagram_data` 提供唯一入口 `trigramNameOfCode()`（查不到 ⇒ null）+ `codeTableGaps()`（自证表齐全）；
 * 主卦解析失败 ⇒ **抛错**（表坏必须立刻可见）；变卦解析失败 ⇒ **不产出变卦**（保持 undefined）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { trigramNameOfCode, codeTableGaps } from '../../src/engine/liuyao/hexagram_data.ts';

const SRC = fs.readFileSync('src/engine/liuyao/liuyao_engine.ts', 'utf8');
const CODE = SRC.split(String.fromCharCode(10))
  .filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*'))
  .join(String.fromCharCode(10));

describe('B3950 六爻爻码→卦名', () => {
  it('锁1：八个爻码齐全（表不完整时 gaps 非空，先于任何下游断言）', () => {
    expect(codeTableGaps()).toEqual([]);
    for (let c = 0; c <= 7; c += 1) expect(typeof trigramNameOfCode(c)).toBe('string');
  });

  it('锁2：未知/非法爻码 ⇒ null（不是"坤"）', () => {
    expect(trigramNameOfCode(99)).toBeNull();
    expect(trigramNameOfCode(Number.NaN)).toBeNull();
    expect(trigramNameOfCode(-1)).toBeNull();
  });

  it('锁3：引擎代码里不再直接查表兜"坤"、也不再产出假卦名"未知卦"', () => {
    expect(CODE.includes('CODE_TO_TRIGRAM[')).toBe(false); // 全部走 trigramNameOfCode
    expect(CODE.includes('"未知卦"')).toBe(false);
    expect(SRC).toContain('爻码→卦名解析失败');
    expect(SRC).toContain('上下卦组合不在六十四卦表中');
  });
});
