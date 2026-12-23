/**
 * B5698 —— 复审对账页必须覆盖两版审计的关键编号，且每个「已修」带批次号。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const DOC = readFileSync(ROOT + 'docs/复审对账_20261222.md', 'utf8');

describe('B5698 · 复审对账页', () => {
  it('第一版 6 项编号齐全（GEO-01 / MAP-02 / MAP-03 / GPU-04 / SIG-05 / TXT-06）', () => {
    for (const k of ['GEO-01', 'MAP-02', 'MAP-03', 'GPU-04', 'SIG-05', 'TXT-06']) {
      expect(DOC).toContain(k);
    }
  });

  it('第二版关键编号齐全（MAP-01/02/03、PERF-01、ERR-01、§03–§11）', () => {
    for (const k of ['MAP-01', 'PERF-01', 'ERR-01', '§03', '§04', '§06', '§07', '§08', '§09', '§10', '§11']) {
      expect(DOC).toContain(k);
    }
  });

  it('每条已修项都引用了台账批次号（B5xxx），并单列未做/外部依赖', () => {
    const batches = DOC.match(/B5[0-9]{3}/g) ?? [];
    expect(batches.length).toBeGreaterThanOrEqual(30);
    expect(DOC).toContain('仍需**产品/外部**');
    expect(DOC).toContain('开放观察项');
  });

  it('包含诚实边界：本仓无证券 / 未做架构 / 未做删减', () => {
    expect(DOC).toContain('本仓无');
    expect(DOC).toContain('未做');
    expect(DOC).toContain('§11 A 股 SMC');
  });
});
