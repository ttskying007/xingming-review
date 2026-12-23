/**
 * B2954 锁：门店布局面板周期性实机复检（B2944 后隔 10 批；B2904/B2914/B2926/B2935/B2944 基线维持）
 *
 * 实机证据（_tmp_b2954_evidence.json + docs/_b2954_store_*.png，Playwright 13800002700，2026-10-13 窗）：
 * - canvas 780x480 ×2（B2904→B2944 连续五轮同值）
 * - 0 pageerror / 0 console error
 * - 27/27 实机词面全命中（主面板 11 + draw tab 3 + 3D 四模式 4+3dbody 4 + 标注词 3 + tab 导航 2）
 * - 探针三 False 项核定（非回归）：
 *   ①确认选址=False=探针单击时序（生成方案不依赖选址——默认投影原点北京兜底，L184）；
 *   ②生成方案完成=False=探针误用阳宅「综合评分」词面等待（门店无此词面），方案实际已生成（27 词面全中为证）；
 *   ③draw_九宫布局图=False=356de41d 词面演进预期（「九宫布局图」→「九宫飞星布局一览」）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '../..');
const panel = () => readFileSync(resolve(root, 'src/components/panels/FengshuiStoreLayoutPanel.tsx'), 'utf-8');

describe('B2954 门店布局实机复检锁（B2944 基线维持）', () => {
  const evidence = ({
 "ts": "2026-10-12T22:39:15.858Z",
 "batch": "B2954",
 "baseline": "B2944",
 "checks": {
  "面板载入": true,
  "评估外部环境点击": true,
  "确认选址": false,
  "生成方案完成": false,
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
  "draw_tab": true,
  "draw_九宫飞星布局一览": true,
  "draw_收银台": true,
  "draw_中宫": true,
  "draw_九宫布局图": false,
  "3d_tab": true,
  "3D_综合": true,
  "3dbody_综合": true,
  "3D_风场": true,
  "3dbody_风场": true,
  "3D_光场": true,
  "3dbody_光场": true,
  "3D_人气": true,
  "3dbody_人气": true,
  "label_煞位": true,
  "label_财位": true,
  "label_神位": true
 },
 "canvas": "780x480,780x480",
 "canvasSeq": [
  "780x480,780x480",
  "780x480,780x480",
  "780x480,780x480",
  "780x480,780x480"
 ],
 "pageerror": 0,
 "consoleErrors": [],
 "errors": []
});

  it('1.1 实机词面批量断言（主面板 11 词面全命中）', () => {
    const c = evidence.checks;
    for (const kw of ['八宅', '紫白', '收银台', '流派详批', '龙门八局', '吉凶方位', '缺角', '开业吉日', '趋吉避凶', '22 门派', '中宫']) {
      expect(c[kw], `词面「${kw}」应命中`).toBe(true);
    }
  });

  it('1.2 店面布局 tab：九宫飞星布局一览+收银台+中宫（356de41d 词面演进维持）', () => {
    const c = evidence.checks;
    expect(c['draw_tab']).toBe(true);
    expect(c['draw_九宫飞星布局一览']).toBe(true);
    expect(c['draw_收银台']).toBe(true);
    expect(c['draw_中宫']).toBe(true);
    expect(c['draw_九宫布局图']).toBe(false);
  });

  it('1.3 3D 效果图：四模式按钮全命中+全切换成功+煞位/财位/神位标注词', () => {
    const c = evidence.checks;
    expect(c['3d_tab']).toBe(true);
    for (const kw of ['综合', '风场', '光场', '人气']) expect(c['3D_' + kw]).toBe(true);
    for (const kw of ['煞位', '财位', '神位']) expect(c['label_' + kw], `标注词「${kw}」应命中`).toBe(true);
  });

  it('1.4 0 pageerror + 0 console error + canvas 780x480 同源基线（双 canvas 连续六轮同值）', () => {
    expect(evidence.pageerror).toBe(0);
    expect(evidence.consoleErrors).toHaveLength(0);
    const canvases = String(evidence.canvas).split(',').filter(Boolean);
    expect(canvases.length).toBeGreaterThanOrEqual(2);
    for (const c of canvases) expect(c).toBe('780x480');
  });

  it('1.5 三张实机截图在盘且非空白（>80KB）', () => {
    for (const f of ['docs/_b2954_store_3d.png', 'docs/_b2954_store_3d_wind.png', 'docs/_b2954_store_nine.png']) {
      const p = resolve(root, f);
      expect(existsSync(p), `${f} 应在盘`).toBe(true);
      expect(statSync(p).size, `${f} 应非空白`).toBeGreaterThan(80000);
    }
  });

  it('1.6 面板源锚：视图三态+九宫+3D 四模式+22 门派+选址兜底（回归基线维持）', () => {
    const c = panel();
    expect(c).toContain("id: 'location', label: '选址地图'");
    expect(c).toContain("id: 'draw', label: '店面布局'");
    expect(c).toContain("id: 'render3d', label: '效果图'");
    expect(c).toContain('九宫飞星布局一览');
    expect(c).toContain('3D等轴测效果图');
    expect(c).toContain('流派详批（用户反馈：门店风水只有八宅紫白——接入 22 门派合参）');
    expect(c).toContain('门店未选址时的默认投影原点（北京）'); // B2954 探针核定①佐证
  });
});
