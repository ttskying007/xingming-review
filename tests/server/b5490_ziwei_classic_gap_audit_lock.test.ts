/** B5490 —— 紫微公版古籍缺口审计：只读、能区分已覆盖/未见 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

describe('B5490 紫微古籍缺口审计', () => {
  it('① 已覆盖句不计入缺失，孤句进入 samples', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zwgap-'));
    try {
      fs.writeFileSync(path.join(dir, 'gusuifu.ts'), [
        'export const x = {',
        "  title: '骨髓赋',",
        '  chapters: [',
        '    {',
        "      title: '测试',",
        '      paragraphs: [',
        "        { text: '紫微天府全依辅弼之功，七杀破军专依羊铃之虐。' },",
        "        { text: '此句为本仓绝对没有的孤句甲乙丙丁戊己庚辛。' },",
        '      ],',
        '    },',
        '  ],',
        '};',
      ].join('\n'));
      const out = execFileSync(process.execPath, ['scripts/audit_ziwei_classic_gap.mjs', '--dir', dir, '--json'], { encoding: 'utf8' });
      const j = JSON.parse(out);
      expect(j.localPassages).toBeGreaterThan(100);
      expect(j.books[0].clauses).toBe(2);
      expect(j.books[0].covered).toBe(1);
      expect(j.books[0].missing).toBe(1);
      expect(j.books[0].samples[0].text).toContain('孤句甲乙丙丁');
      expect(j.licenseNote).toContain('不写库');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
  it('② 缺 --dir 时报用法并退出 2（不静默成功）', () => {
    let code = 0;
    try {
      execFileSync(process.execPath, ['scripts/audit_ziwei_classic_gap.mjs'], { encoding: 'utf8', stdio: 'pipe' });
    } catch (e: any) {
      code = e.status;
    }
    expect(code).toBe(2);
  });
});
