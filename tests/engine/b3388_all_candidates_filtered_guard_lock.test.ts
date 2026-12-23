/**
 * B3388：平原兜底脉路径「候选全被邻近过滤杀掉」的守卫锁
 *
 * 实机（开封 + B3385 兜底脉）：POST /api/fengshui/yin → 500
 *   TypeError: Cannot read properties of undefined (reading 'coordinates')
 *   日志：[点穴龙脉邻近] 剔除距龙脉 ≥2 格候选 185 个，保留 0 个
 * 根因：兜底脉很短（3-5 点），邻近硬约束把全部候选剔除 → bestPoints 为空 →
 *   报告组装处 topPoint.score 直接取值崩。
 * 修复：全部被剔除时不清空候选（保留原集合），统计如实记 noVeinProximity；
 *   既避免空穴 500，也不伪装「有合规穴」（统计字段可被面板诚实展示）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const src = readFileSync(join(ROOT, 'src/engine/fengshui/yin/point_selection.ts'), 'utf8');

describe('B3388 候选全灭守卫', () => {
  it('锁1：仅当 kept>0 才清空并替换候选（否则保留原集合）', () => {
    expect(src).toContain('if (kept.length > 0) {');
    expect(src).toContain('放弃硬剔除以免无穴（b3388）');
  });

  it('锁2：全灭分支不 return 跳过后续流程（避免漏掉排除统计与返回契约）', () => {
    const idx = src.indexOf('放弃硬剔除以免无穴（b3388）');
    const tail = src.slice(idx, idx + 200);
    expect(tail).not.toContain('return candidates');
    expect(tail).toContain('不清空');
  });

  it('锁3：统计字段仍如实记录剔除数（不伪装为 0）', () => {
    const idx = src.indexOf('放弃硬剔除以免无穴（b3388）');
    const head = src.slice(Math.max(0, idx - 400), idx);
    expect(head).toContain('noVeinProximity: noVeinProximityCount');
    expect(head).toContain('kept: totalCandidates');
  });
});

describe('B3388 平洋判据契约透传', () => {
  it('锁4：契约主脉/支脉均透出 plainDragon/plainFallback', () => {
    const contract = readFileSync(join(ROOT, 'src/engine/fengshui/yin/vein_contract.ts'), 'utf8');
    expect(contract).toContain('plainDragon?: import');
    expect(contract).toContain('...(main.plainDragon ? { plainDragon: main.plainDragon } : {})');
    expect(contract).toContain('...(vein.plainDragon ? { plainDragon: vein.plainDragon } : {})');
  });

  it('锁5：面板派生映射不丢字段（main + branches 均复制）', () => {
    const derived = readFileSync(join(ROOT, 'src/components/panels/yin/useYinDerived.ts'), 'utf8');
    expect(derived).toContain('plainDragon: veinStandard.mainVein.plainDragon');
    expect(derived).toContain('plainDragon: b.plainDragon');
    expect(derived).toContain('plainFallback: b.plainFallback');
  });
});
