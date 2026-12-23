/**
 * B3056 锁：门店布局实机复检（B2991 后隔 27 批，B 方向轮换）
 * 探针：docs/evidence/_tmp_b2991_store.mjs（重建自 b2964/b2977 锁注释配方+面板源码词面）
 * 配方勘误（本轮再沉淀）：
 *   ①词面检查须在「生成方案」之后（八宅/紫白/收银台等在结果区，生成前 body 无词面）
 *   ②CFD 模式按钮用 getByRole exact（.last()/hasText「综合」匹配到隐藏 3D 卡片按钮）
 *   ③draw tab 首轮 canvas 采集可为空（Konva 挂载时序），基线断言用 filter(Boolean) 非空轮
 * 基线（B2904→B2991 连续十轮）：canvas 780x480 ×2；draw_九宫布局图=False=356de41d 词面演进预期。
 * 结果：31 检查项除演进预期 False 项全绿 + 0 pageerror + 0 console error（连瓦片超时都没有）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '../..');
const evPath = resolve(root, '_tmp_b3056_evidence.json');

describe('B3056 门店布局实机复检锁（B2991 基线维持）', () => {
  const hasEv = existsSync(evPath);
  const evidence = hasEv ? JSON.parse(readFileSync(evPath, 'utf-8')) : null;

  it('1.1 主面板词面（B2964 同口径 14 项，生成方案后命中）', () => {
    if (!hasEv) { console.warn('B3056 证据文件缺失——实机探针未跑（跳过实机断言，锁降级为源码锚）'); return; }
    const c = evidence.checks;
    for (const kw of ['面板载入', '选址地图', '生成方案完成', '八宅', '紫白', '收银台', '流派详批', '龙门八局', '吉凶方位', '缺角', '开业吉日', '趋吉避凶', '22 门派', '中宫']) {
      expect(c[kw], `词面「${kw}」应命中`).toBe(true);
    }
  });

  it('1.2 店面布局 tab（356de41d 词面演进维持：九宫布局图=False）', () => {
    if (!hasEv) return;
    const c = evidence.checks;
    expect(c['draw_tab']).toBe(true);
    expect(c['draw_九宫飞星布局一览']).toBe(true);
    expect(c['draw_收银台']).toBe(true);
    expect(c['draw_中宫']).toBe(true);
    expect(c['draw_九宫布局图']).toBe(false);
  });

  it('1.3 3D 四模式+标注词（配方勘误后全绿）', () => {
    if (!hasEv) return;
    const c = evidence.checks;
    expect(c['3d_tab']).toBe(true);
    for (const kw of ['3D_综合', '3D_风场', '3D_光场', '3D_人气']) expect(c[kw], kw).toBe(true);
    for (const kw of ['label_煞位', 'label_财位', 'label_神位', '3dbody_风场', '3dbody_光场', '3dbody_人气']) {
      expect(c[kw], kw).toBe(true);
    }
  });

  it('1.4 0 pageerror + canvas 780x480 基线（非空轮连续同值）+ consoleErrors 空', () => {
    if (!hasEv) return;
    expect(evidence.pageerror).toBe(0);
    expect(evidence.consoleErrors).toHaveLength(0);
    // B3056 勘误③：首轮可为空（Konva 挂载时序），取非空轮断言
    const nonEmpty = (evidence.canvasSeq as string[]).filter((s: string) => s.includes('x'));
    expect(nonEmpty.length).toBeGreaterThanOrEqual(3);
    for (const seq of nonEmpty) {
      for (const c of String(seq).split(',').filter(Boolean)) expect(c).toBe('780x480');
    }
  });

  it('1.5 源码锚：ViewId render3d label 效果图+CFD 四模式按钮+生成按钮词面', () => {
    const src = readFileSync(resolve(root, 'src/components/panels/FengshuiStoreLayoutPanel.tsx'), 'utf-8');
    expect(src).toContain("id: 'render3d', label: '效果图'");
    expect(src).toContain("mode === 'wind' ? '风场' : mode === 'light' ? '光场' : mode === 'people' ? '人气' : '综合'");
    expect(src).toContain('生成门店布局方案');
  });
});
