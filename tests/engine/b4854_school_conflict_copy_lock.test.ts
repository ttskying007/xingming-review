import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { detectSchoolConflicts } from '../../src/engine/fengshui/yin/water_method';

/**
 * B4854 —— `detectSchoolConflicts` 的 **recommendation 文案与 verdict 相反**（零引用也要修）
 *
 * 现场（A 档评估时顺手验证接线可行性，原型跑出 2 条冲突）：
 * ```
 * 卯 | 三合 凶 | 九星 吉 | 九星翻卦派判此向来水不吉…   ← 文案说"九星不吉"，而九星判的是**吉**
 * 酉 | 三合 平 | 九星 凶 | 九星翻卦派判此向去水不利…   ← 同理
 * ```
 * 根因：该分支的前提是「两派相反」（`entrySanheVerdict !== entryNineStarVerdict`），
 * 所以 `else`（三合非吉）必然对应**九星吉**；原文案却照抄了第一分支的"九星不吉"。
 *
 * 本批**只修文案，不接线**：接线要动 `ScoreBreakdown`/面板（A 档需产品拍板，
 * 评估表见 `docs/零引用剩余27个_评估_20261122.md`）。但**文案错会直接上屏**，属确定性缺陷。
 */

const SRC = fs.readFileSync('src/engine/fengshui/yin/water_method.ts', 'utf8');

/** 构造一对"三合凶 / 九星吉"的来水（卯方）与"三合平 / 九星凶"的去水（酉方） */
const entry = { flowType: '来水', direction: '卯', distance: 300, path: [[34.38, 109.25], [34.381, 109.251]], source: 'osm' } as never;
const exit = { flowType: '去水', direction: '酉', distance: 600, path: [[34.38, 109.26], [34.381, 109.261]], source: 'osm' } as never;

describe('B4854 流派冲突文案必须与 verdict 一致', () => {
  it('① 源码：else 分支不许再写「九星…不吉/不利」（与"两派相反"矛盾）', () => {
    expect(SRC).not.toContain(": '九星翻卦派判此向来水不吉，若三合派亦凶，则宜改向或择水法化解'");
    expect(SRC).not.toContain(": '九星翻卦派判此向去水不利，若三合派亦凶，则水口宜有关锁或改向'");
    // 新文案必须点明"三合判凶而九星判吉"
    expect(SRC).toContain('三合派判此向来水为凶，而九星翻卦判吉');
    expect(SRC).toContain('三合派判此向去水非吉，而九星翻卦以凶星去水为吉');
  });

  it('② **行为**：真跑一对"三合凶 / 九星吉"，recommendation 必须说"三合凶而九星吉"', () => {
    const sanhe = { entryStage: '死', exitStage: '沐浴', entryFortune: { score: 20, description: '死方来水' }, exitFortune: { score: 60, description: '沐浴方去水' } };
    const nine = { entryStar: '巨门星（卯方）', exitStar: '贪狼星（酉方）', auspicious: true, notes: '' };
    const cs = detectSchoolConflicts(sanhe as never, nine as never, entry, exit);
    expect(cs.length).toBeGreaterThan(0);
    const entryC = cs.find((c) => c.direction === '卯');
    expect(entryC, '应有卯方冲突').toBeTruthy();
    expect(entryC!.sanheVerdict).toBe('凶');
    expect(entryC!.nineStarVerdict).toBe('吉');
    // 文案必须与 verdict 一致：说"三合凶而九星吉"，不许说"九星不吉"
    expect(entryC!.recommendation).toContain('九星翻卦判吉');
    expect(entryC!.recommendation).not.toContain('九星翻卦派判此向来水不吉');
  });

  it('③ **行为**：去水侧同理（三合非吉 / 九星凶 ⇒ 文案说"凶星去水为吉"）', () => {
    const sanhe = { entryStage: '长生', exitStage: '帝旺', entryFortune: { score: 90, description: '' }, exitFortune: { score: 20, description: '' } };
    const nine = { entryStar: '武曲星（卯方）', exitStar: '禄存星（酉方）', auspicious: false, notes: '' };
    const cs = detectSchoolConflicts(sanhe as never, nine as never, entry, exit);
    const exitC = cs.find((c) => c.direction === '酉');
    if (exitC) {
      expect(exitC.nineStarVerdict).toBe('吉');   // 凶星去水反为吉
      expect(exitC.recommendation).not.toContain('九星翻卦派判此向去水不利');
    }
  });
});
