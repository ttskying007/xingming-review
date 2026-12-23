/**
 * B1427：《撼龙经》缠护重数量化条文接通锁
 *
 * 语证：docs/gj/txt/hanlong_jing.txt 逐字
 * 「寻龙千万看纒山一重纒是一重关关门若有千重锁定有王侯居此间」
 * 「贵龙多是穿心出富龙只从傍生上」
 * 「嶂中有线穿心行帐不穿心不入相帐幕多时贵亦多一重只是富豪様两帐两幕是真龙」
 *
 * 锁1 条文逐字锚定 + verified_original + index.ts 四处接线
 * 锁2 countWrappingLayers 合成地形行为（0/1/2/3 重缠护）
 * 锁3 wrappingLayersToken 分级映射 + yin/index.ts 注入接线
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { hanlongJingPassages } from '../../src/engine/fengshui/passages/hanlong_jing';
import { allFengshuiPassages, fengshuiPassagesBySource } from '../../src/engine/fengshui/passages/index';
import { countWrappingLayers, wrappingLayersToken } from '../../src/engine/fengshui/yin/dragon_vein_trace';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';

const CORPUS = readFileSync('docs/gj/txt/hanlong_jing.txt', 'utf-8');

describe('B1427 撼龙经缠护条文接通', () => {
  it('锁1：3 条 HNL 逐字锚定 + verified_original + index.ts 接线', () => {
    expect(hanlongJingPassages.length).toBe(3);
    expect(new Set(hanlongJingPassages.map(p => p.id)).size).toBe(3);
    for (const p of hanlongJingPassages) {
      expect(p.id).toMatch(/^HNL_\d{3}$/);
      expect(p.sourceVerification).toBe('verified_original');
      expect(p.school).toBe('xingjia');
      expect(p.source).toBe('撼龙经');
      expect(CORPUS.includes(p.text), `${p.id} 逐字锚定失败`).toBe(true);
      expect(p.rule).toBeDefined();
    }
    // 首条即「一重纒是一重关」原文
    expect(hanlongJingPassages[0].text.startsWith('寻龙千万看纒山')).toBe(true);
    // index.ts 四处接线 + bySource 键 + 总池
    const src = readFileSync('src/engine/fengshui/passages/index.ts', 'utf-8');
    expect((src.match(/hanlongJingPassages/g) ?? []).length).toBe(4);
    expect(src.includes("import { hanlongJingPassages } from './hanlong_jing';")).toBe(true);
    expect(src.includes("'撼龙经': [...hanlongjingPassages, ...hanlongJingPassages],")).toBe(true);
    const bySrc = fengshuiPassagesBySource['撼龙经'];
    expect(bySrc).toBeDefined();
    expect(bySrc.length).toBeGreaterThanOrEqual(56); // 53 HLJ + 3 HNL 同池
    expect(bySrc.filter(p => p.id.startsWith('HNL_')).length).toBe(3);
    for (const p of hanlongJingPassages) {
      expect(allFengshuiPassages.includes(p)).toBe(true);
    }
  });

  // ── 合成地形构造：南北向主龙脊 col=100，两侧次级脊按 colOffset 档位 ──
  // base=100m；主脊 150m；ridges: [起始offset(px, 单侧), 高度m][]，宽 10px
  function makeDEM(ridges: Array<[number, number]>): DEMGrid {
    const W = 201, H = 201;
    const data = new Float32Array(W * H);
    const elevAt = (col: number): number => {
      const dc = Math.abs(col - 100);
      if (dc <= 5) return 150;
      let e = 100;
      for (const [off, h] of ridges) {
        if (dc >= off && dc < off + 10) e = 100 + h;
      }
      return e;
    };
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) data[r * W + c] = elevAt(c);
    return { width: W, height: H, data, bbox: [115.5, 30.0, 115.6, 30.1], resolution: 10 };
  }

  function northPath(dem: DEMGrid, rowFrom: number, rowTo: number): [number, number][] {
    const path: [number, number][] = [];
    for (let r = rowFrom; r <= rowTo; r++) {
      const lat = dem.bbox[3] - (r / (dem.height - 1)) * (dem.bbox[3] - dem.bbox[1]);
      path.push([lat, 115.55]);
    }
    return path;
  }

  it('锁2：两侧各两重缠护 → layers=2（两帐两幕是真龙）', () => {
    const dem = makeDEM([[15, 12], [35, 20]]);
    const r = countWrappingLayers(northPath(dem, 60, 140), dem);
    expect(r.layers).toBe(2);
    expect(r.profiles).toBe(5);
    expect(r.leftAvg).toBe(2);
    expect(r.rightAvg).toBe(2);
  });

  it('锁2b：两侧各三重 → layers=3（千重锁王侯贵格）；单侧缺失 → 取 min', () => {
    const dem3 = makeDEM([[15, 12], [35, 20], [55, 10]]);
    const r3 = countWrappingLayers(northPath(dem3, 60, 140), dem3);
    expect(r3.layers).toBe(3);
    // 仅东侧有脊（西侧平地）→ min(0, 2)=0，对称性成立不虚报
    const dem1side = makeDEM([[15, 12], [35, 20]]);
    const data1side = new Float32Array(201 * 201);
    for (let r = 0; r < 201; r++) {
      for (let c = 0; c < 201; c++) {
        const dc = c - 100;
        if (dc <= 5) data1side[r * 201 + c] = 150;
        else if (dc < 0) data1side[r * 201 + c] = 100; // 西侧无缠护
        else {
          const a = Math.abs(dc);
          data1side[r * 201 + c] =
            (a >= 15 && a < 25) ? 112 : (a >= 35 && a < 45) ? 120 : 100;
        }
      }
    }
    const demAsym: DEMGrid = { width: 201, height: 201, data: data1side, bbox: [115.5, 30.0, 115.6, 30.1], resolution: 10 };
    const rAsym = countWrappingLayers(northPath(demAsym, 60, 140), demAsym);
    expect(rAsym.layers).toBe(0);
    expect(rAsym.rightAvg).toBeGreaterThan(0);
    void dem1side;
  });

  it('锁2c：平地无缠护 → 0；短路径 → 空 result', () => {
    const flat = makeDEM([]);
    const rf = countWrappingLayers(northPath(flat, 60, 140), flat);
    expect(rf.layers).toBe(0);
    const short = countWrappingLayers([[30.0, 115.55]], flat);
    expect(short.layers).toBe(0);
    expect(short.profiles).toBe(0);
  });

  it('锁3：token 分级映射 + yin/index.ts 注入接线 + 条文触发词对齐', () => {
    expect(wrappingLayersToken(0)).toBe('chanhu_none');
    expect(wrappingLayersToken(1)).toBe('chanhu_layers_1');
    expect(wrappingLayersToken(2)).toBe('chanhu_layers_2');
    expect(wrappingLayersToken(3)).toBe('chanhu_layers_3plus');
    expect(wrappingLayersToken(9)).toBe('chanhu_layers_3plus');
    // yin/index.ts 注入接线
    const yinSrc = readFileSync('src/engine/fengshui/yin/index.ts', 'utf-8');
    expect(yinSrc.includes('countWrappingLayers(mainVeinForTokens.pathFull ?? mainVeinForTokens.path, dem)')).toBe(true);
    expect(yinSrc.includes('wrappingLayersToken(wrap.layers)')).toBe(true);
    // HNL_001 触发词与 token 对齐（缠护≥2 重触发挥手加分）
    expect(hanlongJingPassages[0].rule?.condition).toMatchObject({ keywords: ['chanhu_layers_2', 'chanhu_layers_3plus'] });
  });
});
