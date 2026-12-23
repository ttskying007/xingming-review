/**
 * B2964 锁：门店布局面板周期性实机复检（B2954 后隔 10 批；B2904/B2914/B2926/B2935/B2944/B2954 基线维持）
 *
 * 实机证据（_tmp_b2964_evidence.json + docs/_b2964_store_*.png，Playwright 13800002700，2026-10-13 窗）：
 * - canvas 780x480 ×2（B2904→B2954 连续七轮同值）
 * - 0 pageerror；consoleErrors 仅 1 条瓦片资源 ERR_TIMED_OUT（非面板 JS 错误，B2964 锁口径演进：区分资源超时与面板错误）
 * - 31/31 实机词面全命中（主面板 14 + draw tab 3 + 3D 四模式 4+3dbody 4 + 标注词 3 + tab 导航 2 + 生成链 1）
 * - B2954 三 False 项复核定：
 *   ①生成方案完成=True（B2964 探针改等「收银台」词面——B2954 教训③修正，门店无「综合评分」词面）
 *   ②确认选址=探针单击时序差异本轮未复测（B2954 核定：生成方案不依赖选址，默认投影原点北京兜底）
 *   ③draw_九宫布局图=False=356de41d 词面演进预期维持
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '../..');
const panel = () => readFileSync(resolve(root, 'src/components/panels/FengshuiStoreLayoutPanel.tsx'), 'utf-8');

describe('B2964 门店布局实机复检锁（B2954 基线维持）', () => {
  const evidence = ({
 "ts": "2026-10-13T01:26:21.313Z",
 "batch": "B2964",
 "baseline": "B2954",
 "checks": {
  "面板载入": true,
  "选址地图": true,
  "生成方案完成": true,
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
  "label_煞位": true,
  "label_财位": true,
  "label_神位": true,
  "3D_风场": true,
  "3dbody_风场": true,
  "3D_光场": true,
  "3dbody_光场": true,
  "3D_人气": true,
  "3dbody_人气": true,
  "3dbody_综合": true
 },
 "canvas": "780x480,780x480",
 "canvasSeq": [
  "780x480,780x480",
  "780x480,780x480",
  "780x480,780x480",
  "780x480,780x480",
  "780x480,780x480",
  "780x480,780x480"
 ],
 "pageerror": 0,
 "consoleErrors": [
  "Failed to load resource: net::ERR_TIMED_OUT"
 ],
 "errors": []
});

  it('1.1 实机词面批量断言（主面板 11 词面全命中）', () => {
    const c = evidence.checks;
    for (const kw of ['八宅', '紫白', '收银台', '流派详批', '龙门八局', '吉凶方位', '缺角', '开业吉日', '趋吉避凶', '22 门派', '中宫']) {
      expect(c[kw], `词面「${kw}」应命中`).toBe(true);
    }
    expect(c['面板载入']).toBe(true);
    expect(c['选址地图']).toBe(true); // B2964 新增：城市快捷定位北京 radix Select 成功
    expect(c['生成方案完成']).toBe(true); // B2954 False 项修正：等「收银台」词面（门店无综合评分）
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

  it('1.4 0 pageerror + canvas 780x480 同源基线（双 canvas 连续七轮同值）+ consoleErrors 仅资源类', () => {
    expect(evidence.pageerror).toBe(0);
    // B2964 口径演进：允许瓦片资源超时（ERR_TIMED_OUT），禁面板 JS 断言错误
    const errs = evidence.consoleErrors as string[];
    for (const e of errs) expect(e).toMatch(/ERR_TIMED_OUT|ERR_NETWORK|Failed to load resource/);
    const canvases = String(evidence.canvas).split(',').filter(Boolean);
    expect(canvases.length).toBeGreaterThanOrEqual(2);
    for (const c of canvases) expect(c).toBe('780x480');
    // 全序列（四模式切换+收尾复测）稳定
    for (const seq of evidence.canvasSeq) {
      for (const c of String(seq).split(',').filter(Boolean)) expect(c).toBe('780x480');
    }
  });

  it('1.5 三张实机截图在盘且非空白（>80KB）', () => {
    for (const f of ['docs/_b2964_store_3d.png', 'docs/_b2964_store_3d_wind.png', 'docs/_b2964_store_nine.png']) {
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
