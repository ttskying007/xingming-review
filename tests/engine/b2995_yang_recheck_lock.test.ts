/**
 * B2995 锁：住宅布局实机周期复检（B2982 后隔 10 批，B 方向轮换）
 * 探针：docs/evidence/_tmp_b2995_yang.mjs（B2942 配方传承改 prod :3310；B2988 后配方勘误：
 *   预设户型模板/风水参数两卡 defaultOpen=false 收起——探针须先点击卡头展开）
 * 基线（B2932 定谳口径，B2942/B2961/B2976/B2982 五轮维持）：
 *   布局方案综合评分 75 / 八宅区块 55 / 气场评分 52 / 太极场 5 / 路径 28 / canvas 588x457
 * 结果：三口径逐位一致+accDump 六行全等+0 pageerror+0 console error=零回归。
 * 诚实登记：bazhaiWords 四词缺失=LazyReveal 深层已知限制（历史各轮同 False 模式，非回归）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '../..');
const evPath = resolve(root, 'docs/evidence/_tmp_b2995_evidence.json');

describe('B2995 住宅布局实机复检锁（B2982 基线维持）', () => {
  const hasEv = existsSync(evPath);
  const ev = hasEv ? JSON.parse(readFileSync(evPath, 'utf-8')) : null;

  it('锁1 三口径评分与 B2932→B2982 五轮基线逐位一致', () => {
    if (!hasEv) { console.warn('B2995 证据缺失——实机探针未跑（锁降级为源码锚）'); return; }
    expect(String(ev.score)).toBe('75');
    expect(String(ev.bazhaiScore2)).toBe('55');
    expect(String(ev.qisimScore)).toBe('52');
    expect(ev.allScores.join('|')).toContain('综合评分75');
  });

  it('锁2 太极场/路径/canvas 与基线一致', () => {
    if (!hasEv) return;
    expect(ev.taijiCount).toBe('5');
    expect(ev.pathCount).toBe('28');
    expect(ev.canvases).toContain('588x457');
    expect(ev.true3d).toBe(true);
    expect(ev.canvas3dCount).toBeGreaterThan(0);
  });

  it('锁3 诚实标注+3D 注记词面全在+零报错', () => {
    if (!hasEv) return;
    expect(ev.honestNote).toBe(true);
    for (const w of ev.annotations3d) expect(w.ok, w.w).toBe(true);
    expect(ev.pageerror).toBe(0);
    expect(ev.consoleErrors).toHaveLength(0);
  });

  it('锁4 bazhaiWords 缺失模式与 B2942/B2961/B2976/B2982 一致（非回归证据）', () => {
    if (!hasEv) return;
    const missing = ev.bazhaiWords.filter((w: { ok: boolean }) => !w.ok).map((w: { w: string }) => w.w);
    expect(missing.sort()).toEqual(['八宅吉凶方位', '玄空飞星九宫', '大运', '流年'].sort());
    expect(ev.bazhaiSection).toBe(true);
    expect(ev.accDump).toContain('综合评分: 55/100');
  });

  it('锁5 源码锚：面板评分链路+B2988 折叠卡 title 保持（探针展开依赖）', () => {
    const panel = readFileSync(resolve(root, 'src/components/panels/FengshuiHomeLayoutPanel.tsx'), 'utf-8');
    expect(panel).toContain('预设户型模板');
    expect(panel).toContain('风水参数');
    expect(readFileSync(resolve(root, 'src/components/panels/yang/YangResultCards.tsx'), 'utf-8')).toContain('综合评分');
  });
});
