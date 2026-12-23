import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4992 —— **降级要点名，且必须落在 append-only 的 history 里**
 *
 * 现场（B4984）：同一晚连跑两次，第一次 `8/47 降级`、第二次 `0/47`。
 * 想做"同点位前后对比"时必须知道**是哪 8 座** —— 而逐点数据只在
 * `docs/evidence/_tmp_b4064_tomb_scores.json`，**后一次运行会覆盖它**（B3839b 同族）。
 *
 * `vetoedNames` / `lowNames` 在 B4221 已经做了这件事，**降级漏了** ⇒ 本批补上。
 */

const SRC = 'scripts/audit_famous_tomb_scores.mjs';
const HIST = 'docs/evidence/famous_tomb_baseline_history.jsonl';

describe('B4992 名墓降级点名', () => {
  it('① history 行含 `degradedNames`（与 vetoedNames/lowNames 同族）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toMatch(/degradedNames: degraded\.map/);
    for (const k of ['vetoedNames:', 'lowNames:', 'degradedNames:']) {
      expect(s.includes(k), `history 行缺 ${k}`).toBe(true);
    }
  });

  it('② 名字后面必须带降级类型（合成 DEM / OSM），否则"降级"不可区分', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    const i = s.indexOf('degradedNames: degraded.map');
    const block = s.slice(i, i + 300);
    expect(block).toContain('demSynthetic');
    expect(block).toContain('osmDegraded');
  });

  it('③ 反证：不许用"计数"冒充点名（`degradedCount` 仍在，但不能只有它）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('degradedCount: degraded.length');
    expect(s).toContain('degradedNames:');
  });

  it('④ 已有 history 行（老行无该字段）照常可解析 —— 判据不能要求历史行补齐', () => {
    if (!fs.existsSync(HIST)) return;
    const rows = fs.readFileSync(HIST, 'utf8').split(String.fromCharCode(10)).filter(Boolean).map((l) => JSON.parse(l));
    expect(rows.length).toBeGreaterThan(0);
    // 至少有一行带 vetoedNames（B4221 起），说明该文件确实在按批次演进
    expect(rows.some((r) => Array.isArray(r.vetoedNames))).toBe(true);
    // 老行没有 degradedNames 也不算错：本批之前的运行本来就没记
    for (const r of rows) {
      if ('degradedNames' in r) expect(Array.isArray(r.degradedNames)).toBe(true);
    }
  });
});
