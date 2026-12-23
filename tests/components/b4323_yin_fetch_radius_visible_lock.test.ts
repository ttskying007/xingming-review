/**
 * B4323 —— **取数半径必须显示在界面上**（它直接决定结论）
 *
 * 由来：B4320 把水系取数半径从 3km 放到"跟随寻龙范围（≤15km）"后，同一 20km 地块的
 * 最优穴位移动了 **13.5km**、综合分 **76 → 72**（B4322 台账已如实登记）。
 * 但面板上只有"实测水系 81 条 / 推演 4 条"，**看不出是按多大范围取的** ⇒
 * 用户会以为"同一个地方怎么两次结果差这么多"。
 *
 * 本批：`YinResultsPanel` 的水体来源卡片增加一行 `取数范围：水系 X.Xkm ／ 道路·桥塔 Y.Ykm`，
 * 数据来自 `details.osmTimings.radius / nearRadius`（B4321 起两者都在报告里）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PANEL = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');

describe('B4323 面板显示取数半径', () => {
  it('① 读的是报告里的两个半径字段（不是本地常量）', () => {
    expect(PANEL).toContain('osmTimings as { radius?: number; nearRadius?: number }');
    expect(PANEL).toContain('ot?.radius');
    expect(PANEL).toContain('ot?.nearRadius');
  });

  it('② 两张卡片都显示（仅实测 / 含推演分层），并带 testid', () => {
    const hits = PANEL.split('data-testid="yin_fetch_radius"').length - 1;
    expect(hits).toBe(2);
    expect(PANEL).toContain('取数范围');
  });

  it('③ 反证：半径不许写死成字面量（否则改了引擎、界面还说 3km）', () => {
    // 反例：出现 `取数范围：水系 3km` 这类硬编码
    expect(/取数范围：水系\s*\d/.test(PANEL)).toBe(false);
    // 必须是插值 ${waterR}
    expect(PANEL).toContain('{waterR}');
  });

  it('④ 缺字段时整行不渲染（旧报告/缺数据不许显示 "undefinedkm"）', () => {
    expect(PANEL).toContain('const waterR = fmtKm(ot?.radius);');
    expect(PANEL).toContain('{waterR && (');
    // 格式化必须有限性守卫
    expect(PANEL).toContain('Number.isFinite(m)');
  });
});
