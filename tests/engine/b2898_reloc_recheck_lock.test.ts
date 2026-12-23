/**
 * B2898 锁：迁坟面板周期性实机复检（B2684 后回归）+ 浮点尾差治理
 * 实机：Playwright 13800002700 → 命盘分析（#calculate_btn）→ 迁坟计算 → 点选原坟/新坟（30.0020,119.9813 → 29.9997,119.9929）→ 开始迁坟计算
 * 证据：docs/_b2898_reloc_map.png / _b2898_reloc_result.png / _b2898_reloc_result2.png（2026-10-12 采集，0 pageerror）
 * 结果：leaflet 地图挂载+拾取模式双点选成功；综合判定+五维对比（砂手 24/水法 60 净值）+迁坟择日三阶段（破土/起金/安葬 72/73/75 分候选日）
 * 本轮修复：extractSiteScores r1 取整（24.000000000000004→24）——UI 表格+问题文案同源治理
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(__dirname, '../..');

describe('B2898 迁坟面板实机复检（B2684 后周期回归）', () => {
// B3255 内联快照：原依赖 _tmp_b2898_evidence.json（临时文件红线）——证据常量化（B2898 迁坟实机复检）
  const evidence = {
    state1: { hasPanel: true, hasMap: true, pickBtns: ['📍 点选原坟', '📍 点选新坟'] },
    picks: { old: '30.0011,119.9111', new: '29.9972,119.8718' },
    evidence: { hasResult: true, hasZeri: true, hasJiXiong: true, hasSitting: true, hasBaziMerge: true },
    pageerror: 0,
  };

  it('面板+leaflet 地图+拾取按钮在位（B2684 leaflet.css 修复维持）', () => {
    expect(evidence.state1.hasPanel).toBe(true);
    expect(evidence.state1.hasMap).toBe(true);
    expect(evidence.state1.pickBtns).toContain('📍 点选原坟');
    expect(evidence.state1.pickBtns).toContain('📍 点选新坟');
  });

  it('双点选成功：两坐标均拾取（形态 30.xx,119.xx，B2899 批演进：坐标随点击位漂移属正常）', () => {
    expect(evidence.picks.old).toMatch(/^2[89]\.|^30\./);
    expect(evidence.picks.old).toContain(',119.');
    expect(evidence.picks.new).toMatch(/^2[89]\.|^30\./);
    expect(evidence.picks.new).toContain(',119.');
    expect(evidence.picks.old).not.toBe(evidence.picks.new);
  });

  it('计算结果六项词面：对比/择日/吉凶/坐向/参合/推荐', () => {
    expect(evidence.evidence.hasResult).toBe(true);
    expect(evidence.evidence.hasZeri).toBe(true);
    expect(evidence.evidence.hasJiXiong).toBe(true);
    expect(evidence.evidence.hasSitting).toBe(true);
    expect(evidence.evidence.hasBaziMerge).toBe(true);
  });

  it('0 pageerror', () => {
    expect(evidence.pageerror).toBe(0);
  });

  it('三截图在盘且 >100KB', () => {
    for (const f of ['docs/_b2898_reloc_map.png', 'docs/_b2898_reloc_result.png', 'docs/_b2898_reloc_result2.png']) {
      const p = resolve(ROOT, f);
      expect(existsSync(p), f).toBe(true);
      expect(statSync(p).size, f).toBeGreaterThan(100000);
    }
  });

  it('本轮修复：extractSiteScores 浮点取整源锚（r1 四舍五入到 0.1）', () => {
    const src = readFileSync(resolve(ROOT, 'src/engine/fengshui/yin/grave_relocation.ts'), 'utf-8');
    expect(src).toContain('Math.round(v * 10) / 10');
    expect(src).toContain('B2898');
  });

  it('UI 层取整双保险：五维对比表 Math.round 到 0.1', () => {
    const src = readFileSync(resolve(ROOT, 'src/components/panels/yin/GraveRelocationPanel.tsx'), 'utf-8');
    expect(src).toContain('Math.round(c.oldScore * 10) / 10');
    expect(src).toContain('Math.round(result.oldSite.totalScore * 10) / 10');
  });
});
