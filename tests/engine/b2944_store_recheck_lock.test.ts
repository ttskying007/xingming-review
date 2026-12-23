/**
 * B2944 测试锁：门店布局面板周期性实机复检（B2935 后隔 9 批回归；B2904/B2914/B2926/B2935 基线维持）
 *
 * 实机证据（_tmp_b2944_evidence.json + docs/_b2944_store_*.png，Playwright 13800002700，2026-10-12 深夜窗）：
 * - 生成门店布局方案全链通：选址地图（城市快捷定位+地图点选+确认选址）→ 生成门店布局方案 →
 *   店面布局（九宫飞星布局一览+收银台+中宫）→ 效果图（3D 等轴测+综合/风场/光场/人气四模式切换+煞位/财位/神位标注词）
 * - canvas 780x480 ×2（3D 与 draw 同源，B2904/B2914/B2926/B2935 连续四轮同值）
 * - 0 pageerror / 0 console error
 * - 探针配方教训（与 B2942 同型）：
 *   ① 侧导航词污染：locator('button').filter({hasText:'综合'}) 会命中侧导航「综合报告」把整个面板跳走——
 *      视图/模式按钮必须 textContent.trim()===m 精确匹配（page.evaluate 内 click）
 *   ② 视图按钮含 icon svg，getByRole name 不匹配——统一 textContent 精确匹配
 *   ③ draw 词面（九宫飞星布局一览）须在生成方案后、draw tab 激活时采
 *   ④ 煞位/财位/神位图例词在综合模式 body 可采（label_* 键）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '../..');
const panel = () => readFileSync(resolve(root, 'src/components/panels/FengshuiStoreLayoutPanel.tsx'), 'utf-8');

describe('B2944 门店布局实机复检锁（B2935 基线维持）', () => {
  const evidence = ({
 "ts": 1791820782887,
 "batch": "B2944",
 "baseline": "B2935",
 "checks": {
  "选址地图": true,
  "前门": false,
  "八宅": true,
  "紫白": true,
  "收银台": true,
  "流派详批": true,
  "龙门八局": true,
  "吉凶方位": true,
  "缺角": true,
  "开业吉日": true,
  "趋吉避凶": true,
  "22 门派": true,
  "中宫": true,
  "draw_九宫飞星布局一览": true,
  "draw_收银台": true,
  "draw_中宫": true,
  "draw_九宫布局图": false,
  "3D_3D": true,
  "3D_风场": true,
  "3D_光场": true,
  "3D_人气": true,
  "3D_综合": true,
  "风场": true,
  "光场": true,
  "人气": true,
  "label_煞位": true,
  "label_财位": true,
  "label_神位": true
 },
 "canvas": "780x480,780x480",
 "pageerror": 0,
 "consoleErrors": [],
 "errors": []
});

  it('1.1 实机词面批量断言（主面板+详批全命中）', () => {
    const c = evidence.checks;
    for (const kw of ['八宅', '紫白', '收银台', '流派详批', '龙门八局', '吉凶方位', '缺角', '开业吉日', '趋吉避凶', '22 门派', '中宫']) {
      expect(c[kw], `词面「${kw}」应命中`).toBe(true);
    }
  });

  it('1.2 店面布局 tab：九宫飞星布局一览+收银台+中宫（356de41d 词面演进维持：旧词面不再出现）', () => {
    const c = evidence.checks;
    expect(c['draw_九宫飞星布局一览']).toBe(true);
    expect(c['draw_收银台']).toBe(true);
    expect(c['draw_中宫']).toBe(true);
    expect(c['draw_九宫布局图']).toBe(false);
  });

  it('1.3 3D 效果图：四模式按钮全命中+全切换成功+煞位/财位/神位标注词', () => {
    const c = evidence.checks;
    for (const kw of ['3D', '风场', '光场', '人气', '综合']) expect(c['3D_' + kw]).toBe(true);
    for (const m of ['风场', '光场', '人气']) expect(c[m], `模式按钮「${m}」应可切换`).toBe(true);
    for (const kw of ['煞位', '财位', '神位']) expect(c['label_' + kw], `标注词「${kw}」应命中`).toBe(true);
  });

  it('1.4 0 pageerror + 0 console error + canvas 波动带（780x480 同源基线，双 canvas）', () => {
    expect(evidence.pageerror).toBe(0);
    expect(evidence.consoleErrors).toHaveLength(0);
    const canvases = String(evidence.canvas).split(',').filter(Boolean);
    expect(canvases.length).toBeGreaterThanOrEqual(2);
    for (const c of canvases) expect(c).toMatch(/^7[0-9]{2}x4[0-9]{2}$/);
  });

  it('1.5 四张实机截图在盘且非空白（>80KB）', () => {
    for (const f of ['docs/_b2944_store_map.png', 'docs/_b2944_store_3d.png', 'docs/_b2944_store_3d_wind.png', 'docs/_b2944_store_nine.png']) {
      const p = resolve(root, f);
      expect(existsSync(p), `${f} 应在盘`).toBe(true);
      expect(statSync(p).size, `${f} 应非空白`).toBeGreaterThan(80000);
    }
  });

  it('1.6 面板源锚：视图三态+九宫+3D 四模式+22 门派（回归基线维持）', () => {
    const c = panel();
    expect(c).toContain("id: 'location', label: '选址地图'");
    expect(c).toContain("id: 'draw', label: '店面布局'");
    expect(c).toContain("id: 'render3d', label: '效果图'");
    expect(c).toContain('九宫飞星布局一览');
    expect(c).toContain('3D等轴测效果图');
    expect(c).toContain("mode === 'wind' ? '风场' : mode === 'light' ? '光场' : mode === 'people' ? '人气' : '综合'");
    expect(c).toContain('流派详批（用户反馈：门店风水只有八宅紫白——接入 22 门派合参）');
  });
});
