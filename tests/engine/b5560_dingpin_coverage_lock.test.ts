/** B5560 —— 外部〈定贫贱局〉8 格：本仓 8/8 同名、来源均为定贫贱局 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { ZIWEI_PATTERNS } from '../../src/engine/ziwei/ziwei_patterns';

const ext = JSON.parse(fs.readFileSync('tests/fixtures/oracle_ziwei/dingpin_names.json', 'utf8')) as { names: string[]; total: number };
const byName = new Map(ZIWEI_PATTERNS.map((p) => [p.name, p]));

describe('B5560 定贫贱局覆盖', () => {
  it('① 外部 8 格全部有同名规则', () => {
    expect(ext.names.length).toBe(8);
    expect(ext.names.filter((n) => byName.has(n)).length).toBe(8);
  });
  it('② 八格来源均为「定贫贱局」，无遗漏/串篇', () => {
    for (const n of ext.names) {
      expect(String(byName.get(n)?.source ?? ''), `${n} 来源不对`).toContain('定贫贱局');
    }
  });
});
