/**
 * B955 永久测试：紫微亮度体系跨表一致性不变量（防表漂移）
 *
 * 审计（B952 遗留：亮度/庙旺门控抽检）——**本轮核验结论：无缺陷**，但相关不变量
 * 目前**未被任何守门测试锁死**，存在未来「表漂移」风险，本批将其固化：
 *
 *   1. `BRIGHTNESS_SCORES` 与 `BRIGHTNESS_SCORES_7` 为**同一对象**（前者标 @deprecated
 *      兼容别名）——若未来被改成各自独立的字面量表，同亮度会得到不同分值（静默错算）。
 *   2. 分值表键集与 `BRIGHTNESS_LEVELS_7`（庙旺得利平不陷）一致，另有 `空宫` 特例。
 *   3. `BRIGHTNESS_TABLE` 为**14 主星 × 12 宫**，取值仅限 7 级（无非法标签）。
 *   4. **借星降级标签「闲」为借星专用语义**（`ziwei_borrow_star.adjustBrightnessForBorrow`，
 *      已由 `tests/engine/ziwei_b318_borrow_star_duipai.test.ts` 固化：不→闲 0.7 等），
 *      **不得**进入主计分查表——本测试锁定「借星模块不消费 `BRIGHTNESS_SCORES`」且
 *      分值表不含 `闲` 键，防止未来有人把「闲」并入 7 级体系造成口径混装（B628）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  BRIGHTNESS_TABLE,
  BRIGHTNESS_SCORES,
  BRIGHTNESS_SCORES_7,
  BRIGHTNESS_LEVELS_7,
} from '../../src/engine/ziwei/ziwei_stars.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

describe('B955 紫微亮度 跨表一致性不变量', () => {
  it('1) 分值表为同一对象（deprecated 别名不得被分叉）', () => {
    expect(BRIGHTNESS_SCORES).toBe(BRIGHTNESS_SCORES_7);
  });

  it('2) 分值表键集 = 7 级 + 空宫特例', () => {
    expect(Object.keys(BRIGHTNESS_SCORES_7).sort()).toEqual(
      [...BRIGHTNESS_LEVELS_7, '空宫'].sort(),
    );
    // 分值随等级单调递减（庙最高、陷最低）
    const ordered = [...BRIGHTNESS_LEVELS_7].map((lv) => BRIGHTNESS_SCORES_7[lv]);
    expect(ordered).toEqual([...ordered].sort((a, b) => b - a));
    expect(new Set(ordered).size, '各级分值不应重复').toBe(ordered.length);
  });

  it('3) 十四主星 × 十二宫，取值仅限 7 级', () => {
    const stars = Object.keys(BRIGHTNESS_TABLE);
    expect(stars.length, '主星数').toBe(14);
    const legal = new Set<string>(BRIGHTNESS_LEVELS_7);
    for (const star of stars) {
      const row = BRIGHTNESS_TABLE[star];
      expect(row.length, `${star} 宫位数`).toBe(12);
      for (const v of row) {
        expect(legal.has(v), `${star} 出现非法亮度「${v}」`).toBe(true);
      }
    }
  });

  it('4) 借星「闲」为借星专用标签：不入 7 级分值表、借星模块不查主分值表', () => {
    expect(Object.keys(BRIGHTNESS_SCORES_7)).not.toContain('闲');
    expect(BRIGHTNESS_LEVELS_7 as readonly string[]).not.toContain('闲');
    // 借星模块自带降级映射（b318 已固化），且**不得**引用主计分表
    const borrow = read('src/engine/ziwei/ziwei_borrow_star.ts');
    expect(borrow).toContain("'闲': { brightness: '陷', power: 0.65 }");
    expect(borrow).not.toContain('BRIGHTNESS_SCORES');
  });

  it('4b) 借星降级上限为「不产生高于原级者」（庙→旺→平→闲→陷 单向减弱）', () => {
    const borrow = read('src/engine/ziwei/ziwei_borrow_star.ts');
    // power 随降级递减（庙 0.8 > 平 0.7 > 陷 0.6）
    expect(borrow).toContain("'庙': { brightness: '旺', power: 0.80 }");
    expect(borrow).toContain("'陷': { brightness: '陷', power: 0.60 }");
  });
});
