/** B5515 —— 显示层 NaN 风险清单：能分类、跳过已判有限；本批修过的字面量不再回潮 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

describe('B5515 显示层 NaN 风险扫描', () => {
  it('① 合成文件：三类命中 + isFinite 行跳过', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nanrisk-'));
    try {
      fs.mkdirSync(path.join(dir, 'src/components/visualizations'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src/components/visualizations/x.tsx'), [
        "const a = `${(v ?? 0) * 100}%`;",
        "if (x != null) label = `${Math.round(x)}m`;",
        "if (typeof n === 'number') label2 = `${Math.round(n)}`;",
        "if (Number.isFinite(Number(y))) label3 = `${Math.round(Number(y))}m`;",
      ].join('\n'));
      const out = execFileSync(process.execPath, ['scripts/audit_display_nan_risks.mjs', '--dir', dir, '--json'], { encoding: 'utf8' });
      const j = JSON.parse(out);
      expect(j.hits).toBe(3);
      expect(j.byPattern.nullish_zero_pct).toBe(1);
      expect(j.byPattern.notnull_round_unit).toBe(1);
      expect(j.byPattern.typeof_round).toBe(1);
      expect(j.items.some((x: any) => x.code.includes('label3'))).toBe(false);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
  it('② 本批修过的旧字面量不存在', () => {
    const panel = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(panel).not.toContain('{h.distanceKm.toFixed(1)}km');
    const lines = panel.split('\n');
    for (const line of lines) {
      if (line.includes('${x.distance}m')) expect(line).toContain('Number.isFinite(Number(x.distance))');
    }
    expect(panel).not.toContain('Math.round(x.height)');
    const map = fs.readFileSync('src/components/visualizations/TerrainMap.tsx', 'utf8');
    expect(map).not.toContain('Math.round(Number(r.lengthM ?? 0))');
    expect(map).not.toContain('Math.round(Number(b.spillElev ?? 0))');
  });
});
