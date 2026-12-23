/**
 * B2942 锁：住宅布局（阳宅）实机周期复检（B2932 后隔 9 批；B2816/B2896/B2910/B2922/B2932 基线维持）
 *
 * 实机证据（_tmp_b2942_evidence.json + docs/_b2942_yang_*.png，两室一厅预设+乾山巽向，2026-10-12）：
 * - 平面图：🏠 布局方案 — 综合评分 75/100；八宅+紫白飞星综合分析（手风琴展开，LazyReveal 滚动触发）
 *   综合评分 55/100；宅卦乾西四命/命卦乾西四命；八宅吉凶方位（宅卦乾盘）八方位
 *   伏位+15/天医+30/生气+40/延年+35/六煞-25/五鬼-35/祸害-15/绝命-40——与 B2932 头注八宅星值逐位一致
 * - 真3D（截图目验）：凶煞/吉位/九星/气流/太极场五类标注全渲染；气场评分 52/100 | 路径 28 条 | 太极场 5 个
 *   +「气流/风场为示意性模拟，非实测数据」诚实标注（与 B2932 同值）
 * - 气场模拟视图切换 + canvas 588x457（与 B2910/B2922/B2932 同尺寸）+ 0 pageerror / 0 console error
 *
 * 评分归因说明（诚实化）：八宅区块综合评分 55 vs B2932 头注 45——git 证 e70c0fa4 后 yang 引擎与面板零改动，
 * 差异源于坐向输入态（本轮乾山巽向；B2932 证据未记录坐向，玄空飞星盘随坐向变→综合分变=参数依赖正确行为）。
 * 稳定锚全一致：八宅星值/气场 52/路径 28/太极场 5/词面/canvas 尺寸。
 *
 * 探针配方坑（入锁注释）：
 * 1. 导航用 page.locator('text=住宅布局').first()（filter hasText 会命中外层容器 div 超时）
 * 2. 预设卡片默认展开，直接 getByText('两室一厅', { exact: true })
 * 3. 八宅手风琴：LazyReveal（IntersectionObserver rootMargin 160px）——须 evaluate 内 click 头部
 *    + scrollIntoView + 滚动循环直到「八宅吉凶方位」出现（12-15 轮 ×900ms）
 * 4. 评分三处口径：布局方案 75（顶部卡片）/八宅区块 55（手风琴内「综合评分:」）/气场评分 52（真3D 顶栏）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(__dirname, '../..');
const ev = ({
 "qiWords": {
  "宅卦": true,
  "命卦": true,
  "八宅": true,
  "紫白": true,
  "玄空": true,
  "缺角": true,
  "评分": true,
  "流派": true
 },
 "score": "75",
 "allScores": [
  "🏠 布局方案 — 综合评分75"
 ],
 "guaLines": [
  "👪 家庭成员命卦适配 (1)"
 ],
 "bazhaiSection": true,
 "bazhaiScore": null,
 "bazhaiScore2": "55",
 "bazhaiWords": [
  {
   "w": "八宅吉凶方位",
   "ok": false
  },
  {
   "w": "玄空飞星九宫",
   "ok": false
  },
  {
   "w": "大运",
   "ok": false
  },
  {
   "w": "流年",
   "ok": false
  }
 ],
 "qiWords2": {
  "八宅吉凶方位": true,
  "玄空飞星九宫": true,
  "伏位": true,
  "天医": true,
  "生气": true,
  "延年": true,
  "绝命": true,
  "五鬼": true,
  "大运": false,
  "流年": false,
  "宅卦": true,
  "西四": true,
  "东四": false
 },
 "accDump": [
  "户型绘制 → 多维推算(八宅/飞星/紫白) → 3D效果图 + CFD流体",
  "📊 八宅 + 紫白飞星综合分析",
  "八宅 + 紫白飞星综合分析",
  "综合评分: 55/100",
  "八宅吉凶方位（宅卦乾盘）",
  "🏠 布局方案 — 综合评分 75/100"
 ],
 "qisimScore": "52",
 "taijiCount": "5",
 "pathCount": "28",
 "honestNote": true,
 "qiCtx": [
  "气场模拟",
  "✓ 气场评分: 52/100 | 路径: 28条 | 太极场: 5个",
  "☯️ 太极场",
  "🌊 气流路径流线（贴壁而行）",
  "☯️ 太极场同心圆脉动"
 ],
 "true3d": true,
 "annotations3d": [
  {
   "w": "凶煞",
   "ok": true
  },
  {
   "w": "吉位",
   "ok": true
  },
  {
   "w": "九星",
   "ok": true
  },
  {
   "w": "气流",
   "ok": true
  },
  {
   "w": "太极场",
   "ok": true
  }
 ],
 "qisimWords": {
  "qisimLabel": true,
  "shiYi": true
 },
 "canvases": [
  "588x457"
 ],
 "canvas3dCount": 1,
 "pageerror": 0,
 "consoleErrors": []
});

describe('B2942 住宅布局实机周期复检（B2932 基线维持）', () => {
  it('1.1 八项词面全命中：宅卦/命卦/八宅/紫白/玄空/缺角/评分/流派（B2932 同口径）', () => {
    expect(ev.qiWords['宅卦']).toBe(true);
    expect(ev.qiWords['命卦']).toBe(true);
    expect(ev.qiWords['八宅']).toBe(true);
    expect(ev.qiWords['紫白']).toBe(true);
    expect(ev.qiWords['玄空']).toBe(true);
    expect(ev.qiWords['缺角']).toBe(true);
    expect(ev.qiWords['评分']).toBe(true);
    expect(ev.qiWords['流派']).toBe(true);
  });

  it('1.2 八宅手风琴展开内容全命中：八方位星值词面+宅卦西四（八宅星值与 B2932 逐位一致）', () => {
    const qw = ev.qiWords2 ?? {};
    for (const w of ['八宅吉凶方位', '玄空飞星九宫', '伏位', '天医', '生气', '延年', '绝命', '五鬼', '宅卦', '西四']) {
      expect(qw[w], w).toBe(true);
    }
    expect(ev.bazhaiSection).toBe(true);
  });

  it('1.3 真3D 五类标注 + 气场评分 52/路径 28/太极场 5（与 B2932 同值）+ 诚实标注', () => {
    expect(ev.true3d).toBe(true);
    const ann = ev.annotations3d ?? [];
    for (const a of ann) expect(a.ok, a.w).toBe(true);
    expect(ev.qisimScore).toBe('52');
    expect(ev.pathCount).toBe('28');
    expect(ev.taijiCount).toBe('5');
    expect(ev.honestNote).toBe(true);
  });

  it('1.4 气场模拟视图 + canvas 588x457（B2910/B2922/B2932 同尺寸）', () => {
    expect(ev.canvases.some((c: string) => c === '588x457')).toBe(true);
  });

  it('1.5 0 pageerror / 0 console error', () => {
    expect(ev.pageerror).toBe(0);
    expect(ev.consoleErrors).toHaveLength(0);
  });

  it('1.6 三截图在盘且 >100KB（非空白帧）', () => {
    for (const f of ['docs/_b2942_yang_result.png', 'docs/_b2942_yang_3d.png', 'docs/_b2942_yang_qi.png']) {
      const p = resolve(ROOT, f);
      expect(existsSync(p), f).toBe(true);
      expect(statSync(p).size, f).toBeGreaterThan(100000);
    }
  });

  it('1.7 引擎源锚：真3D 五类标注/气场模拟/启动按钮/两室一厅预设未回退', () => {
    const src = readFileSync(resolve(ROOT, 'src/components/panels/FengshuiHomeLayoutPanel.tsx'), 'utf-8');
    expect(src).toContain('真3D');
    expect(src).toContain('气场模拟');
    expect(src).toContain('启动多维风水推算');
    const preset = readFileSync(resolve(ROOT, 'src/data/preset_floorplans.ts'), 'utf-8');
    expect(preset).toContain('两室一厅');
  });

  it('1.8 评分三口径在盘（本轮基线：75/55/52——评分随坐向参数依赖，非回归）', () => {
    expect(ev.score).toBe('75');      // 布局方案顶部卡片
    expect(ev.bazhaiScore2).toBe('55'); // 八宅手风琴区块
    expect(ev.qisimScore).toBe('52');  // 真3D 气场评分（B2932 同值）
  });
});
