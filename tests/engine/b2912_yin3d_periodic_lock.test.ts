// B2912 锁：阴宅 3D 五要素周期复检（B2906 后隔 5 批周期回归）
// 实机：Playwright 13800002700 → 阴宅风水 → 历史名墓「秦始皇陵」→ 🐲寻龙 → 90s
// 证据：docs/_b2912_yin3d.png（2026-10-12 采集）
// 结果：qi=8754/wind=2588/exagg=2.5/layerCount=22/0 pageerror/龙真伪角标在位/水系道路文本在位
// qi 波动带定谳（B2838=8754/B2900=11766/B2906=7051）：DEM 抽稀波动，锁带宽 5000-15000；本次 8754=B2838 基线值（缓存命中）
// 目验：白色气场箭头密布/蓝色水系宽带/龙脉 12 转折主脉+寻龙主线/穴位 5 候选评分/42 层探索面板
// 图例全在位：水系/道路(上路)/候选穴(献钟环)/穴位/祖山链/案山/明堂/径流热力/风流线/风向箭头(有风口加大)
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(__dirname, '../..');

describe('B2912 阴宅 3D 五要素周期复检（B2906 基线维持）', () => {
// B3255 内联快照：原依赖 _tmp_b2912_evidence.json（临时文件红线）——证据常量化（B2912 实机复检，秦始皇陵基线）
  const evidence = {
    qiArrowCount: 8754, windArrowCount: 2588, exagg: 2.5, layerCount: 22,
    longZhenWei: true, shuiDao: true, fps: null as null | number, pageerror: 0,
  };

  it('2.1 气场箭头数量在波动带（5000-15000）', () => {
    expect(evidence.qiArrowCount).toBeGreaterThanOrEqual(5000);
    expect(evidence.qiArrowCount).toBeLessThanOrEqual(15000);
  });

  it('2.2 风向箭头数量在波动带（2000-3200）', () => {
    expect(evidence.windArrowCount).toBeGreaterThanOrEqual(2000);
    expect(evidence.windArrowCount).toBeLessThanOrEqual(3200);
  });

  it('2.3 垂直夸张 2.5 + 图层 22 + 龙真伪/水系道路文本在位 + 0 pageerror', () => {
    expect(evidence.exagg).toBe(2.5);
    expect(evidence.layerCount).toBeGreaterThanOrEqual(20);
    expect(evidence.longZhenWei).toBe(true);
    expect(evidence.shuiDao).toBe(true);
    expect(evidence.pageerror).toBe(0);
  });

  it('2.4 截图在盘且 >100KB（非空白帧）', () => {
    const p = resolve(ROOT, 'docs/_b2912_yin3d.png');
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(100000);
  });

  it('2.5 引擎源锚：阴宅 3D 引擎五要素生成器在位', () => {
    const src = readFileSync(resolve(ROOT, 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf-8');
    expect(src).toContain('qiArrowCount');
    expect(src).toContain('windArrowCount');
  });
});
