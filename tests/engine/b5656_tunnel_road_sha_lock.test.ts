/**
 * B5656（回测发现）—— **隧道/下穿不是"地面路煞"**。
 *
 * 现场：关林（洛阳 34.6183/112.4583）回测里 `龙门大道隧道`（OSM `tunnel=yes`）
 * 在候选点 91m 处被判「路反弓」并触发**硬否决**；而同一段路在 80m 处又被判「环抱 +7」。
 * 根因：`OSMRoad` 接口没有 `tunnel` 字段、`dem_client` 映射也没写 ⇒ 下游把下穿当成地面道路。
 *
 * 本锁两层：
 *  ① 几何层（运行时）：同一段反弓路，标 `tunnel:true` 后不再产生 `fanbo`；
 *  ② 源码层：`dem_client` 必须保留 tunnel/bridge/layer 标签（防再次丢字段）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { scoreRoadSha } from '../../src/engine/fengshui/yin/point_selection.ts';
import type { OSMRoad } from '../../src/engine/fengshui/dem_client.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

const TARGET: [number, number] = [31.2304, 121.4737];
const LAT_M = 1 / 110540;
const LNG_M = 1 / (111320 * Math.cos((TARGET[0] * Math.PI) / 180));

/**
 * 反弓形道路（与 `detectArcShape` 的 mid/edge 约定一致）：
 * 两端近（70m）、中段远（120m）⇒ 目标在弓背凸侧。
 */
function reverseArcPath(points = 11): [number, number][] {
  const path: [number, number][] = [];
  // `detectArcShape` 用 midAvg/edgeAvg ≥1.15 判 reverse ⇒ 两端要明显更近
  const halfSpan = 40;
  for (let i = 0; i < points; i += 1) {
    const t = i / (points - 1);
    const x = (t * 2 - 1) * halfSpan;
    const y = 60 + 70 * (1 - Math.abs(t * 2 - 1));   // 中段 130m、两端 60m（边缘距离≈72m）
    path.push([TARGET[0] + y * LAT_M, TARGET[1] + x * LNG_M]);
  }
  return path;
}

const baseRoad = (extra: Partial<OSMRoad> = {}): OSMRoad => ({
  name: '测试路',
  type: 'primary',
  distance: 70,
  coordinates: reverseArcPath(),
  highway: 'primary',
  ...extra,
});

describe('B5656 · 隧道不参与路冲/反弓判定', () => {
  it('地面反弓路 ⇒ 产生 fanbo（反证：不是一律不判）', () => {
    const r = scoreRoadSha(TARGET, [baseRoad()]);
    expect(r.shaDetected.some((s) => s.type === 'fanbo')).toBe(true);
  });

  it('同一段路标 tunnel:true ⇒ 不产生 fanbo，也不给环抱加分', () => {
    const r = scoreRoadSha(TARGET, [baseRoad({ tunnel: true })]);
    expect(r.shaDetected.some((s) => s.type === 'fanbo')).toBe(false);
    expect(r.shaDetected.some((s) => s.type === 'luchong')).toBe(false);
    expect(r.pitfalls.some((p) => p.includes('环抱'))).toBe(false);
  });

  it('其它道路不受影响（隧道被跳过，旁边地面路仍判）', () => {
    const tunnel = baseRoad({ name: '隧道', tunnel: true });
    const surface = baseRoad({ name: '地面路' });
    const r = scoreRoadSha(TARGET, [tunnel, surface]);
    expect(r.shaDetected.filter((s) => s.type === 'fanbo').length).toBe(1);
    expect(r.shaDetected.find((s) => s.type === 'fanbo')?.description).toContain('地面路');
  });
});

describe('B5656 · 源码契约：标签不许再丢', () => {
  const DEM = read('src/engine/fengshui/dem_client.ts');
  const PICK = read('src/engine/fengshui/yin/point_selection.ts');

  it('OSMRoad 接口含 tunnel/bridge/layer', () => {
    expect(DEM).toContain('tunnel?: boolean;');
    expect(DEM).toContain('bridge?: boolean;');
    expect(DEM).toContain('layer?: number;');
  });

  it('映射把 tags.tunnel 写进返回对象', () => {
    expect(DEM).toContain("tunnel: tags.tunnel === 'yes'");
    expect(DEM).toContain("bridge: tags.bridge === 'yes'");
  });

  it('scoreRoadSha 跳过隧道（而不是只在注释里说）', () => {
    expect(PICK).toContain('if (road.tunnel === true) continue;');
  });
});
