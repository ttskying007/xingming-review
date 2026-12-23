/**
 * B4718 —— 开帐兜底进 3D 自证面：`kaizhangPointsIn` + `kaizhangRings` 白名单与巡检规则。
 * 依据：B4717 让 3D 画「开帐」环，但计数不在白名单 ⇒ 巡检看不见"有输入却 0 画出"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const OPS = 'server/routes/ops_selfcheck.ts';
const PATROL = 'scripts/health_patrol.mjs';
const ENGINE = 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts';

describe('B4718 开帐自证', () => {
  it('① 白名单含两键；引擎写输入计数', () => {
    const o = fs.readFileSync(OPS, 'utf8');
    expect(o).toContain("'kaizhangPointsIn'");
    expect(o).toContain("'kaizhangRings'");
    expect(fs.readFileSync(ENGINE, 'utf8')).toContain('this.layerCounters.kaizhangPointsIn = this.config.kaizhangPoints?.length ?? 0;');
  });

  it('② 巡检：输入>0 而环=0 ⇒ WARN（且判据写法正确）', () => {
    const p = fs.readFileSync(PATROL, 'utf8');
    expect(p).toContain('selfcheck3d_kaizhang_missing');
    expect(p).toContain('c.kaizhangPointsIn > 0 && !(c.kaizhangRings > 0)');
  });

  it('③ 反证：把判据改成"输入>0 即红" ⇒ 正常情况也会误报', () => {
    const wrong = (c: { kaizhangPointsIn: number; kaizhangRings: number }) => c.kaizhangPointsIn > 0;
    const right = (c: { kaizhangPointsIn: number; kaizhangRings: number }) => c.kaizhangPointsIn > 0 && !(c.kaizhangRings > 0);
    expect(wrong({ kaizhangPointsIn: 1, kaizhangRings: 1 })).toBe(true);
    expect(right({ kaizhangPointsIn: 1, kaizhangRings: 1 })).toBe(false);
  });
});
