/** B5569 —— 对拍对象比较必须与键顺序无关（八宅 stars 键序会变） */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const run = (dir: string) => execFileSync(process.execPath, ['scripts/oracle/compare_yang.mjs', '--dir', dir, '--json'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });

describe('B5569 对象键序无关', () => {
  it('① 真实 5 例（含乾宅）全部 match', () => {
    const j = JSON.parse(run('tests/fixtures/oracle_yang'));
    expect(j.cases).toBe(8);
    expect(j.summary.match).toBe(8);
  });
  it('② 同一对象换键序仍判 match', () => {
    const src = JSON.parse(fs.readFileSync('tests/fixtures/oracle_yang/cases.json', 'utf8'));
    const stars = src[0].expect.schools.bazhai['chart.stars'];
    // 逆序重建对象（值不变）
    const reversed = Object.fromEntries(Object.entries(stars).reverse());
    src[0].expect.schools.bazhai['chart.stars'] = reversed;
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'yangorder-'));
    try {
      fs.writeFileSync(path.join(tmp, 'cases.json'), JSON.stringify(src));
      const j = JSON.parse(run(tmp));
      expect(j.results[0].verdict).toBe('match');
      expect(j.results[0].diffs).toEqual([]);
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  });
});
