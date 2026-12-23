import { describe, it, expect } from 'vitest';
import { checkStarState } from '../../src/engine/processor_natal';

// 批次69 回归：七政入垣/升殿判定——《张果星宗》十一曜定格表值
// 木寅亥/火卯戌/土子丑/金辰酉/水巳申（居垣）；角斗奎井/尾室觜翼/
// 女胃柳氐/亢牛娄鬼/箕壁参轸（升殿）；命中→「明」
describe('七政入垣/升殿（批次69）', () => {
  it('五星居垣宫→明', () => {
    expect(checkStarState('木星', 100, true, '寅', '火星')).toBe('明');
    expect(checkStarState('木星', 100, true, '亥', '火星')).toBe('明');
    expect(checkStarState('火星', 100, true, '卯', '金星')).toBe('明');
    expect(checkStarState('火星', 100, true, '戌', '金星')).toBe('明');
    expect(checkStarState('土星', 100, true, '子', '水星')).toBe('明');
    expect(checkStarState('土星', 100, true, '丑', '水星')).toBe('明');
    expect(checkStarState('金星', 100, true, '辰', '木星')).toBe('明');
    expect(checkStarState('金星', 100, true, '酉', '木星')).toBe('明');
    expect(checkStarState('水星', 100, true, '巳', '土星')).toBe('明');
    expect(checkStarState('水星', 100, true, '申', '土星')).toBe('明');
  });
  it('非居垣宫躔升殿宿→明（木星躔角/斗/奎/井，B396 绝对黄经锚）', () => {
    // B396 后 checkStarState 直配绝对黄经：角宿段 = [203.841, 215.841)（J2000）
    expect(checkStarState('木星', 208, true, '辰', '火星')).toBe('明'); // 躔角
    // 斗宿段 = [278.841, 300.841)
    expect(checkStarState('木星', 285, true, '丑', '火星')).toBe('明'); // 躔斗
    // 非垣非殿→半：绝对 30° → 娄宿段（金星殿宿，非木殿），酉非木垣
    expect(checkStarState('木星', 30, true, '酉', '火星')).toBe('半');
    // 历元参数入参：jd 显式传 J2000 与缺省一致
    expect(checkStarState('木星', 208, true, '辰', '火星', 2451545.0)).toBe('明');
    // 旧口径语义变化留痕：木星绝对 5° 旧误判角宿→明；修复后为壁宿→半
    expect(checkStarState('木星', 5, true, '戌', '火星')).toBe('半');
  });
  it('日月仍按昼夜、四余仍按昼夜', () => {
    expect(checkStarState('太阳', 100, true, '午', '火星')).toBe('明');
    expect(checkStarState('太阳', 100, false, '午', '火星')).toBe('暗');
    expect(checkStarState('罗睺', 100, false, '辰', '木星')).toBe('明');
    expect(checkStarState('罗睺', 100, true, '辰', '木星')).toBe('半');
  });
});
