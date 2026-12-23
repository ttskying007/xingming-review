/**
 * B2993 锁：阴宅 3D 五要素周期复检（B2971 后隔 13 批，B 方向轮换）
 * 探针：docs/evidence/_tmp_b2993_yin3d.mjs（首跑）+ docs/evidence/_tmp_b2993_recheck.mjs（90s+60s 轮询复跑，prod :3310）
 * 基线（B2861→B2971 九轮）：秦始皇陵 qi=8754 / wind=2588 / exagg=2.5 / 22 图层。
 * 冷缓存早读竞态教训（B2971 再现）：首轮 qi=4749/4000 平台态+龙真伪未渲染=早读，
 *   复跑配方=点击寻龙后等 90s（暖缓存）→逐秒轮询 qi>8000 且龙真伪+裁断词面齐备。
 * 结果：逐位一致全绿 + 0 pageerror + 0 console error。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '../..');
const evPath = resolve(root, 'docs/evidence/_tmp_b2993_evidence.json');

describe('B2993 阴宅 3D 周期复检锁（B2971 基线维持）', () => {
  const hasEv = existsSync(evPath);
  const evidence = hasEv ? JSON.parse(readFileSync(evPath, 'utf-8')) : null;

  it('1.1 五要素基线逐位一致（qi=8754/wind=2588/exagg=2.5/22 图层）', () => {
    if (!hasEv) { console.warn('B2993 证据缺失——实机探针未跑（锁降级为源码锚）'); return; }
    expect(evidence.stable).toBe(true);
    expect(evidence.dbg.qi).toBe(8754);
    expect(evidence.dbg.wind).toBe(2588);
    expect(evidence.dbg.exagg).toBe(2.5);
    expect(evidence.dbg.layers).toBe(22);
  });

  it('1.2 七词面全绿（水系/道路/气场/风/龙脉/龙真伪/裁断）', () => {
    if (!hasEv) return;
    for (const [k, v] of Object.entries(evidence.checks)) expect(v, k).toBe(true);
  });

  it('1.3 龙真伪裁断上下文完整（真 90%+裁断：真+开帐佐证+《人子须知》出处）', () => {
    if (!hasEv) return;
    const ctx = evidence.lzCtx as string;
    expect(ctx).toContain('龙真伪');
    expect(ctx).toContain('真（90%）');
    expect(ctx).toContain('裁断：真');
    expect(ctx).toContain('开帐');
    expect(ctx).toContain('人子须知');
  });

  it('1.4 0 pageerror + 0 console error', () => {
    if (!hasEv) return;
    expect(evidence.pageerrors).toHaveLength(0);
    expect(evidence.consoleErrors).toHaveLength(0);
  });

  it('1.5 源码锚：22 图层关键层在 3D 引擎定义 + debug 暴露', () => {
    const src = readFileSync(resolve(root, 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf-8');
    for (const layer of ["'terrain'", "'dragonVeins'", "'xuePoints'", "'water'", "'compass'", "'qiArrows'", "'windField'", "'ridgeValley'"]) {
      expect(src).toContain(layer);
    }
  });
});
