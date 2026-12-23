/** B5553 —— B5533–B5552 交接页：关键结论与索引必须可查 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const P = 'docs/交接_20261205_B5533-B5552.md';
const doc = fs.readFileSync(P, 'utf8');
const agents = fs.readFileSync('AGENTS.md', 'utf8');

describe('B5553 交接页', () => {
  it('① 外部对拍结果与已知差异在', () => {
    expect(doc).toContain('首个真实外部金标准 match');
    expect(doc).toContain('岁破');
    expect(doc).toContain('大耗');
    expect(doc).toContain('knownDifference');
  });
  it('② 基线与未完成项在', () => {
    expect(doc).toContain('4,196');
    expect(doc).toContain('43/43');
    expect(doc).toContain('未完成');
    expect(doc).toContain('阳宅 `compare_yang` 无真实外部 cases');
    // B5562：后续批次必须能在本页找回
    for (const b of ['B5554', 'B5555', 'B5556', 'B5557', 'B5558', 'B5560', 'B5561', 'B5563', 'B5564', 'B5565', 'B5566', 'B5567', 'B5568', 'B5569', 'B5570', 'B5571']) {
      expect(doc).toContain(b);
    }
    expect(doc).toContain('定贵局两格裁定_20261205.md');
    expect(doc).toContain('定贵局来源分布_20261205.md');
    expect(doc).toContain('4,205');
    expect(doc).toContain('moveInDate');
    expect(doc).toContain('stableEqual');
  });
  it('③ AGENTS 交接索引包含本页', () => {
    expect(agents).toContain('docs/交接_20261205_B5533-B5552.md');
  });
});
