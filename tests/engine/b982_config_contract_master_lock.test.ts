/**
 * B982 永久测试：三系**配置契约总锁**（每个开关要么有消费方、要么已登记遗留）
 *
 * 背景（B949–B981 配置门控专项收口）：逐批核过全部配置开关后，本测试把**契约**固化 ——
 * 任何新开关若「写而不读」且未登记，即失败；反之，已登记的遗留字段若被**悄悄接线**
 * （或登记注记被删），同样失败。
 *
 * 三系开关清单（截至 B982）：
 *   · `SystemVersionConfig`：`sourceEdition`（**标注字段·类型单值**：仅作版本展示，无计算语义）、
 *     `siyuAlgorithm` ✓、`mansionSystem` ✓、`dayNightPrecision` ✓（B958 接线）、
 *     `useTrueSolarTime` ✓、`isRectifiedRebuild` ✓、`limitMode` ✓（B964 记录）、`ziweiMode` ✓、
 *     `ziqi/yuebo/rahu/ketuAlgorithm`（**休眠扩展点** B959：已接通，但无处设置）
 *   · `ZiweiModeConfig`：`useFlyingStar/usePalaceFlying/usePalaceTransform/useZiHua/usePatterns/
 *     useSanFangSiZheng/useJiazhao/sihuaLayers/leapMonthStrategy/scoringWeights` ✓、
 *     `useBrightness`（**已登记遗留** B974：亮度实际由 `scoringWeights.brightness` 控制）
 *   · 紫微 `sihuaVersion` ✓（B949：三版四化表全链版本感知）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

function allSources(dir: string, acc: string[] = []): string[] {
  for (const e of readdirSync(join(ROOT, dir))) {
    const rel = `${dir}/${e}`;
    if (statSync(join(ROOT, rel)).isDirectory()) allSources(rel, acc);
    else if (/\.tsx?$/.test(e)) acc.push(rel);
  }
  return acc;
}
const SOURCES = allSources('src');

/** 字段在「声明文件之外」的消费点数（`.field` 形态） */
function consumers(field: string, declFile: string): number {
  let n = 0;
  const re = new RegExp('\\.' + field + '\\b', 'g');
  for (const f of SOURCES) {
    if (f === declFile) continue;
    n += (read(f).match(re) ?? []).length;
  }
  return n;
}

describe('B982 三系配置契约总锁', () => {
  it('SystemVersionConfig：除标注字段外均有消费方', () => {
    const decl = 'src/engine/types.ts';
    for (const f of ['siyuAlgorithm', 'mansionSystem', 'dayNightPrecision', 'useTrueSolarTime',
      'isRectifiedRebuild', 'limitMode', 'ziweiMode',
      'ziqiAlgorithm', 'yueboAlgorithm', 'rahuAlgorithm', 'ketuAlgorithm']) {
      expect(consumers(f, decl), `${f} 应有消费方`).toBeGreaterThan(0);
    }
    // sourceEdition 为**标注字段**（类型单值，仅版本展示）
    const types = read(decl);
    expect(types).toContain('export type SourceEditionVal = "XMSY_V1_GUJI";');
    expect(consumers('sourceEdition', decl)).toBeGreaterThan(0); // 展示链路（meta/header）消费
  });

  it('ZiweiModeConfig：功能标志均有消费方；useBrightness 为已登记遗留', () => {
    const decl = 'src/engine/ziwei/ziwei_mode_config.ts';
    for (const f of ['useFlyingStar', 'usePalaceFlying', 'usePalaceTransform', 'useZiHua',
      'sihuaLayers', 'leapMonthStrategy', 'scoringWeights']) {
      expect(consumers(f, decl), `${f} 应有消费方`).toBeGreaterThan(0);
    }
    // B4473：useJiazhao / useSanFangSiZheng 已废弃门控（论证无条件产出，计分走 scoringWeights）
    expect(consumers('useJiazhao', decl), 'useJiazhao 已废弃应无消费方').toBe(0);
    expect(consumers('useSanFangSiZheng', decl), 'useSanFangSiZheng 已废弃应无消费方').toBe(0);
    expect(read(decl)).toContain('B4473 登记：已废弃门控');
    // B2485：usePatterns 已废弃门控（B2464 runner 格局检测无条件执行），与 useBrightness 同级登记
    expect(consumers('usePatterns', decl), 'usePatterns 已废弃应无消费方').toBe(0);
    expect(consumers('useBrightness', decl), 'useBrightness 应无消费方（已登记遗留）').toBe(0);
    expect(read(decl)).toContain('历史遗留字段，**非生效开关**');
  });

  it('紫微四化版本全链版本感知（sihuaVersion 消费方 > 0 且无硬编码取表）', () => {
    expect(consumers('sihuaVersion', 'src/engine/ziwei/ziwei_engine.ts')).toBeGreaterThan(0);
    for (const f of ['src/engine/ziwei/ziwei_dayun_enhanced.ts',
      'src/engine/ziwei/ziwei_yearly_strength.ts',
      'src/engine/ziwei/ziwei_flying_star.ts',
      'src/engine/ziwei/ziwei_engine.ts']) {
      expect(read(f).includes('= SIHUA_TABLE['), `${f} 不得硬编码北派取表`).toBe(false);
    }
  });

  it('七政/紫微侧无其它未登记配置对象（仅 mode/闰月/四化三处配置面）', () => {
    const ziweiConfigs = SOURCES.filter((f) => f.startsWith('src/engine/ziwei/'))
      .filter((f) => /export interface \w*Config\b|export const \w*CONFIG\b/.test(read(f)));
    expect(ziweiConfigs.sort()).toEqual([
      'src/engine/ziwei/ziwei_engine.ts',      // LeapMonthConfig
      'src/engine/ziwei/ziwei_mode_config.ts', // ZiweiModeConfig
    ].sort());
    const qizhengConfigs = SOURCES.filter((f) => f.startsWith('src/engine/qizheng/'))
      .filter((f) => /export interface \w*Config\b|export const \w*CONFIG\b/.test(read(f)));
    expect(qizhengConfigs).toEqual([]);
  });
});
