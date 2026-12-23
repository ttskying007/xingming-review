/**
 * B3928 — `benMingShu` 同名但**分属两套体系**：铁板本命数 vs 大定流年本命数
 *
 * B3927 初判为"口径冲突（高风险）"，复核交付包与详解后**撤回**：
 * ①铁板本命数 = `(五音数×5 + 日命数 + 时运数 − 子) × 30 + 农历日`
 *   依据 `三神数算法详解.md` §⑤（`tieban.js` L110-115，书例 **494**）；
 * ②大定流年本命数 = `sum(四柱错数) + 阴阳策[年支]`（亥720/子360/丑360）
 *   依据交付包 `大定数排盘.html` L1281-1354（`dading_liunian_runner` 头部注明逐行验证）。
 *
 * 两者不是同一概念 ⇒ **禁止合并**；本锁守住"两者各自的形态与依据引用"，防止后人当成同义函数互改。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { tiebanBenMingShu } from '../../src/engine/dading/dading_tieban.ts';
import { dadingLiunianBenMingShu as liunianBenMingShu } from '../../src/engine/dading/liunian_formula.ts';

const TIEBAN = fs.readFileSync('src/engine/dading/dading_tieban.ts', 'utf8');
const LIUNIAN = fs.readFileSync('src/engine/dading/liunian_formula.ts', 'utf8');
const DOC = fs.readFileSync('docs/引擎重复函数裁定_20261029.md', 'utf8');

describe('B3928 benMingShu 双体系', () => {
  it('锁1：铁板书例 —— (3×5+5+2−6)×30+14 = 494', () => {
    // 五音数3 / 日命数5 / 时运数2 / 农历日14 ⇒ 和=3+5+2=10 >6 ⇒ 子=6
    expect(tiebanBenMingShu(3, 5, 2, 14)).toBe(494);
  });

  it('锁2：大定流年口径 —— 四柱错数之和 + 年支阴阳策（亥720 / 子360 / 丑360 / 其它0）', () => {
    const cuo = [1, 2, 3, 4];
    expect(liunianBenMingShu(cuo, '亥')).toBe(10 + 720);
    expect(liunianBenMingShu(cuo, '子')).toBe(10 + 360);
    expect(liunianBenMingShu(cuo, '丑')).toBe(10 + 360);
    expect(liunianBenMingShu(cuo, '卯')).toBe(10);
  });

  it('锁3：两份实现各自保留权威依据引用与"禁止合并"说明', () => {
    expect(TIEBAN).toContain('* 30');
    expect(LIUNIAN).toContain('阴阳策');
    expect(LIUNIAN).toContain('720');
    // 大定侧说明这两套不是同一概念（runner 头部注释）
    const runner = fs.readFileSync('src/engine/dading/dading_liunian_runner.ts', 'utf8');
    expect(runner).toContain('年支阴阳策');
    // 裁定文档记录两处依据与"撤回"结论
    expect(DOC).toContain('三神数算法详解.md');
    expect(DOC).toContain('大定数排盘.html');
    expect(DOC).toContain('撤回');
  });
});
