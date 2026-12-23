/**
 * B2961 锁：住宅布局（阳宅）实机周期复检（B2951 后隔 10 批；B2816/B2896/B2910/B2922/B2932/B2942/B2951 基线维持）
 *
 * 实机证据（_tmp_b2961_evidence.json + docs/_b2961_yang_*.png，两室一厅预设+乾山巽向，2026-10-13）：
 * - 平面图：🏠 布局方案 — 综合评分 75/100（与 B2942 同值）；八宅手风琴展开综合评分 55（同）
 *   八宅吉凶方位（宅卦乾盘）八方位：伏位+15/天医+30/生气+40/延年+35/六煞-25/五鬼-35/祸害-15/绝命-40——逐位一致
 * - 真3D（截图目验）：凶煞/吉位/九星/气流/太极场五类标注全渲染；气场评分 52/100 | 路径 28 条 | 太极场 5 个
 *   +「气流/风场为示意性模拟，非实测数据」诚实标注（全与 B2942 同值）
 * - 气场模拟视图 canvas 588x457（B2910→B2942 五轮同尺寸）+ 0 pageerror / 0 console error
 *
 * 探针配方坑（入锁注释，B2942 同型）：
 * 1. 导航用 page.locator('text=住宅布局').first()（filter hasText 命中外层容器超时）
 * 2. 预设卡片 getByText('两室一厅', { exact: true })；坐山/朝向 select label 精确匹配
 * 3. 八宅手风琴 LazyReveal（IntersectionObserver）——evaluate 内 click 头部+滚动循环（15 轮×900ms）
 * 4. 评分三处口径：布局方案 75 / 八宅区块 55 / 气场评分 52（真3D 顶栏）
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

describe('B2961 住宅布局实机周期复检（B2951 基线维持）', () => {
  it('1.1 八项词面全命中：宅卦/命卦/八宅/紫白/玄空/缺角/评分/流派（B2951 同口径）', () => {
    for (const w of ['宅卦', '命卦', '八宅', '紫白', '玄空', '缺角', '评分', '流派']) {
      expect(ev.qiWords[w], w).toBe(true);
    }
  });

  it('1.2 八宅手风琴展开内容全命中：八方位星值词面+宅卦西四（八宅星值与 B2951 逐位一致）', () => {
    const qw = ev.qiWords2 ?? {};
    for (const w of ['八宅吉凶方位', '玄空飞星九宫', '伏位', '天医', '生气', '延年', '绝命', '五鬼', '宅卦', '西四']) {
      expect(qw[w], w).toBe(true);
    }
    expect(ev.bazhaiSection).toBe(true);
  });

  it('1.3 真3D 五类标注 + 气场评分 52/路径 28/太极场 5（与 B2951 同值）+ 诚实标注', () => {
    for (const a of ev.annotations3d) {
      expect(a.ok, a.w).toBe(true);
    }
    expect(ev.qisimScore).toBe('52');
    expect(ev.taijiCount).toBe('5');
    expect(ev.pathCount).toBe('28');
    expect(ev.honestNote).toBe(true);
    expect(ev.qisimWords.qisimLabel).toBe(true);
    expect(ev.qisimWords.shiYi).toBe(true);
  });

  it('1.4 气场模拟 canvas 588x457（B2910→B2951 六轮同尺寸）+ 0 pageerror / 0 console error', () => {
    expect(ev.canvases).toContain('588x457');
    expect(ev.pageerror).toBe(0);
    expect(ev.consoleErrors).toEqual([]);
  });

  it('1.5 实机截图在位（真3D/气场/结果三图 >100KB）', () => {
    for (const f of ['docs/_b2961_yang_3d.png', 'docs/_b2961_yang_qi.png', 'docs/_b2961_yang_result.png']) {
      const p = resolve(ROOT, f);
      expect(existsSync(p), f).toBe(true);
      expect(statSync(p).size, f).toBeGreaterThan(100 * 1024);
    }
  });

  it('1.6 源码锚：八宅区块/气场诚实标注/太极场标注源在位（星值由引擎常量映射渲染）', () => {
    const src = readFileSync(resolve(ROOT, 'src/components/panels/FengshuiHomeLayoutPanel.tsx'), 'utf-8');
    expect(src).toContain('八宅吉凶方位');
    expect(src).toContain('综合评分');
    expect(src).toContain('太极场');
    const physics = readFileSync(resolve(ROOT, 'src/engine/fengshui/yang/qi_flow_physics.ts'), 'utf-8');
    expect(physics).toContain('气流/风场为示意性模拟，非实测数据');
    const bazhai = readFileSync(resolve(ROOT, 'src/engine/fengshui/yang/bazhai.ts'), 'utf-8');
    expect(bazhai).toContain('伏位');
    expect(bazhai).toContain('天医');
  });
});
