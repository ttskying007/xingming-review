import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B3347 — 迁坟面板实机复检（B3187 后周期回归）证据锁
 *
 * 证据：docs/_b3347_evidence.json（由 _b3347_text.txt 解析）+ _b3347_grave.png
 * 探针：scripts/probe_grave_relocation_recheck.mjs
 *
 * 配方（B2898/B3064/B3099 沉淀）：
 *  - 迁坟面板**非 standalone**：先到「八字」面板点 `#calculate_btn` 命盘分析
 *  - 面板内「📍 点选原坟」「📍 点选新坟」→ 点 `.leaflet-container` 内偏移坐标
 *  - 点完两点后**必须再点「开始迁坟计算」**（B3347 新发现：旧配方漏此步 → 无结果）
 *
 * 基线（B2898/B3099/B3136 逐字一致）：来龙 100/砂手 24/水法 60/穴情 75/朝向 53.5，
 * 总分 65 vs 65 差 0；择日三阶段×3 日=9 日（70–74 分）；流程 7 步；禁忌卡在位。
 */

const EV = JSON.parse(readFileSync(join(__dirname, '../../docs/_b3347_evidence.json'), 'utf8'));
const PROBE = readFileSync(join(__dirname, '../../scripts/probe_grave_relocation_recheck.mjs'), 'utf8');

describe('B3347 迁坟面板实机复检', () => {
  it('锁1：五维逐项与基线一致且新原差为 0', () => {
    expect(EV.dims['来龙']).toEqual({ old: 100, neu: 100, diff: 0 });
    expect(EV.dims['砂手']).toEqual({ old: 24, neu: 24, diff: 0 });
    expect(EV.dims['水法']).toEqual({ old: 60, neu: 60, diff: 0 });
    expect(EV.dims['穴情']).toEqual({ old: 75, neu: 75, diff: 0 });
    expect(EV.dims['朝向']).toEqual({ old: 53.5, neu: 53.5, diff: 0 });
    expect(EV.total).toEqual({ old: 65, neu: 65, diff: 0 });
  });

  it('锁2：择日三阶段共 9 日且分值在 70–74 区间', () => {
    expect(EV.phaseCount).toBe(3);
    expect(EV.dateCount).toBe(9);
    for (const [, score] of EV.dates) {
      expect(score).toBeGreaterThanOrEqual(70);
      expect(score).toBeLessThanOrEqual(74);
    }
  });

  it('锁3：流程 7 步、禁忌卡、地形与推荐向在位', () => {
    expect(EV.stepCount).toBe(7);
    expect(EV.tabooCount).toBeGreaterThanOrEqual(5);
    expect(EV.terrain).toContain('山地');
    expect(EV.recommend).toContain('未定');
    expect(EV.verdict).toContain('未必优于原坟');
  });

  it('锁4：探针记录必点「开始迁坟计算」（防回退到漏步配方）', () => {
    expect(PROBE).toContain('开始迁坟计算');
    expect(PROBE).toContain('点选原坟');
    expect(PROBE).toContain('点选新坟');
    expect(PROBE).toContain('#calculate_btn');
  });

  it('锁5：证据截图非空白', () => {
    expect(statSync(join(__dirname, '../../docs/_b3347_grave.png')).size).toBeGreaterThan(100 * 1024);
  });
});
