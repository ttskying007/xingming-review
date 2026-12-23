/**
 * B4407 —— 「线是否走在谷底」需要一个**先自证过**的指标
 *
 * 现场：`audit_yin3d_element_accuracy` 原来只有"高程分位"，而 B4164 已证分位在 hilly 地形会误判
 * （一条正确的溪流也可能 0.5 分位）。于是补 `crossSectionDepth()`：法向两侧 ±50/±100m 采样，
 * `depth = min(左均, 右均) − 中线`。
 *
 * **判据（先证鉴别力，再看真实数据）**：
 *  ① 合成 V 形谷：谷底线 ⇒ depth **> 0**（实测 +7.5m）；
 *  ② 同一条谷的**坡面上**平移 300m：dx 相同但落在斜面 ⇒ depth **< 0**（实测 −7.5m）；
 *  ③ 采样越界（返回 null）时跳过，不产生假值；0 是合法值（不许用真值判断）；
 *  ④ 中位数函数空数组 ⇒ null（0 不被吞）。
 */
import { describe, it, expect } from 'vitest';
import { crossSectionDepth, medianOrNull } from '../../scripts/lib/valley_depth.mjs';

const LAT0 = 30;
const LNG0 = 120;
/** 东西向 V 形谷：离谷底线越远越高（0.1 m/m） */
const elev = (lat: number) => Math.abs((lat - LAT0) * 110540) * 0.1;
const sample = (lat: number, lng: number) => (lng >= 119.9 && lng <= 120.1 && Math.abs(lat - LAT0) < 0.02 ? elev(lat) : null);
const lineAt = (dNorthM: number) => {
  const cos = Math.cos((LAT0 * Math.PI) / 180);
  const out: [number, number][] = [];
  for (let e = -800; e <= 800; e += 50) out.push([LAT0 + dNorthM / 110540, LNG0 + e / (111320 * cos)]);
  return out;
};

describe('B4407 横断面谷深指标', () => {
  it('① 谷底线 ⇒ depth > 0（在谷底）', () => {
    const m = medianOrNull(crossSectionDepth(lineAt(0), sample));
    expect(m).toBeGreaterThan(5);
  });

  it('② 同一条线平移到坡面 300m ⇒ depth < 0（在坡上，不是谷底）', () => {
    const m = medianOrNull(crossSectionDepth(lineAt(-300), sample));
    expect(m).toBeLessThan(-5);
  });

  it('③ 越界采样被跳过（不产生假值）；少点位折线不抛', () => {
    const outside = [[LAT0 + 1, LNG0], [LAT0 + 1.001, LNG0]];   // 采样全越界
    expect(crossSectionDepth(outside, sample)).toEqual([]);
    expect(crossSectionDepth([[LAT0, LNG0]], sample)).toEqual([]);        // 单点
    expect(crossSectionDepth(lineAt(0), () => 0)).toBeTruthy();           // 全 0 高程（0 是合法值）
  });

  it('④ medianOrNull：空 ⇒ null，0 不被吞', () => {
    expect(medianOrNull([])).toBeNull();
    expect(medianOrNull([0])).toBe(0);
    expect(medianOrNull([3, 1, 2])).toBe(2);
  });
  it('⑤ 一致性：审计脚本里**内联实现**与库实现必须逐点相同（防两份实现漂移）', () => {
    const src = require('node:fs').readFileSync('scripts/audit_yin3d_element_accuracy.mjs', 'utf8') as string;
    const start = src.indexOf('const crossSectionDepth = (path, halfM) => {');
    expect(start).toBeGreaterThan(0);
    // 花括号匹配取整段
    let depth = 0; let end = start;
    for (let i = start; i < src.length; i += 1) {
      if (src[i] === '{') depth += 1;
      else if (src[i] === '}') { depth -= 1; if (depth === 0) { end = i + 1; break; } }
    }
    const text = src.slice(start, end).replace(/;\s*$/, '');
    // 用同一合成 DEM 构造 bilinear（与脚本内同名签名一致）
    const N = 41; const RES = 100;
    const bbox: [number, number, number, number] = [119.98, 29.98, 120.02, 30.02];
    const grid = new Float32Array(N * N);
    for (let r = 0; r < N; r += 1) {
      const lat = bbox[3] - (r / (N - 1)) * (bbox[3] - bbox[1]);
      for (let c = 0; c < N; c += 1) grid[r * N + c] = Math.abs((lat - LAT0) * 110540) * 0.1;
    }
    const bilinear = (lat: number, lng: number) => {
      const [minLng, minLat, maxLng, maxLat] = bbox;
      const fx = (lng - minLng) / (maxLng - minLng);
      const fy = (maxLat - lat) / (maxLat - minLat);
      if (!(fx >= 0 && fx <= 1 && fy >= 0 && fy <= 1)) return null;
      const x = fx * (N - 1); const y = fy * (N - 1);
      const x0 = Math.floor(x); const y0 = Math.floor(y);
      const x1 = Math.min(N - 1, x0 + 1); const y1 = Math.min(N - 1, y0 + 1);
      const dx = x - x0; const dy = y - y0;
      const g = (xx: number, yy: number) => grid[yy * N + xx];
      return (g(x0, y0) * (1 - dx) + g(x1, y0) * dx) * (1 - dy) + (g(x0, y1) * (1 - dx) + g(x1, y1) * dx) * dy;
    };
    const inline = new Function('bilinear', 'bbox', `${text}; return crossSectionDepth;`)(bilinear, bbox) as
      (path: [number, number][], halfM?: number) => number[];
    const libSample = (lat: number, lng: number) => bilinear(lat, lng);
    const path = lineAt(0).map(([la, ln]) => [la, ln] as [number, number]);
    const a = inline(path, 100);
    const b = crossSectionDepth(path, libSample, 100);
    expect(a.length).toBeGreaterThan(10);
    expect(a.length).toBe(b.length);
    for (let i = 0; i < a.length; i += 1) expect(Math.abs(a[i] - b[i])).toBeLessThan(1e-9);
  });
});
