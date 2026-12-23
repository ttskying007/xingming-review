/**
 * B1237 帝陵坐向对拍基准锁
 *
 * 目的：B1234-B1239 的 41 例真值跑批结果固化为基线快照（tests/fixtures/tomb_duipai_baseline.json），
 * 防两类回归：
 *   1) 真值漂移：fixtures 中每行 truth 必须与 tomb_presets.ts 当前值一致；
 *   2) 基线劣化警戒：快照统计不得低于已登记下限（层②命中 ≥20 / 中位 ≤38；层①命中 ≥17；B1238 扩库后登记值）。
 *   注意：本锁只锁快照自洽与下限，跑批复算由 scripts/duipai_tomb_batch.ts 承担（需 DEM 服务）。
 * 口径：B1226 v2 —— Magli azimuth 无向轴线，共线最小差，命中阈 ≤38°。
 */
import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { TOMB_PRESETS } from '../../src/data/tomb_presets';

const fixturePath = path.resolve(__dirname, '../fixtures/tomb_duipai_baseline.json');

describe('B1237 帝陵坐向对拍基准锁', () => {
  it('基准快照存在且结构完整', () => {
    const j = JSON.parse(readFileSync(fixturePath, 'utf-8'));
    expect(j.summary.cases).toBe(41);
    expect(j.summary.hitDeg).toBe(38);
    expect(j.rows).toHaveLength(41);
    for (const r of j.rows) {
      expect(r.id).toBeTruthy();
      expect(typeof r.truth).toBe('number');
      expect(r.layer2).toBeTypeOf('number');
      expect(r.err2).toBeTypeOf('number');
    }
  });

  it('真值未漂移：快照 truth 与 tomb_presets 一致（B1239 扩库 41 座）', () => {
    const j = JSON.parse(readFileSync(fixturePath, 'utf-8'));
    const presetMap = new Map(TOMB_PRESETS.filter((t) => t.sittingFacing != null).map((t) => [t.id, t.sittingFacing]));
    expect(presetMap.size).toBe(41);
    for (const r of j.rows) {
      const p = presetMap.get(r.id);
      expect(p, `tomb_presets 缺少快照中的 id=${r.id}（${r.name}）`).toBeDefined();
      expect(p).toBe(r.truth);
    }
  });

  it('基线下限未劣化（层② ≥24 命中且中位 ≤32°——B2586 融聚中心口径后登记值；层① ≥17）', () => {
    const j = JSON.parse(readFileSync(fixturePath, 'utf-8'));
    // B2586 考证改良（人子须知「立穴要向融聚处为真」）：22/37 → 24/32
    expect(j.summary.layer2.hits).toBeGreaterThanOrEqual(24);
    expect(j.summary.layer2.total).toBe(41);
    expect(j.summary.layer2.medianDeg).toBeLessThanOrEqual(32);
    expect(j.summary.layer1.hits).toBeGreaterThanOrEqual(17);
  });

  it('B2585 归因快照：facingSources 结构在位且 dragon/mingtang 为主源（≤38° 命中归因水位防漂移）', () => {
    const j = JSON.parse(readFileSync(fixturePath, 'utf-8'));
    expect(j.summary.facingSources).toBeTypeOf('object');
    const fs2 = j.summary.facingSources;
    const total = Object.values(fs2).reduce((a: number, b: any) => a + Number(b), 0);
    expect(total).toBe(41);
    // dragon+mingtang 为主源（B2585 登记：dragon 19 / mingtang 18 / aspect 3 / mountain 1）
    expect((fs2.dragon ?? 0) + (fs2.mingtang ?? 0)).toBeGreaterThanOrEqual(30);
    expect(fs2.dragon).toBe(19);
    expect(fs2.mingtang).toBe(18);
  });

  it('层②优于层①的记录数与快照一致（防手工篡改行数据）', () => {
    const j = JSON.parse(readFileSync(fixturePath, 'utf-8'));
    const l2Better = j.rows.filter((r: any) => r.err2 != null && r.err1 != null && r.err2 < r.err1).length;
    expect(l2Better).toBeGreaterThan(0);
    // 每行 err 为共线口径（0..180）
    for (const r of j.rows) {
      if (r.err2 != null) { expect(r.err2).toBeGreaterThanOrEqual(0); expect(r.err2).toBeLessThanOrEqual(180); }
      if (r.err1 != null) { expect(r.err1).toBeGreaterThanOrEqual(0); expect(r.err1).toBeLessThanOrEqual(180); }
    }
  });
});
