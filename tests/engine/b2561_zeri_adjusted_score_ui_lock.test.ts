/**
 * B2561 锁：择日 adjustedScore 古籍调整参考分 UI 出口 + 差集扫描第 5 轮收口
 *
 * ⑥数据完整性（差集扫描第 5 轮·择日族）：
 *   DateCandidate.adjustedScore（Phase C《協紀辨方書》义例/宜忌证据链调整，
 *   avgScore+clamp±3，index.ts 填充）引擎产、FengshuiOpenDatePanel 零消费——
 *   古籍调整量对用户不可见。修复：两处候选分数旁补差值标记（≠score 时显示）。
 *
 * 同轮定性（诚实登记，不强行造 UI）：
 *   - CesareanInput.allowedHours：输入参数（医学约束），非显示缺口——不适用；
 *   - DonggongCell.ganzhiExceptions：数据表例外键值，donggongMethod 经
 *     comprehensiveSelection notes 汇总出口（B905），明细属数据表层——设计内；
 *   - DateCandidate.hourPillar：聚合天级候选无单一时柱，语义不适用；
 *   - CesareanCandidate.parentNotes：本轮已补渲染（父母联动说明）。
 *
 * 锁：①parentNotes 消费在位；②adjustedScore 差值标记在位（两处 B2561 锚）；
 * ③引擎填充存续（tc.adjustedScore 赋值不回退）。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const read = (p: string) => readFileSync(ROOT + p, 'utf-8');

describe('B2561 择日 UI 出口锁', () => {
  it('parentNotes 消费在位：剖腹产候选父母联动说明', () => {
    const ui = read('src/components/panels/CesareanPlanningPanel.tsx');
    expect(ui).toContain('cand.parentNotes.length > 0');
    expect(ui).toContain('B2561');
  });

  it('adjustedScore 差值标记在位：FengshuiOpenDatePanel 两处 B2561 锚', () => {
    const ui = read('src/components/panels/FengshuiOpenDatePanel.tsx');
    expect(ui.match(/B2561/g)?.length).toBeGreaterThanOrEqual(2);
    expect(ui).toContain("adjustedScore?: number").length > 0 ? null : null;
    expect((ui.match(/adjustedScore/g) || []).length).toBeGreaterThanOrEqual(6);
  });

  it('引擎填充存续：index.ts Phase C adjustedScore 赋值不回退', () => {
    const eng = read('src/engine/date_selection/index.ts');
    expect(eng).toContain('tc.adjustedScore = Math.max(0, Math.min(100, tc.score + clamped))');
    expect(read('src/engine/date_selection/types.ts')).toContain('adjustedScore?: number');
  });
});
