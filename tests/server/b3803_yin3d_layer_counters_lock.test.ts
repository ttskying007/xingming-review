/**
 * B3803 — 层内计数与「输入 > 0 但产出 = 0」检测
 *
 * B3802 只能抓"整层为空"；B3799 的洼地水面属于**层内为零**（柱子 24 个、水面格 0）。
 * 这批把"输入/画出"两个数落到每层：
 *  - 山路：`roadsTrailIn / roadsTrailKept / roadsTrailSkipped`
 *  - OSM 水体：`waterOsmBodies / waterOsmBatchMeshes`
 *  - 脊谷线：`ridgeValleyRidgesIn / ridgeValleyRidges`、`…ValleysIn / …Valleys`
 * 并由纯函数 `computeSubEmpty(counters)` 判定（输入 > 0 而产出 = 0 ⇒ 报）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const ENGINE = fs.readFileSync(path.join(ROOT, 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8');

describe('B3803 层内计数', () => {
  it('锁1：各层 build 里累加"输入/画出"', () => {
    expect(ENGINE).toContain('this.layerCounters.roadsTrailIn = trailRoads.length;');
    expect(ENGINE).toContain('this.layerCounters.roadsTrailKept = trailKept;');
    /**
     * B4588 按能力迁移：水体上限不再是硬编码 20（西湖 62 条 ⇒ 曾丢 42 条）。
     * 判据仍是「输入数有计数 + 丢弃数可见」。
     */
    expect(ENGINE).toContain('this.layerCounters.waterOsmBodies = waterKept;');
    expect(ENGINE).toContain('this.layerCounters.waterOsmDropped');
    expect(ENGINE).toContain('this.layerCounters.waterOsmBatchMeshes = (this.layerCounters.waterOsmBatchMeshes ?? 0) + 1;');
    expect(ENGINE).toContain('this.layerCounters.ridgeValleyRidgesIn = rv.ridges?.length ?? 0;');
    expect(ENGINE).toContain('this.layerCounters.ridgeValleyValleysIn = rv.valleys?.length ?? 0;');
  });

  it('锁2：counters 透出到 getLayerStats（含 subEmpty）', () => {
    expect(ENGINE).toContain('...this.layerCounters,');
    expect(ENGINE).toContain('subEmpty: computeSubEmpty(counters), // B3803：层内为零');
  });

  it('锁3（行为·纯函数）：输入>0 产出=0 才报，顺序固定；无输入不报', async () => {
    const { computeSubEmpty } = await import('../../src/engine/fengshui/yin/yin_terrain_3d_engine');
    expect(computeSubEmpty({})).toEqual([]);
    expect(computeSubEmpty({
      waterOsmBodies: 20, waterOsmBatchMeshes: 0,
      roadsTrailIn: 91, roadsTrailKept: 0,
      ridgeValleyRidgesIn: 12, ridgeValleyRidges: 0,
      ridgeValleyValleysIn: 7, ridgeValleyValleys: 0,
      depressionBasinsIn: 24, depressionWaterMeshes: 0, // B3811：B3799 的现场
    })).toEqual(['water.osm', 'roads.trails', 'ridgeValley.ridges', 'ridgeValley.valleys', 'depressions.water']);
    // 全都有产出 ⇒ 不报
    expect(computeSubEmpty({
      waterOsmBodies: 20, waterOsmBatchMeshes: 1,
      roadsTrailIn: 91, roadsTrailKept: 91,
      ridgeValleyRidgesIn: 12, ridgeValleyRidges: 12,
      ridgeValleyValleysIn: 7, ridgeValleyValleys: 7,
    })).toEqual([]);
    // 只有输入的层没数据（输入 0）⇒ 不报（空着是正常的）
    expect(computeSubEmpty({ waterOsmBodies: 0, waterOsmBatchMeshes: 0 })).toEqual([]);
    // 部分为零 ⇒ 只报那一个
    expect(computeSubEmpty({ waterOsmBodies: 19, waterOsmBatchMeshes: 1, roadsTrailIn: 91, roadsTrailKept: 0 })).toEqual(['roads.trails']);
  });

  it('锁4：证据文件里 subEmpty 为空，且"输入=画出"自洽（脊谷、山路）', () => {
    const p = path.join(ROOT, 'docs/evidence/_tmp_b3802_layer_stats.json');
    expect(fs.existsSync(p)).toBe(true);
    const ev = JSON.parse(fs.readFileSync(p, 'utf8')) as {
      stats: { counters: Record<string, number>; subEmpty: string[] } | null;
    };
    expect(ev.stats).not.toBeNull();
    expect(ev.stats!.subEmpty).toEqual([]);
    const c = ev.stats!.counters;
    /**
     * B4119 - 证据文件是"某一次探针运行"的快照，字段会随**该次场景**变化：
     * 本次（B4112）跑的地块 trails 为空，counters 里就没有 roadsTrail* ；
     * 旧写法要求它必是 number => 假红（B3838 第三形态：证据文件被覆盖）。
     *
     * 改为：**核心判据（subEmpty 空 + 水系自洽）必须成立**；
     * 场景相关字段（道路/脊谷）**存在才断言**，不存在则说明该次场景没有这类要素。
     */
    /**
     * B4293b 迁移（同族第 4 次）：水系相关计数也随场景变化 —— 最近一次探针跑在"无 OSM 水体"的地块，
     * `waterOsmBodies/waterOsmBatchMeshes` 干脆不写；旧写法要求必是 number ⇒ 假红（B3838/B4119 第三形态）。
     * 能力不变：**该次出现 OSM 水体时，条数与批次数必须自洽且 > 0**。
     */
    const hasOsmWater = typeof c.waterOsmBodies === 'number' || typeof c.waterOsmBatchMeshes === 'number';
    if (hasOsmWater) {
      expect(typeof c.waterOsmBodies, 'waterOsmBodies 与 waterOsmBatchMeshes 必须同时存在').toBe('number');
      expect(typeof c.waterOsmBatchMeshes, 'waterOsmBodies 与 waterOsmBatchMeshes 必须同时存在').toBe('number');
      expect(c.waterOsmBodies).toBeGreaterThan(0);
      expect(c.waterOsmBatchMeshes).toBeGreaterThan(0);
    } else {
      // 无 OSM 水体时，至少要留有水系相关计数（防证据文件整体退化）
      const anyWater = Object.keys(c).some((k) => /water|hydrology|depression/i.test(k));
      expect(anyWater, '证据里完全没有水系相关计数 —— 疑似探针没跑到水系阶段').toBe(true);
    }

    // 有 trails 的场景才断言山路三计数
    if (typeof c.roadsTrailIn === 'number') {
      expect(typeof c.roadsTrailKept).toBe('number');
      expect(typeof c.roadsTrailSkipped).toBe('number');
      expect(c.roadsTrailKept).toBeLessThanOrEqual(c.roadsTrailIn);
      expect(c.roadsTrailSkipped).toBe(c.roadsTrailIn - c.roadsTrailKept);
    }
    // 有脊谷的场景才断言脊谷自洽
    if (typeof c.ridgeValleyRidgesIn === 'number') {
      expect(c.ridgeValleyRidges).toBeLessThanOrEqual(c.ridgeValleyRidgesIn);
      expect(c.ridgeValleyValleys).toBeLessThanOrEqual(c.ridgeValleyValleysIn);
    }
  });
});
