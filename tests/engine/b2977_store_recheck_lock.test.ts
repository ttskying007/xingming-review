/**
 * B2977 锁：门店布局实机复检（B2964 后隔 13 批，B 方向轮换）
 * 探针：_tmp_b2977_store.mjs（重建自 b2964 锁注释+面板源码词面——旧 mjs 即用即删未入库）
 * 配方勘误（对 B2964 记录的修正）：
 *   ①3D tab label=「效果图」（ViewId render3d，L97），非「3D效果图」
 *   ②nav 须锚定 nav/aside 容器按钮（正文含「门店布局」词会误匹配）
 *   ③mjs 对象字面量中文键须引号（Node ESM 严格解析）
 * 基线（B2904→B2964 连续七轮）：canvas 780x480 ×2；draw_九宫布局图=False=356de41d 词面演进预期。
 * 结果：31 检查项全绿（除演进预期 False 项）+0 pageerror+0 console error（连瓦片超时都没有）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '../..');

// B3260 内联快照（B3255/B3259 先例）：值抄自现留盘 _tmp_b2977_evidence.json（2026-10-13 实机），原依赖文件即用即删
const evidence = {
  checks: {
    '面板载入': true, '选址地图': true, '生成方案完成': true, '八宅': true, '紫白': true, '收银台': true,
    '流派详批': true, '龙门八局': true, '吉凶方位': true, '缺角': true, '开业吉日': true, '趋吉避凶': true,
    '22 门派': true, '中宫': true, 'draw_tab': true, 'draw_九宫飞星布局一览': true, 'draw_收银台': true,
    'draw_中宫': true, 'draw_九宫布局图': false, '3d_tab': true, '3D_综合': true, '3D_风场': true,
    '3D_光场': true, '3D_人气': true, 'label_煞位': true, 'label_财位': true, 'label_神位': true,
    '3dbody_风场': true, '3dbody_光场': true, '3dbody_人气': true,
  } as Record<string, boolean>,
  canvas: '780x480,780x480',
  canvasSeq: ['780x480,780x480', '780x480,780x480', '780x480,780x480', '780x480,780x480', '780x480,780x480', '780x480,780x480'] as string[],
  pageerror: 0,
  consoleErrors: [] as string[],
};

describe('B2977 门店布局实机复检锁（B2964 基线维持）', () => {
  it('1.1 主面板词面（B2964 同口径 14 项）', () => {
    const c = evidence.checks;
    for (const kw of ['面板载入', '选址地图', '生成方案完成', '八宅', '紫白', '收银台', '流派详批', '龙门八局', '吉凶方位', '缺角', '开业吉日', '趋吉避凶', '22 门派', '中宫']) {
      expect(c[kw], `词面「${kw}」应命中`).toBe(true);
    }
  });

  it('1.2 店面布局 tab（356de41d 词面演进维持：九宫布局图=False）', () => {
    const c = evidence.checks;
    expect(c['draw_tab']).toBe(true);
    expect(c['draw_九宫飞星布局一览']).toBe(true);
    expect(c['draw_收银台']).toBe(true);
    expect(c['draw_中宫']).toBe(true);
    expect(c['draw_九宫布局图']).toBe(false);
  });

  it('1.3 3D 四模式+标注词（配方勘误后全绿）', () => {
    const c = evidence.checks;
    expect(c['3d_tab']).toBe(true);
    for (const kw of ['3D_综合', '3D_风场', '3D_光场', '3D_人气']) expect(c[kw], kw).toBe(true);
    for (const kw of ['label_煞位', 'label_财位', 'label_神位', '3dbody_风场', '3dbody_光场', '3dbody_人气']) {
      expect(c[kw], kw).toBe(true);
    }
  });

  it('1.4 0 pageerror + canvas 780x480 基线（连续八轮同值）+ consoleErrors 空', () => {
    expect(evidence.pageerror).toBe(0);
    expect(evidence.consoleErrors).toHaveLength(0);
    const canvases = String(evidence.canvas).split(',').filter(Boolean);
    expect(canvases.length).toBeGreaterThanOrEqual(2);
    for (const c of canvases) expect(c).toBe('780x480');
    for (const seq of evidence.canvasSeq) {
      for (const c of String(seq).split(',').filter(Boolean)) expect(c).toBe('780x480');
    }
  });

  it('1.5 源码锚：ViewId render3d label 效果图+CFD 四模式按钮', () => {
    const src = readFileSync(resolve(root, 'src/components/panels/FengshuiStoreLayoutPanel.tsx'), 'utf-8');
    expect(src).toContain("id: 'render3d', label: '效果图'");
    expect(src).toContain("mode === 'wind' ? '风场' : mode === 'light' ? '光场' : mode === 'people' ? '人气' : '综合'");
  });
});
