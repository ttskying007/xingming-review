/**
 * B5635 —— **2D 清零**：四视图矩阵里 2D 缺的 5 项（形家 / 龙真伪 / 水文流向 / 风场 / 流动尾迹）。
 *
 * 先纠正了矩阵的两处**假缺口**（token 不从代码里取 ⇒ 判据自己骗自己）：
 *  - 桥塔铁路：2D 用的是 `osmTowersList / osmRailwaysList / osmBridges`（B3290/B4644），不是 `osmStructures`；
 *  - 脊谷骨架：2D **不接 prop**，自己在 DEM 上跑 `extractRidgeValleyLines`（B4726/B4727）。
 * 所以真正缺的是 5 项，本批全部接上（风场/尾迹用**静态**箭头与虚线，2D 不做动画以免吃帧率）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const MAP = 'src/components/visualizations/TerrainMap.tsx';
const VIEW = 'src/components/panels/yin/YinMapView.tsx';
const TOOLBAR = 'src/components/panels/yin/YinToolbar.tsx';

describe('B5635 2D 五要素接线 + 矩阵清零', () => {
  it('① TerrainMap 三 prop + 五个图层组 + DEM 现算流向', () => {
    const m = fs.readFileSync(MAP, 'utf8');
    for (const k of ['xingjiaElements?:', 'dragonAuthenticity?:', 'windField?:']) expect(m).toContain(k);
    for (const g of ["ensure('形家')", "ensure('龙真伪')", "ensure('水文流向')", "ensure('风场')", "ensure('流动尾迹')"]) {
      expect(m, `缺图层组 ${g}`).toContain(g);
    }
    // 流向必须真的算，不是"画个方向"：D8 场 + 方位角
    expect(m).toContain('computeFlowDirectionField');
    expect(m).toContain('D8_BEARING');
    // 2D 的 demData 是二维数组形态，必须显式转换（否则 width 不存在 —— 首版就踩了）
    expect(m).toContain('const flat = new Float32Array(demW * demH)');
    // 自证计数
    for (const k of ['xingjia', 'hydrologyArrows2d', 'flowTrails2d', 'windArrows2d']) expect(m).toContain(k);
  });

  it('② 面板接线 + 开关（可关闭，不必重启）', () => {
    const v = fs.readFileSync(VIEW, 'utf8');
    expect(v).toContain('xingjiaElements={(mainResult?.details as any)?.xingjiaElements}');
    expect(v).toContain('dragonAuthenticity={mainResult?.details?.dragonAuthenticity');
    expect(v).toContain('windField={(mainResult?.details as any)?.windField ?? null}');
    // 必须接在 TerrainMap 上（不是 3D 场景）——用"后继是 nineStarData"定位
    expect(v).toMatch(/windField=\{\(mainResult\?\.details as any\)\?\.windField \?\? null\}\s+nineStarData=/);
    const t = fs.readFileSync(TOOLBAR, 'utf8');
    for (const k of ['形家', '龙真伪', '水文流向', '风场', '流动尾迹']) expect(t).toContain(`key: '${k}'`);
  });

  it('③ 矩阵：2D 与 3D 缺口同时清零（30 要素 × 5 视图全 ✓）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_yin_fourview_coverage.mjs', '--json'], { encoding: 'utf8' });
    const j = JSON.parse(out) as { gaps: { unread: string[]; single: string[]; missingDragon: string[]; missing2d: string[]; emptyViews: string[] } };
    expect(j.gaps).toEqual({ unread: [], single: [], missingDragon: [], missing2d: [], emptyViews: [] });
    expect(() => execFileSync(process.execPath, ['scripts/audit_yin_fourview_coverage.mjs', '--gate'], { encoding: 'utf8' })).not.toThrow();
  });
});
