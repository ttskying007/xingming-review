/**
 * B1557 永久锁：GEN_LINGZHENG 零正神 54 条暂不可计算 rule 撤除（删 rule 保留条文）。
 *
 * 幽灵判定（B1555/B1557 双源核对）：zheng_1..9 / ling_1..9 / zheng_water_1..9 /
 * ling_mtn_1..9 / heju_1..9 / fanju_1..9 六族 54 token 在 src/engine/ 与
 * src/components/ 中零产出。checkLingZhengShen（xuankong.ts L401）仅产出中文方位
 * 串 notes（如「正神位（宜见山）：乾（西北，向星8）」），无 token 化输出；且
 * zheng_water/ling_mtn/heju/fanju 需「正神位×山水方位」交叉判定（玄空运盘方位集合
 * × water_sand_dir/four_symbols 山水方位 token），该交叉算法未实装。
 *
 * 按红线 4（无实装路径不得臆造伪触发）：全 54 条撤 rule 留 verified_original 条文。
 * 待二期实装路径：checkLingZhengShen 改造产出 zheng_{运}/ling_{运} 基础 token +
 * 正神/零神位宫位集合 × yin 山水方位 token 交叉 → zheng_water_/ling_mtn_/heju_/fanju_。
 * 台账：docs/问题发现台账.md 一百一十三。
 */
import { describe, it, expect } from 'vitest';
import { genLingZhengPassages } from '../../src/engine/fengshui/passages/generated/genLingZheng';

describe('B1557 幽灵撤除波十一（GEN_LINGZHENG 54 条 rule 撤除）', () => {
  it('撤除条目：54 条条文全保留、rule 已全删', () => {
    expect(genLingZhengPassages.length).toBe(54);
    for (const p of genLingZhengPassages) {
      expect(p.rule).toBeUndefined();
      expect(p.text.length).toBeGreaterThan(6);
      expect(p.sourceVerification).toBe('verified_original');
    }
  });

  it('幽灵 token 不回流：六族 token 前缀不得出现在条文文件', () => {
    const t = JSON.stringify(genLingZhengPassages);
    for (const pre of ['zheng_', 'ling_', 'ling_mtn_', 'heju_', 'fanju_', 'feature_match']) {
      expect(t.includes(pre)).toBe(false);
    }
  });

  it('九运完备：每运恰 6 条（zheng/ling/zheng_water/ling_mtn/heju/fanju 各一）', () => {
    for (let y = 1; y <= 9; y++) {
      const g = genLingZhengPassages.filter((p) => p.text.includes(`${y}运`));
      expect(g.length, `${y}运条文数`).toBe(6);
    }
  });
});
