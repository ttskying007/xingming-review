import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

/**
 * B5020 —— **B5019 的配对是内联 `node -e` 算的** ⇒ 做成命令（B4999 的同一条纪律）
 *
 * 判据：工具能消费两份按半径快照（B5018），产出可复算的配对文件；
 * 快照缺失时 **exit 3（不适用）**，而不是 0 或 1（B3687/B4393 的口径）。
 */

const SRC = 'scripts/audit_tomb_radius_pair.mjs';

describe('B5020 名墓半径配对工具', () => {
  it('① 真跑 --json：47 座配对 + 四个统计量', () => {
    const out = execFileSync(process.execPath, [SRC, '--json'], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
    const j = JSON.parse(out);
    expect(j.count).toBeGreaterThan(30);
    expect(typeof j.deltaMedian).toBe('number');
    expect(typeof j.drops20).toBe('number');
    expect(typeof j.ups5).toBe('number');
    expect(typeof j.sandDeltaMedian).toBe('number');
  });

  it('② 产物落盘且含逐座明细（可复算，不靠"我记得"）', () => {
    const p = 'docs/evidence/tomb_radius_pair_2km_vs_10km.json';
    expect(fs.existsSync(p)).toBe(true);
    const j = JSON.parse(fs.readFileSync(p, 'utf8'));
    expect(j.rows.length).toBeGreaterThan(30);
    const r = j.rows[0];
    expect(r).toHaveProperty('delta');
    expect(r).toHaveProperty('scores2km');
    expect(r).toHaveProperty('scores10km');
  });

  it('③ 反证：快照缺失 ⇒ exit 3（不适用），不是 0/1', () => {
    let code = 0;
    try {
      execFileSync(process.execPath, [SRC, '--a', '99', '--b', '98'], { encoding: 'utf8', stdio: 'pipe' });
    } catch (e) { code = (e as { status?: number }).status ?? -1; }
    expect(code).toBe(3);
  });

  it('④ 未知参数 exit 2（不静默吞掉）', () => {
    let code = 0;
    try {
      execFileSync(process.execPath, [SRC, '--bogus'], { encoding: 'utf8', stdio: 'pipe' });
    } catch (e) { code = (e as { status?: number }).status ?? -1; }
    expect(code).toBe(2);
  });

  it('⑤ 已登记为人工档（理由 ≥10 字）', () => {
    const s = fs.readFileSync('scripts/audit_gate_coverage.mjs', 'utf8');
    expect(s).toContain("'audit:tomb-radius-pair':");
    const m = s.match(/'audit:tomb-radius-pair':\s*'([^']+)'/);
    expect((m?.[1] ?? '').length).toBeGreaterThan(10);
  });
});

/**
 * B5021 —— **决策页要有索引**：`docs/待裁定_六项产品决定_20261124.md` 若不进 AGENTS §九，
 * 下一次会话仍会"从台账里翻几十条"（B5001 之前的状态）。
 */
describe('B5021 决策页可发现性', () => {
  it('① AGENTS §九 有该文档的索引行', () => {
    const s = fs.readFileSync('AGENTS.md', 'utf8');
    expect(s).toContain('docs/待裁定_六项产品决定_20261124.md');
    expect(s).toContain('六项待拍板压成一页');
  });

  it('② 索引行必须点明"拍板前先读这一份"（否则等于没写）', () => {
    const s = fs.readFileSync('AGENTS.md', 'utf8');
    const i = s.indexOf('docs/待裁定_六项产品决定_20261124.md');
    const block = s.slice(i, i + 700);
    expect(block).toContain('拍板前先读这一份');
  });

  it('③ 文件真实存在（索引不许指向不存在的路径）', () => {
    expect(fs.existsSync('docs/待裁定_六项产品决定_20261124.md')).toBe(true);
  });
});
