/**
 * B3849c — `buildWindField` 里风暴露场"每条流线重算整幅网格"
 *
 * B3849 分段计时：`windField` 段内 `starts 3ms / streamlines 126ms / markersArrows 9ms`。
 * 追到 `traceWindProfileDeflected` 第一行：`computeWindExposure(dem, …)` = **整幅网格**扫描
 * （暴露度/风影/绕流），而它对**每条流线**都调一次 ⇒ 13 条流线 = 13 遍。
 * 与 B3848 的水文流向场是**同一类**（入口本来就该复用，调用点没用上）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { traceWindProfileDeflected, computeWindExposure } from '../../src/engine/fengshui/yin/hydrology_flow';
import type { DEMGrid } from '../../src/engine/fengshui/dem_client';

const FLOW = fs.readFileSync('src/engine/fengshui/yin/hydrology_flow.ts', 'utf8');
const ENGINE = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');

function makeDEM(): DEMGrid {
  const w = 36, h = 36;
  const data = new Float32Array(w * h);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const ridge = Math.exp(-((c - 18) ** 2) / 40) * 60; // 中间一道南北向脊
      data[r * w + c] = 500 + ridge + (r % 5);
    }
  }
  return { width: w, height: h, data, bbox: [109.2, 34.3, 109.4, 34.5], resolution: 30, source: 'test' } as unknown as DEMGrid;
}

describe('B3849c 风暴露场复用', () => {
  it('锁1：调用点必须传共享场（引擎里不许裸调 traceWindProfileDeflected 不带 field）', () => {
    expect(ENGINE).toContain('const windExposureField = computeWindExposure(dem, {');
    expect(ENGINE).toContain('traceWindProfileDeflected(dem, [sc, sr], wind.windDirDeg, 80, { field: windExposureField })');
    const codeLines = ENGINE.split(String.fromCharCode(10)).filter((l) => {
      const s2 = l.trim();
      return !s2.startsWith('*') && !s2.startsWith('//');
    });
    const naked: string[] = [];
    for (const l of codeLines) {
      for (const m of l.matchAll(/traceWindProfileDeflected\(dem, \[[^\]]*\], [^)]*\)/g)) {
        if (!m[0].includes('field:')) naked.push(m[0]);
      }
    }
    expect(naked).toEqual([]);
  });

  it('锁2：`field` 省略时仍走原计算路径（向后兼容，不传就自己算）', () => {
    expect(FLOW).toContain('const field = opts.field ?? computeWindExposure(dem, { windDirDeg, withSpeedField: true });');
  });

  it('锁3（等价性）：传共享场与逐次重算，profiles 完全一致', () => {
    const dem = makeDEM();
    const dir = 90;
    const field = computeWindExposure(dem, { windDirDeg: dir, withSpeedField: true });
    for (const start of [[2, 18], [10, 30], [30, 6]] as Array<[number, number]>) {
      const a = traceWindProfileDeflected(dem, start, dir, 40, { field });
      const b = traceWindProfileDeflected(dem, start, dir, 40);
      expect(a.coords).toEqual(b.coords);
      expect(a.ratio).toEqual(b.ratio);
      expect(a.elevM).toEqual(b.elevM);
      expect(a.deflections).toBe(b.deflections);
    }
  });
});
