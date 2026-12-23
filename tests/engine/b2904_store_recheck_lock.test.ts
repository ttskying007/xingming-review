
/**
 * B2904 测试锁：门店布局面板周期性实机复检（B2869 后回归）
 *
 * 实机证据（Playwright 13800002700 → 门店布局 → 🏪生成门店布局方案 → 视图切换三态）：
 * ①选址地图（MapLibre 瓦片+前门定位+外煞图例 20 种）②店面布局视图=「九宫飞星布局一览」
 * 九宫格（巽4/离9/坤2+收银台标注/震3/中宫5/兑7/艮8/坎1/乾6+中宫高亮）③效果图视图=「3D等轴测效果图」
 * （气场/风场/光场/人气四图层开关+煞位/财位/神位 3D 标注+六帝铜钱/文昌塔催动项）。
 * 截图：docs/_b2904_store.png / _b2904_nine2.png / _b2904_3d.png；0 pageerror。
 * 与 B2896 阳宅复检同构：本锁锚定「视图三态+九宫词面+3D 词面」回归基线。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '../..');
const panel = () => readFileSync(resolve(root, 'src/components/panels/FengshuiStoreLayoutPanel.tsx'), 'utf-8');

describe('B2904 门店布局实机复检锁', () => {
  it('实机证据截图在盘（三态：主面板/九宫/3D）', () => {
    for (const f of ['docs/_b2904_store.png', 'docs/_b2904_nine2.png', 'docs/_b2904_3d.png']) {
      expect(existsSync(resolve(root, f)), `${f} 应在盘`).toBe(true);
    }
  });

  it('视图三态切换条（选址地图/店面布局/效果图）在源', () => {
    const c = panel();
    expect(c).toContain("id: 'location', label: '选址地图'");
    expect(c).toContain("id: 'draw', label: '店面布局'");
    expect(c).toContain("id: 'render3d', label: '效果图'");
    expect(c).toContain("activeView === 'draw'");
    expect(c).toContain("activeView === 'render3d'");
  });

  it('九宫飞星布局一览 + NinePalaceGrid（实机锚：九宫格/收银台/中宫标注）', () => {
    const c = panel();
    expect(c).toContain('九宫飞星布局一览');
    expect(c).toContain('NinePalaceGrid');
    expect(c).toContain('点击底部按钮生成布局方案后，此处展示九宫布局');
  });

  it('3D 等轴测效果图 + 图层开关（风场/光场/人气——实机截图锚四态钮）', () => {
    const c = panel();
    expect(c).toContain('3D等轴测效果图');
    expect(c).toContain("'风场' : mode === 'light' ? '光场' : mode === 'people' ? '人气'");
    expect(c).toContain("mode === 'wind' ? '风场'");
  });

  it('右侧结果栏核心区块（流派详批 22 门派/龙门八局/吉凶方位/缺角/开业吉日/趋吉避凶）', () => {
    const c = panel();
    expect(c).toContain('流派详批（用户反馈：门店风水只有八宅紫白——接入 22 门派合参）');
    expect(c).toContain('龙门八局');
    expect(c).toContain('吉凶方位标注');
    expect(c).toContain('趋吉避凶');
    expect(c).toContain('开业吉日');
    expect(c).toContain('缺角');
  });

  it('外煞图例 20 种（StoreShaDrawLayer SHA_TOOL_META：山体/水体/反弓/尖角/探头/隔角等）+ 多点选址对比', () => {
    const c = panel();
    const layer = readFileSync(resolve(root, 'src/components/visualizations/StoreShaDrawLayer.tsx'), 'utf-8');
    for (const sha of ['山体', '水体/河道', '道路', '反弓路/河', '尖角煞', '探头煞', '隔角煞', '壁刀煞', '镰刀煞', '穿心煞', '天斩缝']) {
      expect(layer).toContain(sha);
    }
    expect(c).toContain('StoreShaDrawLayer');
    expect(c).toContain('多点选址对比');
  });

  it('B2898 浮点尾差治理未回归（extractSiteScores r1 取整仍在 grave_relocation）', () => {
    const gr = readFileSync(resolve(root, 'src/engine/fengshui/yin/grave_relocation.ts'), 'utf-8');
    expect(gr).toContain('Math.round');
  });
});
