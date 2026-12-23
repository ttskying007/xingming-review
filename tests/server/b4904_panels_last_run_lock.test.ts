import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4904 —— **`probe:panels` 多久没跑**没有任何记录（有观测但没提醒 = 半个观测）
 *
 * 由来：`probe:panels` 7 项是**手动**入口（B4903 已把 2 项接进冒烟，另 5 项仍是手动）。
 * 没有"最后运行时间"就没人能回答"面板复检已经 N 天没做"（B4315 `selfcheck3d_never` 的同族）。
 *
 * 落 `docs/evidence/_panels_last_run.json`（**不带 `_tmp_`**：这是长期台账），
 * `patrol:health` 三态：从未跑 ⇒ NA / 有 failed ⇒ WARN / 超过 336h（14 天）⇒ WARN / 否则 OK。
 */

describe('B4904 probe:panels 的最后运行时间', () => {
  it('① `probe_panels_all.mjs` 无条件写 `_panels_last_run.json`', () => {
    const src = fs.readFileSync('scripts/probe_panels_all.mjs', 'utf8');
    expect(src).toContain('_panels_last_run.json');
    expect(src).toMatch(/PANELS_LAST_RUN/);
    expect(src).toMatch(/writeFileSync\(decodeURIComponent\(LAST_RUN\)/);
  });

  it('② 落盘字段齐全（at/passed/total/na/failed/durationMs）', () => {
    const src = fs.readFileSync('scripts/probe_panels_all.mjs', 'utf8');
    for (const k of ['at:', 'passed:', 'total:', 'na:', 'failed:', 'durationMs:']) {
      expect(src).toContain(k);
    }
  });

  it('③ 巡检三态（never/stale/red/fresh）都在', () => {
    const src = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');
    for (const code of ['panels_never', 'panels_stale', 'panels_red', 'panels_fresh']) {
      expect(src).toContain(code);
    }
    // 都是 na/warn/ok —— **不许 fail**（手动步骤，缺席不等于故障）
    expect(src).not.toMatch(/add\('fail', 'panels_/);
  });

  it('④ 过期判定用**相对时间**（不是写死日期）', () => {
    const src = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');
    expect(src).toMatch(/Date\.now\(\) - Date\.parse\(last\.at\)/);
    expect(src).toContain('PATROL_PANELS_MAX_AGE_H');
  });

  it('⑤ **反证**：只写 JSON 不给读取点 ⇒ 等于没写（本批两处都要在）', () => {
    const probe = fs.readFileSync('scripts/probe_panels_all.mjs', 'utf8');
    const patrol = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');
    expect(probe).toContain('_panels_last_run.json');   // 写
    expect(patrol).toContain('_panels_last_run.json');  // 读
  });
});
