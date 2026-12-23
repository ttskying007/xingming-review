/**
 * B1033 永久测试：水口**关拦提示**（advisory-only）+ 面板接线
 *
 * 形法依据：水口**宜关锁**（有砂关拦）、忌**空旷直泻**（《雪心赋》《葬经翼》重水口砂与罗城）。
 * 本批综合三路证据给出一句判读：① 水口砂类（R15-T1.6：捍门/华表/北辰/罗星/下关砂…）；
 * ② 形法「罗城水口关锁」判定；③ B1032 双口径互参结果。
 *
 * **红线**：本函数**只产出提示文案，不改任何既有评分**；且文案一律附「实地踏勘」提醒
 * （砂之真假与关拦力度无法仅由 DEM 判定）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { waterGateLockAdvisory } from '../../src/engine/fengshui/yin/water_gate_crosscheck.ts';
import { crossCheckWaterGate } from '../../src/engine/fengshui/yin/water_gate_crosscheck.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const PANEL = read('src/components/panels/yin/YinResultsPanel.tsx');
const MOD = read('src/engine/fengshui/yin/water_gate_crosscheck.ts');

const mutual = crossCheckWaterGate({
  demGate: { coord: [29.5, 114.9] },
  osmGate: { position: [29.5, 114.9], isLocked: false },
  refPos: [29.5, 114.5],
});

describe('B1033 水口关拦提示', () => {
  it('无任一证据 → unknown（并提示实地踏勘）', () => {
    const r = waterGateLockAdvisory({});
    expect(r.level).toBe('unknown');
    expect(r.hasSand).toBe(false);
    expect(r.note).toContain('实地踏勘');
  });

  it('well-locked：有砂 且（形法关锁 或 互参相合）', () => {
    const a = waterGateLockAdvisory({ sandKinds: ['hanmen', 'luoxing'], isLocked: true });
    expect(a.level).toBe('well-locked');
    expect(a.hasSand).toBe(true);
    expect(a.note).toContain('收水有力');
    expect(a.note).toContain('实地核验');

    const b = waterGateLockAdvisory({ sandKinds: ['beichen'], crossCheck: mutual });
    expect(b.level).toBe('well-locked');
    expect(b.note).toContain('互为印证');
  });

  it('partly-locked：仅一侧证据（有砂但未关锁/未互参，或仅关锁/仅互参）', () => {
    expect(waterGateLockAdvisory({ sandKinds: ['luoxing'] }).level).toBe('partly-locked');
    expect(waterGateLockAdvisory({ isLocked: true }).level).toBe('partly-locked');
    expect(waterGateLockAdvisory({ crossCheck: mutual }).level).toBe('partly-locked');
    const diverse = waterGateLockAdvisory({
      isLocked: true,
      crossCheck: crossCheckWaterGate({
        demGate: { coord: [29.5, 114.95] },
        osmGate: { position: [29.5, 114.05] },
        refPos: [29.5, 114.5],
      }),
    });
    expect(diverse.level).toBe('partly-locked');
    expect(diverse.note).toContain('分岐');
  });

  it('open：无砂、未关锁、无互参 → 提示「水口宜收」并附实地踏勘', () => {
    const r = waterGateLockAdvisory({ isLocked: false });
    expect(r.level).toBe('open');
    expect(r.note).toContain('未见关拦');
    expect(r.note).toContain('罗星');
    expect(r.note).toContain('实地踏勘');
  });

  it('砂类去重与重要性排序（捍门/北辰/华表 优先于 罗星/下关砂）', () => {
    const r = waterGateLockAdvisory({
      sandKinds: ['xiaguan', 'luoxing', 'hanmen', 'hanmen', 'beichen'],
    });
    expect(r.sandKinds).toEqual(['hanmen', 'beichen', 'luoxing', 'xiaguan']);
    expect(r.sandKinds).toHaveLength(4); // 去重
  });

  it('advisory-only 红线：模块不引用评分链路，且文案必含核验/踏勘提示', () => {
    expect(MOD).not.toContain('point_selection');
    expect(MOD).not.toContain('weights');
    expect(MOD).not.toContain('score');
    // 每种非 unknown 结论都带核验提醒
    const notes = [
      waterGateLockAdvisory({ sandKinds: ['hanmen'], isLocked: true }).note,
      waterGateLockAdvisory({ sandKinds: ['luoxing'] }).note,
      waterGateLockAdvisory({ isLocked: false }).note,
    ];
    for (const n of notes) expect(/核验|踏勘/.test(n)).toBe(true);
  });

  it('面板接线：水法区展示关拦提示（含等级着色与标签），空态不渲染', () => {
    expect(PANEL).toContain("import { waterGateLockAdvisory } from '../../../engine/fengshui/yin/water_gate_crosscheck';");
    expect(PANEL).toContain('waterGateLockAdvisory({ sandKinds: kinds, isLocked: wg?.isLocked })');
    expect(PANEL).toContain("const sands = (ptDf?.waterMouthSands ?? []) as Array<{ kind?: string }>;");
    expect(PANEL).toContain("if (adv.level === 'unknown') return null;");
    expect(PANEL).toContain("'关拦有力' : adv.level === 'partly-locked' ? '部分关拦' : '未见关拦'");
    expect(PANEL).toContain('水口{label}：');
  });
});
