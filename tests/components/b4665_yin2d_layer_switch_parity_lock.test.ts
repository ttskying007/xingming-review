/**
 * B4665 —— 2D 引擎图层 ⊆ 阴宅工具栏开关（缺开关 = 用户只能"全显"，无法单独关掉）。
 * 由来：B4644 新加的「桥梁」层与「寻穴范围」在引擎里有组、界面上没有开关；已补。
 * 唯一豁免：「罗盘」由专用浮层/中心叠加控制（`YinLuopanDock` + 中心罗盘），不走图层开关。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const TM = 'src/components/visualizations/TerrainMap.tsx';
const TB = 'src/components/panels/yin/YinToolbar.tsx';
const EXEMPT: Record<string, string> = {
  罗盘: '由专用浮层/中心叠加控制（YinLuopanDock + 中心罗盘），另有透明度与大小控件',
};

const groups = () => [...new Set([...fs.readFileSync(TM, 'utf8').matchAll(/getGroup\('([^']+)'\)/g)].map(m => m[1]))].sort();
const switches = () => new Set([...fs.readFileSync(TB, 'utf8').matchAll(/key:\s*'([^']+)'/g)].map(m => m[1]));

describe('B4665 2D 图层 ⊆ 开关', () => {
  it('① 除豁免项外，每个 2D 图层组都有开关', () => {
    const sw = switches();
    const missing = groups().filter(g => !sw.has(g) && !EXEMPT[g]);
    expect(missing).toEqual([]);
  });

  it('② 豁免必须写理由（不许静默白名单）', () => {
    for (const [k, reason] of Object.entries(EXEMPT)) expect(reason.length).toBeGreaterThan(8);
    expect(Object.keys(EXEMPT)).toEqual(['罗盘']);
  });

  it('③ 新补的两个开关在场（桥梁 / 寻穴范围圈）', () => {
    const s = fs.readFileSync(TB, 'utf8');
    expect(s).toContain("{ key: '桥梁', label: '桥梁'");
    expect(s).toContain("{ key: '寻穴范围', label: '寻穴范围圈'");
  });

  it('④ 反证：从工具栏删掉 桥梁 ⇒ ① 红（闸门真的在看）', () => {
    const sw = switches();
    sw.delete('桥梁');
    const missing = groups().filter(g => !sw.has(g) && !EXEMPT[g]);
    expect(missing).toContain('桥梁');
  });
});
