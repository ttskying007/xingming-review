/**
 * B5089 —— **数理五行：负/小数/NaN 一律落成「水」**
 *
 * `getNumberElement` 只看尾数（`num % 10`），但 JS 的 `%` 对负数是**负数余数**：
 * `-3 % 10 === -3`、`NaN % 10 === NaN`、`3.5 % 10 === 3.5`
 * ⇒ 五个分支（1/2、3/4、5/6、7/8、其余）全不命中 ⇒ 落到 `return '水'`。
 * 而「水」是**具体五行**，会继续参与三才/五行生克（B5082/B5085/B5086/B5087 同一弧线的第 5 个入口）。
 *
 * 值域说明（**故意保留**）：
 * - `0 → '水'`：口诀是「9/0属水」，`10/20/…/80` 的尾数就是 0 —— 这是**规则本来如此**，不是兜底；
 * - 负数：尾数语义无定义 ⇒ 空串（未判定），**不**取正模（`-3` 当 `3` 属火属于编结论）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { stripComments } from '../../scripts/lib/comment_strip.mjs';
import { getNumberElement } from '../../src/engine/name/math81.ts';

describe('B5089 数理五行的输入定义域', () => {
  it('锁1（反证·合法域不变）：1–81 与尾数 0 的真实值', () => {
    expect(getNumberElement(1)).toBe('木');
    expect(getNumberElement(2)).toBe('木');
    expect(getNumberElement(3)).toBe('火');
    expect(getNumberElement(4)).toBe('火');
    expect(getNumberElement(5)).toBe('土');
    expect(getNumberElement(6)).toBe('土');
    expect(getNumberElement(7)).toBe('金');
    expect(getNumberElement(8)).toBe('金');
    expect(getNumberElement(9)).toBe('水');
    // 口诀「9/0属水」—— 10/20/…/80 的尾数就是 0，是规则本身，不是兜底
    expect(getNumberElement(10)).toBe('水');
    expect(getNumberElement(80)).toBe('水');
    expect(getNumberElement(81)).toBe('木');
  });

  it('锁2：负数 / 小数 / NaN / Infinity 一律未判定（不再落成「水」）', () => {
    for (const v of [-3, -1, -10, 3.5, 0.5, NaN, Infinity, -Infinity]) {
      expect(getNumberElement(v), `${v}`).toBe('');
    }
  });

  it('锁3（源码）：`% 10` 之前必须有定义域守卫（防回归；剥注释后判）', () => {
    // 不剥注释会被 B5089 自己的 doc 注释命中（注释里就写着 `num % 10`）
    const src = stripComments(fs.readFileSync('src/engine/name/math81.ts', 'utf8'));
    const at = src.indexOf('export function getNumberElement');
    const body = src.slice(at, at + 500);
    const guard = body.indexOf('Number.isInteger');
    const mod = body.indexOf('% 10');
    expect(guard).toBeGreaterThan(0);
    expect(mod).toBeGreaterThan(guard); // 守卫必须在取模之前
  });
});
