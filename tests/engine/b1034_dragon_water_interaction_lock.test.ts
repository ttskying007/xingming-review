/**
 * B1034 永久测试：龙水**交会**联合判读（《葬经》「界水而止」）
 *
 * 形法依据：《葬经》「**气乘风则散，界水则止**」——《雪心赋》《葬经翼》皆以「龙水交会」为结穴之要。
 * 本批量化「龙（山脊）↔ 水」几何关系并给出**提示**（advisory-only，不改评分）：
 *   · `meet`          龙水相交且交会角 ≥45°（横界，界水而止之正象）
 *   · `parallel`      龙水贴近但近平行（须察贴龙冲刷/割脚之嫌）
 *   · `perpendicular` 正交但未交（宜察远近与来去）
 *   · `near` / `apart` 邻近未交 / 相隔较远
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { analyzeDragonWaterMeeting } from '../../src/engine/fengshui/yin/dragon_water_interaction.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const PANEL = read('src/components/panels/yin/YinResultsPanel.tsx');
const MOD = read('src/engine/fengshui/yin/dragon_water_interaction.ts');

/** 东西向龙脉（同一纬度） */
const veinE: Array<[number, number]> = [[29.5, 114.0], [29.5, 114.2], [29.5, 114.4]];
/** 南北向水系（正交），与龙脉在 (29.5, 114.2) 相交 */
const waterNS: Array<[number, number]> = [[29.4, 114.2], [29.5, 114.2], [29.6, 114.2]];
/** 与龙脉平行且贴近的水系 */
const waterPara: Array<[number, number]> = [[29.5005, 114.0], [29.5005, 114.2], [29.5005, 114.4]];

describe('B1034 龙水交会判读', () => {
  it('正交相交（gap≈0、角≈90°）→ meet（界水而止）', () => {
    const m = analyzeDragonWaterMeeting({ veinPath: veinE, waterPath: waterNS, xuePos: [29.5, 114.25] })!;
    expect(m).toBeTruthy();
    expect(m.relation).toBe('meet');
    expect(m.meets).toBe(true);
    expect(m.gapM).toBeLessThan(60);
    expect(m.crossingAngleDeg).toBeGreaterThanOrEqual(45);
    expect(m.distanceToXueM).not.toBeNull();
    expect(m.note).toContain('界水而止');
    expect(m.note).toContain('实地踏勘');
  });

  it('贴近但近平行 → parallel（提示贴龙冲刷/割脚之嫌）', () => {
    const m = analyzeDragonWaterMeeting({ veinPath: veinE, waterPath: waterPara })!;
    expect(m.relation).toBe('parallel');
    expect(m.gapM).toBeLessThan(120);
    expect(m.crossingAngleDeg).toBeLessThan(25);
    expect(m.note).toContain('顺行');
    expect(m.note).toContain('割脚');
  });

  it('正交但**邻近未交**（120–360m）→ perpendicular（宜察远近与来去）', () => {
    // 南北向水系（正交），末端止于纬度 29.4975 ⇒ 与龙脉（29.5）最近 ≈278m：
    // 既 > 交会阈值 120m，又 ≤ 3× 阈值（360m）⇒ perpendicular
    const near: Array<[number, number]> = [[29.4900, 114.2], [29.4940, 114.2], [29.4975, 114.2]];
    const m = analyzeDragonWaterMeeting({ veinPath: veinE, waterPath: near })!;
    expect(m.gapM).toBeGreaterThan(120);
    expect(m.gapM).toBeLessThanOrEqual(360);
    expect(m.relation).toBe('perpendicular');
    expect(m.crossingAngleDeg).toBeGreaterThanOrEqual(70);
    expect(m.note).toContain('正交');
  });

  it('超出邻近带（>3×阈值）→ apart（宜扩界或另取证佐）', () => {
    const remote: Array<[number, number]> = [[29.35, 114.2], [29.4, 114.2], [29.45, 114.2]];
    const m = analyzeDragonWaterMeeting({ veinPath: veinE, waterPath: remote })!;
    expect(m.gapM).toBeGreaterThan(360);
    expect(m.relation).toBe('apart');
    expect(m.note).toContain('相隔较远');
  });

  it('阈值可覆盖：放宽交会距离后同一输入关系可能升级为 meet', () => {
    const semi: Array<[number, number]> = [[29.494, 114.2], [29.5, 114.2], [29.506, 114.2]];
    const strict = analyzeDragonWaterMeeting({ veinPath: veinE, waterPath: semi, meetDistanceM: 100 })!;
    const loose = analyzeDragonWaterMeeting({ veinPath: veinE, waterPath: semi, meetDistanceM: 1500 })!;
    expect(['meet', 'perpendicular', 'near']).toContain(strict.relation);
    expect(loose.relation).toBe('meet');
    // 同一输入：放宽阈值不应更严格
    expect(strict.gapM).toBe(loose.gapM);
  });

  it('退化输入返回 null（不抛错）', () => {
    expect(analyzeDragonWaterMeeting({ veinPath: [], waterPath: waterNS })).toBeNull();
    expect(analyzeDragonWaterMeeting({ veinPath: veinE, waterPath: [[29.5, 114.2]] })).toBeNull();
  });

  it('advisory-only 红线 + 面板接线', () => {
    // 模块不引用评分链路，且五种关系文案均带「提示/踏勘/察」类措辞
    expect(MOD).not.toContain('point_selection');
    expect(MOD).not.toContain('weights');
    expect(MOD).not.toContain('score');
    const notes = [
      analyzeDragonWaterMeeting({ veinPath: veinE, waterPath: waterNS })!.note,
      analyzeDragonWaterMeeting({ veinPath: veinE, waterPath: waterPara })!.note,
      analyzeDragonWaterMeeting({ veinPath: veinE, waterPath: [[29.35, 114.2], [29.4, 114.2]] })!.note,
      analyzeDragonWaterMeeting({ veinPath: veinE, waterPath: [[29.0, 114.2], [29.05, 114.2]] })!.note,
    ];
    for (const n of notes) expect(/踏勘|察|核/.test(n)).toBe(true);

    expect(PANEL).toContain("import { analyzeDragonWaterMeeting } from '../../../engine/fengshui/yin/dragon_water_interaction';");
    expect(PANEL).toContain('analyzeDragonWaterMeeting({');
    expect(PANEL).toContain("m.relation === 'meet' ? '龙水交会'");
    expect(PANEL).toContain("m.relation === 'parallel' ? '龙水顺行'");
    expect(PANEL).toContain("m.note.replace(/[*]{2}/g, '')");
  });
});
