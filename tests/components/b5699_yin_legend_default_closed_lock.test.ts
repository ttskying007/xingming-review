/**
 * B5699（用户反馈：阴宅图例遮挡主地图）——
 *  ① 2D `MapLegend` 默认**收起**（原 B4769 首次访问自动展开 220px 面板压地图底部）；
 *  ② 3D `YinTerrain3DScene` 底部图例默认**收起**（31 条铺开成多行），点「▶ 图例（N）」展开；
 *  ③ 3D 右上徽标/信息面板改竖排容器（原先 coverageGap 与 plainDragon 都 top-3 right-3 mt-8 ⇒ 互相叠住）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TM = readFileSync(ROOT + 'src/components/visualizations/TerrainMap.tsx', 'utf8');
const SCENCE = readFileSync(ROOT + 'src/components/visualizations/YinTerrain3DScene.tsx', 'utf8');

describe('B5699 · 2D 图例默认收起', () => {
  it('初始 expanded=false，不再读 xmsy_yin2d_legend_seen 自动展开', () => {
    const idx = TM.indexOf('function MapLegend()');
    const seg = TM.slice(idx, idx + 900);
    expect(seg).toContain('const [expanded, setExpanded] = useState(false);');
    expect(seg).not.toContain("localStorage.getItem('xmsy_yin2d_legend_seen')");
    expect(seg).not.toContain('markSeen');
  });

  it('切换控件在 + 展开态限高滚动 + data-testid', () => {
    expect(TM).toContain('data-testid="yin2d-legend-toggle"');
    expect(TM).toContain('data-testid="yin2d-legend"');
    expect(TM).toContain("maxHeight: '42vh', overflowY: 'auto'");
    expect(TM).toContain("expanded ? '▼ 收起图例' : '▶ 图例'");
  });
});

describe('B5699 · 3D 底部图例默认收起（可展开）', () => {
  it('状态 legendOpen 默认 false；展开按钮带数量', () => {
    expect(SCENCE).toContain('const [legendOpen, setLegendOpen] = useState(false);');
    expect(SCENCE).toContain('data-testid="yin3d-legend-toggle"');
    expect(SCENCE).toContain('data-testid="yin3d-legend"');
    expect(SCENCE).toContain('▶ 图例（${LEGEND_ITEMS.length}）');
  });

  it('展开态限高 + 滚动 + 条目不换行', () => {
    expect(SCENCE).toContain('max-h-[35vh] overflow-y-auto');
    expect(SCENCE).toContain('whitespace-nowrap');
  });

  it('图例内容仍在源码里（b4674/b4736 覆盖锁不受影响）', () => {
    for (const k of ['寻龙引擎', '山脊骨架', '山谷骨架', '洼地积水', '形家圆环', '流动尾迹', '灰=该层已关']) {
      expect(SCENCE).toContain(k);
    }
  });
});

describe('B5699 · 右上浮层防堆叠', () => {
  it('水系/缺块/平洋/信息面板都在同一个竖排容器里（不再各自 absolute top-3）', () => {
    const start = SCENCE.indexOf('B5699（用户反馈）：右上徽标改');
    expect(start).toBeGreaterThan(0);
    const seg = SCENCE.slice(start, start + 6000);
    expect(seg).toContain('absolute top-3 z-20 flex flex-col items-end gap-1');
    expect(seg).toContain('data-testid="yin3d-info-panel"');
    // 反证：信息面板不是再单独 absolute top-3 right-3
    expect(seg).not.toContain('className="absolute top-3 right-3 w-56');
    // 三个徽标不再各自 absolute top-3 / mt-8
    expect(seg).not.toContain('absolute top-3 z-20 rounded-md border');
    expect(seg).not.toContain('absolute top-3 z-20 mt-8');
  });

  it('图标字号下限：8px/10px 的可点下载与按钮图标升到 12px', () => {
    const XJ = readFileSync(ROOT + 'src/components/panels/yin/XingjiaSketchCard.tsx', 'utf8');
    expect(XJ).not.toContain('className="w-2 h-2"');
    expect(XJ).toContain('<Download className="w-3 h-3" />');
    const ME = readFileSync(ROOT + 'src/components/panels/yin/ManualEditControls.tsx', 'utf8');
    expect(ME).not.toContain('w-2.5 h-2.5');
  });
});
