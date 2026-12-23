/**
 * B4769 —— 图例「首次访问默认展开」**已被 B5699 取代**（用户反馈：图例挡住主地图）。
 * 本锁保留原意中仍成立的部分：切换可用 + localStorage 不可用时不抛（现在不再依赖 localStorage，
 * 天然满足），并明确**新契约为默认收起**（若有人改回首次自动展开，这里红）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B4769→B5699 图例展开/收起契约', () => {
  it('① 默认收起（不再读 xmsy_yin2d_legend_seen 自动展开）', () => {
    const s = fs.readFileSync('src/components/visualizations/TerrainMap.tsx', 'utf8');
    const idx = s.indexOf('function MapLegend()');
    const seg = s.slice(idx, idx + 700);
    expect(seg).toContain('useState(false)');
    expect(s).not.toContain("localStorage.getItem('xmsy_yin2d_legend_seen')");
  });

  it('② 点击切换（「▶ 图例」↔「▼ 收起图例」），无 localStorage 依赖 ⇒ 隐私模式不会抛', () => {
    const s = fs.readFileSync('src/components/visualizations/TerrainMap.tsx', 'utf8');
    expect(s).toContain('onClick={() => setExpanded(!expanded)}');
    expect(s).toContain("expanded ? '▼ 收起图例' : '▶ 图例'");
  });
});
