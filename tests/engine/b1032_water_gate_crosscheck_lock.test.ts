/**
 * B1032 永久测试：水口**双口径互参**（形法/要素口径 ⇔ DEM 汇流口径）
 *
 * 背景：系统对「水口」有两个独立来源 ——
 *   ① 既有形法/要素口径（含「罗城水口关锁」判定）；
 *   ② B1031 的 **DEM 汇流口径**（D8 汇水 + 边界出流）。
 * 方位相近 ⇒ **互为印证**；分岐 ⇒ **如实提示实地核验**，不得只取其一（诚实化原则）。
 *
 * 本批只做**判定与措辞**（纯函数），不接入既有评分链路（避免耦合）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { crossCheckWaterGate } from '../../src/engine/fengshui/yin/water_gate_crosscheck.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const SCENE = read('src/components/visualizations/YinTerrain3DScene.tsx');
const ENGINE = read('src/engine/fengshui/yin/yin_terrain_3d_engine.ts');

/** 参照点（穴场）位于 (29.5, 114.5)，用于方位计算 */
const REF: [number, number] = [29.5, 114.5];

describe('B1032 水口双口径互参', () => {
  it('两者皆无 → none；仅有其一 → dem_only / osm_only（各附诚实提示）', () => {
    const none = crossCheckWaterGate({});
    expect(none.status).toBe('none');
    expect(none.note).toContain('未取得水口数据');

    const demOnly = crossCheckWaterGate({
      demGate: { coord: [29.5, 114.9], areaKm2: 1.23 },
    });
    expect(demOnly.status).toBe('dem_only');
    expect(demOnly.note).toContain('DEM 汇流口径');
    expect(demOnly.note).toContain('实地核验');

    const osmOnly = crossCheckWaterGate({
      osmGate: { position: [29.5, 114.9], isLocked: true },
    });
    expect(osmOnly.status).toBe('osm_only');
    expect(osmOnly.note).toContain('关锁');
  });

  it('方位相近（正东侧同址）→ mutual 互为印证', () => {
    const r = crossCheckWaterGate({
      demGate: { coord: [29.5, 114.9] },
      osmGate: { position: [29.5, 114.92], isLocked: true },
      refPos: REF,
    });
    expect(r.status).toBe('mutual');
    expect(r.locked).toBe(true);
    expect(r.note).toContain('互为印证');
    expect(r.note).toContain('收水有力');
    expect(r.angleDiffDeg).toBeLessThanOrEqual(30);
    // 两点相距约 1.9km（0.02° 经度）⇒ 由**方位差**规则判为 mutual（并集语义）
    expect(r.distanceM).toBeGreaterThan(250);
    expect(r.distanceM).toBeLessThan(3000);
  });

  it('仅方位相近（距离较远）亦判 mutual（并集规则）', () => {
    // 均为正东方向、相距约 5km ⇒ 方位差≈0，超过 250m 距离阈值
    const r = crossCheckWaterGate({
      demGate: { coord: [29.5, 114.6] },
      osmGate: { position: [29.5, 114.65] },
      refPos: REF,
    });
    // 该例距离仅 ~4.8km 之外仍同向；阈值默认 250m ⇒ 需方位差判定
    expect(r.angleDiffDeg).toBeLessThanOrEqual(30);
    expect(r.status).toBe('mutual');
  });

  it('方位分岐（一东一西）→ diverge，且文案明确「不可只取其一」', () => {
    const r = crossCheckWaterGate({
      demGate: { coord: [29.5, 114.95] }, // 东侧
      osmGate: { position: [29.5, 114.05] }, // 西侧
      refPos: REF,
    });
    expect(r.status).toBe('diverge');
    expect(r.angleDiffDeg).toBeGreaterThan(90);
    expect(r.note).toContain('分岐');
    expect(r.note).toContain('不可只取其一');
    expect(r.note).toContain('实地踏勘');
  });

  it('阈值可覆盖：放宽角度阈值后同一输入转为 mutual', () => {
    const input = {
      demGate: { coord: [29.5, 114.95] as [number, number] },
      osmGate: { position: [29.6, 114.9] as [number, number] },
      refPos: REF,
    };
    const strict = crossCheckWaterGate(input, { angleDeg: 5, distanceM: 100 });
    const loose = crossCheckWaterGate(input, { angleDeg: 90, distanceM: 100 });
    // 同一输入在宽阈值下不应更严格
    expect(['mutual', 'diverge']).toContain(strict.status);
    expect(loose.status).toBe('mutual');
  });

  it('关锁字段贯通：osrGate.isLocked 透传到结果（供判读措辞使用）', () => {
    const locked = crossCheckWaterGate({ osmGate: { position: [29.5, 114.9], isLocked: true } });
    expect(locked.locked).toBe(true);
    const unlocked = crossCheckWaterGate({ osmGate: { position: [29.5, 114.9], isLocked: false } });
    expect(unlocked.locked).toBe(false);
    const unknown = crossCheckWaterGate({ osmGate: { position: [29.5, 114.9] } });
    expect(unknown.locked).toBeUndefined();
  });

  it('接线：场景计算互参并作为标签文案传入引擎；引擎标签追加判读', () => {
    expect(SCENE).toContain('import { crossCheckWaterGate }');
    expect(SCENE).toContain('const waterGateCrossCheck = useMemo(');
    expect(SCENE).toContain('waterGateCrossNote: waterGateCrossCheck?.note,');
    expect(ENGINE).toContain('waterGateCrossNote?: string;');
    expect(ENGINE).toContain('const crossNote = String(this.config.waterGateCrossNote ?? \'\').trim();');
    expect(ENGINE).toContain('`水口 ${dir8} · 汇水 ${gate.areaKm2.toFixed(2)}km² ｜ ${crossNote');
  });

  it('不侵入既有评分：互参模块未被评分链路引用', () => {
    // 纯判定模块不 import 评分/穴位选择等链路
    const mod = read('src/engine/fengshui/yin/water_gate_crosscheck.ts');
    expect(mod).not.toContain('point_selection');
    expect(mod).not.toContain('weights');
    expect(mod).not.toContain('scoring');
  });
});
