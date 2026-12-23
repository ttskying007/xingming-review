/**
 * B5136 —— **分片跑法漏了批命子项目**（`tests/batch_ming`）
 *
 * 由来：B4883 已经为「四片口径少算 batch_ming」修过一次（`vitest.config.ts` 的 `include` 是 `tests/**`），
 * 但 `scripts/test_segmented.mjs` 的 SEGMENTS **一直没有 `batch_ming`** ⇒
 * 「分片跑法全绿」这句话，实际上**从来没覆盖过批命那 51 文件 / 262 用例**。
 * B5134 建的体检（`audit:test-freshness`）只管"已登记的片"，所以它一开始也看不见这个缺口 ——
 * 直到这次对着 `vitest.config.ts` 的 include 反查。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { TEST_SEGMENT_KEYS, inspectSegmentFreshness } from '../../scripts/lib/test_segments.mjs';

const read = (p: string) => fs.readFileSync(p, 'utf8');
const PKG = JSON.parse(read('package.json')) as { scripts: Record<string, string> };

describe('B5136 分片必须覆盖批命子项目', () => {
  it('① `batch_ming` 在 key 真源与 `test_segmented` 的 SEGMENTS 里', () => {
    expect(TEST_SEGMENT_KEYS).toContain('batch_ming');
    const seg = read('scripts/test_segmented.mjs');
    expect(seg).toContain("key: 'batch_ming'");
    expect(seg).toContain("'tests/batch_ming'");
  });

  it('② 前提钉住：`vitest.config.ts` 的 include 确实覆盖 tests/batch_ming（所以它属于"全量"）', () => {
    const cfg = read('vitest.config.ts');
    // include 覆盖 tests/**；batch_ming 在 tests/ 下 ⇒ 全量跑法必须含它
    expect(cfg).toMatch(/tests\/\*\*/);
    expect(fs.existsSync('tests/batch_ming')).toBe(true);
    const files = fs.readdirSync('tests/batch_ming').filter((f) => f.endsWith('.test.ts') || f.endsWith('.test.tsx'));
    expect(files.length).toBeGreaterThan(0); // 不是空目录，漏了就是真漏
  });

  it('③ 反证：把 batch_ming 从 key 清单里去掉，体检必须把它报成「从未跑过」', () => {
    const segs = TEST_SEGMENT_KEYS.filter((k) => k !== 'batch_ming')
      .map((k) => ({ key: k, at: '2026-11-27T00:00:00Z', total: 1 }));
    // 以"包含 batch_ming 的完整清单"为准去体检 ⇒ 必须报缺失（证明这条判据不是恒真）
    const r = inspectSegmentFreshness(segs, TEST_SEGMENT_KEYS);
    expect(r.missing).toContain('batch_ming');
  });

  it('④ 接线：`npm run test:seg:batch_ming` 在位（否则只能靠 `test:seg -- batch_ming` 手输）', () => {
    expect(PKG.scripts['test:seg:batch_ming']).toContain('test_segmented.mjs');
    expect(PKG.scripts['test:seg:batch_ming']).toContain('batch_ming');
  });

  it('⑤ 体检文案不写死片数（加片后不能变成谎话）', () => {
    const rep = read('scripts/report_test_freshness.mjs');
    expect(rep).not.toContain("'六片都有实跑记录'");
    expect(rep).toContain('TEST_SEGMENT_KEYS.length');
  });
});
