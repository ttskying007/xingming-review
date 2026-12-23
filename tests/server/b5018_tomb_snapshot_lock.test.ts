import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B5018 —— **逐点明细要按半径留档**（`_tmp_` 文件每次运行都覆盖 ⇒ 跨半径对照无法复现）
 *
 * 现场（B5015）：清昭陵 10km 49 分 / 2km 83 分，我能指出"sand 81→36 是最大降幅"，
 * 全靠**临时写探针单独打那两次**；而逐点明细只存在 `_tmp_b4064_tomb_scores.json`（下次运行即覆盖）。
 * ⇒ 新增旁路快照 `docs/evidence/tomb_scores_r<radius>km_latest.json`（不带 `_tmp_`，两个口径可并存）。
 */

const SRC = 'scripts/audit_famous_tomb_scores.mjs';

describe('B5018 名墓逐点快照', () => {
  const s = fs.readFileSync(SRC, 'utf8');

  it('① 文件名带半径（两个口径可并存，不互相覆盖）', () => {
    expect(s).toContain('tomb_scores_r${RADIUS_KM}km_latest.json');
    expect(s).toContain('TOMB_SNAPSHOT_OUT');
  });

  it('② 快照必须含"能回答为什么掉分"的字段（五维 + 网格）', () => {
    const i = s.indexOf('tomb_scores_r${RADIUS_KM}km_latest.json');
    const block = s.slice(Math.max(0, i - 900), i + 900);
    for (const k of ['topScores', 'demResolutionM', 'demSynthetic', 'osmDegraded', 'vetoReasons']) {
      expect(block.includes(k), `快照缺 ${k}`).toBe(true);
    }
  });

  it('③ 写失败不许影响基线（try/catch + warn）', () => {
    expect(s).toContain('[tomb] 逐点快照写入失败（不影响基线）');
  });

  it('④ 真跑产生的快照（若存在）字段齐全 —— 缺失则 skip', () => {
    const p = 'docs/evidence/tomb_scores_r10km_latest.json';
    if (!fs.existsSync(p)) return;
    const j = JSON.parse(fs.readFileSync(p, 'utf8'));
    expect(j.radiusKm).toBe(10);
    expect(Array.isArray(j.rows)).toBe(true);
    const r = j.rows[0];
    expect(r).toHaveProperty('demResolutionM');
    expect(r).toHaveProperty('topScores');
  });
});
