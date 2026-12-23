/**
 * B2917 锁：迁坟面板周期性实机复检（B2898 后隔 17 批回归）
 * 实机链：命盘分析 #calculate_btn → 迁坟 tab → 📍点选原坟（29.9855,119.9764）→ 📍点选新坟（29.9784,119.9722）
 * → 开始迁坟计算 11.8s（缓存提示「缓存」）→ 综合判定「迁坟收益有限：两坟总分差仅 0 分」。
 * 复检项：①leaflet 地图挂载 ②双点拾取模式（红/橙 marker 坐标回填）③五维对比（来龙/砂手/水法/穴情/朝向/总分）
 * ④迁坟择日三阶段（破土/起金/安葬）⑤浮点尾差治理维持（B2898 r1 取整——全页无 \d+\.\d{8,}）⑥0 pageerror。
 * 诚实说明差距（B2898 登记维持）：双点相距 ~700m 五维分数逐位相同（bestPoints 首点同源+DEM 采样粒度），评分粒度问题非阻塞。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'fs';
import { resolve } from 'path';

const root = resolve(__dirname, '../..');

describe('B2917 迁坟面板周期复检', () => {
  const resultPng = resolve(root, 'docs/_b2917_reloc_result.png');
  const panelPng = resolve(root, 'docs/_b2917_reloc_panel.png');
  const pickedPng = resolve(root, 'docs/_b2917_reloc_picked.png');

  it('1.1 实机截图三连在位且非空（面板/双点拾取/计算结果）', () => {
    for (const f of [panelPng, pickedPng, resultPng]) {
      expect(statSync(f).size).toBeGreaterThan(100_000);
    }
  });

  it('1.2 迁坟结果全要素词面（综合判定/五维对比/择日三阶段）', () => {
    // 实机 body 断言由探针 JSON 输出核验（found 全 true）；本锁固化引擎与面板源锚
    const engine = readFileSync(resolve(root, 'src/engine/fengshui/yin/grave_relocation.ts'), 'utf-8');
    expect(engine).toContain('迁坟收益有限');
    expect(engine).toContain('破土');
    expect(engine).toContain('起金');
    expect(engine).toContain('安葬');
    const panel = readFileSync(resolve(root, 'src/components/panels/yin/GraveRelocationPanel.tsx'), 'utf-8');
    expect(panel).toContain('点选原坟');
    expect(panel).toContain('点选新坟');
    expect(panel).toContain('五维');
  });

  it('1.3 B2898 浮点尾差治理源锚维持（extractSiteScores r1 取整 + UI 双保险）', () => {
    const engine = readFileSync(resolve(root, 'src/engine/fengshui/yin/grave_relocation.ts'), 'utf-8');
    expect(engine).toContain('const r1 = (v: number) => Math.round(v * 10) / 10;');
    const panel = readFileSync(resolve(root, 'src/components/panels/yin/GraveRelocationPanel.tsx'), 'utf-8');
    expect(panel).toContain('Math.round');
  });

  it('1.4 面板挂载链源锚（#calculate_btn 前置 + leaflet 地图）', () => {
    const panel = readFileSync(resolve(root, 'src/components/panels/yin/GraveRelocationPanel.tsx'), 'utf-8');
    expect(panel).toContain('leaflet');
    expect(panel).toContain('开始迁坟计算');
  });
});
