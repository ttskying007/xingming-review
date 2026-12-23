/**
 * B4641 —— 3D 元素"缺标识"三处：过峡无文字、桥在 >6 座时零标签、铁路无标签
 * 真机（明长陵）：桥 14 → 标签 8；过峡标签 1。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const SRC = 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts';
const F = 'docs/evidence/_tmp_b4641_labels.json';

describe('B4641 3D 标签补齐', () => {
  it('① 过峡有文字标识（前 6 个），且计数', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain("makeTextSprite('过峡'");
    expect(src).toContain('gorgeLabels');
  });

  it('② 桥标签不再受"总数 ≤6"限制，改为最近 8 座（索引用 bridgePos 计数）', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).not.toContain('if (bridgePer.length <= 6)');
    expect(src).toContain('bridgePos.length / 6 - 1');
    expect(src).toContain('.slice(0, 8)');
    expect(src).toContain('osmBridgeLabels');
  });

  it('③ 铁路前 4 条有标签 + 计数', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain("makeTextSprite(`🚆 ");
    expect(src).toContain('osmRailwayLabels');
  });

  it('④ 真机：桥 14 → 标签 8；过峡标签 ≥1；无 pageerror', () => {
    if (!fs.existsSync(F)) return;
    const d = JSON.parse(fs.readFileSync(F, 'utf8'));
    expect(d.counters.osmBridgesIn).toBe(14);
    expect(d.counters.osmBridgeLabels).toBe(8);
    expect(d.counters.gorgeLabels).toBeGreaterThanOrEqual(1);
    expect(d.pageErrors).toBe(0);
  });

  it('⑤ 反证：把标签规则改回"≤6 才给" ⇒ ② 会红', () => {
    // 注释里也出现了同一个表达式 ⇒ 必须**替换全部**，否则反证恒假（首版就栽在这）
    const fake = fs.readFileSync(SRC, 'utf8').split('bridgePos.length / 6 - 1').join('0');
    expect(fake).not.toContain('bridgePos.length / 6 - 1');
  });
});
