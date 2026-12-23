/**
 * B1916 锁：DEM 双源融合「相关源族短路」（B1914 日志归因修复）
 *
 * 背景：0929 /api/dem/elevation 风暴（40+/min 持续数小时，2027 次/3.5h）
 * 归因 = demSource 默认 'auto' → useYinAnalysis fuse:true →
 * 竞速链 [copernicus-gl30, terrarium, open-meteo] 的 FUSE_WAIT_MS(5s)
 * 收集窗口内 open-meteo 全网格批次链（100 点/批 ×N 批）照常出站。
 * 但 copernicus-gl30 与 open-meteo 同属 CORRELATED_SOURCE_PAIRS
 * （Copernicus GLO-30/GLO-90 同族误差强相关）——fuseDEMGrids 必然
 * 拒绝融合返回 primary：整条 open-meteo 批次链出站纯属空转。
 *
 * 修复：fuseFutileForChain(names)——链内存在任一相关源对即判定
 * fuse 收集空转 → fuseCollect=false → 跳过 5s 等待窗口。
 * auto/highres 链 [copernicus-gl30, terrarium, open-meteo] 含
 * (copernicus-gl30, open-meteo) 对 → 短路生效，出站量与延迟双降。
 * terrarium 主链（standard 源序）不含相关对 → fuse 行为不变。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fuseDEMGrids, fuseFutileForChain } from '../../src/engine/fengshui/dem_client.ts';

const src = readFileSync('src/engine/fengshui/dem_client.ts', 'utf-8');
const useYin = readFileSync('src/components/panels/yin/useYinAnalysis.ts', 'utf-8');

describe('B1916 相关源族短路锁', () => {
  it('1.1 fuseFutileForChain：auto/highres 链（copernicus+open-meteo 同链）→ true', () => {
    expect(fuseFutileForChain(['copernicus-gl30', 'terrarium', 'open-meteo'])).toBe(true);
    expect(fuseFutileForChain(['open-meteo', 'copernicus-gl30'])).toBe(true); // 顺序无关
  });

  it('1.2 standard 链（terrarium+open-meteo 非相关）与单源 → false（fuse 行为不变）', () => {
    expect(fuseFutileForChain(['terrarium', 'open-meteo'])).toBe(false);
    expect(fuseFutileForChain(['copernicus-gl30'])).toBe(false);
    expect(fuseFutileForChain([])).toBe(false);
  });

  it('1.3 fuseDEMGrids 融合拒绝防御仍在（双保险）', () => {
    expect(src).toContain("['copernicus-gl30', 'open-meteo']");
    expect(src).toContain('return primary'); // 相关源族直接返回主源
  });

  it('2.1 短路接线：fuseCollect = fuseEligible && !fuseFutileForChain(...)，等待窗口由 fuseCollect 门控', () => {
    expect(src).toContain('fuseFutileForChain(sources.map(s => s.name))');
    expect(src).toContain('if (fuseCollect) {');
    // 旧门控不再直接控制等待窗口
    expect(src).not.toContain('if (fuseEligible) {');
  });

  it('2.2 fuse 门控口径不变：仅 auto/highres 开融合（demSource 默认 auto）', () => {
    expect(useYin).toContain("fuse: demSource === 'auto' || demSource === 'highres'");
  });

  it('2.3 open-meteo 批次链有界性锁仍在（429/5xx 熔断降级）', () => {
    expect(src).toContain('const OPEN_METEO_BATCH_SIZE = 100');
    expect(src).toContain('rateLimited');
    expect(src).toContain('giveUp5xx');
  });

  it('2.4 FUSE_WAIT_MS 常量仍在（非相关链保留 5s 收集窗口）', () => {
    expect(src).toContain('const FUSE_WAIT_MS = 5000');
  });
});
