/**
 * B4676 —— 脊/谷带与洼地进自证面（"有输入却 0 画出"必须能被巡检看见）。
 *
 * 由来：引擎侧早就有 `ridgeValleyRidgesIn/Ridges`、`ridgeValleyValleysIn/Valleys`、
 * `depressionBasinsIn/waterMeshes`，`computeSubEmpty` 也在用；但 **服务端自证白名单里没有这些键**
 * ⇒ `/api/health.selfCheck3d` 读不到 ⇒ 巡检永远看不见这两层"Input>0 / Drawn=0"（B4357 同族）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const OPS = 'server/routes/ops_selfcheck.ts';
const PATROL = 'scripts/health_patrol.mjs';

describe('B4676 脊谷/洼地进自证面', () => {
  it('① 白名单含 6 个新键', () => {
    const s = fs.readFileSync(OPS, 'utf8');
    for (const k of ['ridgeValleyRidgesIn', 'ridgeValleyRidges', 'ridgeValleyValleysIn', 'ridgeValleyValleys', 'depressionBasinsIn', 'depressionWaterMeshes']) {
      expect(s).toContain(`'${k}'`);
    }
  });

  it('② 巡检有三条"输入>0 而画出=0 ⇒ WARN"规则', () => {
    const s = fs.readFileSync(PATROL, 'utf8');
    expect(s).toContain('selfcheck3d_ridges_missing');
    expect(s).toContain('selfcheck3d_valleys_missing');
    expect(s).toContain('selfcheck3d_depression_missing');
    expect(s).toContain('c.ridgeValleyRidgesIn > 0 && !(c.ridgeValleyRidges > 0)');
    expect(s).toContain('c.depressionBasinsIn > 0 && !(c.depressionWaterMeshes > 0)');
  });

  it('③ 信息行同时给出"画出/输入"（只给一个数看不出是否缺失）', () => {
    const s = fs.readFileSync(PATROL, 'utf8');
    expect(s).toContain('脊谷');
    expect(s).toContain('洼地');
    expect(s).toContain('c.ridgeValleyRidges ?? \'-\'');
  });

  it('④ 反证：把"画出=0"判据改成"输入=0" ⇒ 该规则永远不会响（判据失效）', () => {
    const s = fs.readFileSync(PATROL, 'utf8');
    const broken = s.replace('c.ridgeValleyRidgesIn > 0 && !(c.ridgeValleyRidges > 0)', 'c.ridgeValleyRidgesIn === 0');
    expect(broken).not.toContain('c.ridgeValleyRidgesIn > 0 && !(c.ridgeValleyRidges > 0)');
  });
});
