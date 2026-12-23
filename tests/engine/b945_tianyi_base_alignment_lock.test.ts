/**
 * B945 永久测试：天乙贵人 基准对齐（B640 三面一致）
 *
 * 审计（B944 同类续查 + 全星种扫描探针）：天乙贵人在三面的基准曾不一致——
 *   - 柱层（calculatePillarShensha）：`getTianyi(dayGan) + getTianyi(yearGan)`（**日干+年干**）
 *   - lib j001：**声明** base '日干·年干'，但 method 实为 `ganmap:tianyi:daygan`（**仅日干**）
 *     → 声明与实现不符（探针实测：柱层有而计分无 156 次）
 *   - 宫层（calculatePalaceShensha，B926 补建）：按当时 lib 实现取**仅日干**
 *     → 修 lib 后变成「计分有而宫层无 156 次」。
 *
 * 修复（三面统一为**双基准**「年干或日干」）：
 *   1. lib j001 → method `ganmap:tianyi:both`，base 统一为 '年干·日干'
 *   2. 宫层 → 日干或年干
 *   3. 柱层本即双基准（不变）
 *
 * 语料依据：《三命通会·论天乙贵人》歌诀「甲戊庚牛羊…」表体三面一致；基准无排他明文，
 * 依 B640 内部一致性收敛（双基准为单基准超集，不减少既有命中）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  calculatePillarShensha,
  calculatePalaceShensha,
} from '../../src/engine/bazi/bazi_engine.ts';
import { calcShensha } from '../../src/engine/bazi/shensha_calc.ts';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { TIANGAN, BRANCHES } from '../../src/engine/constants.ts';

const POSITIONS = ['年柱', '月柱', '日柱', '时柱'] as const;
const STAR = '天乙贵人';

describe('B945 天乙贵人 基准对齐', () => {
  it('lib j001 声明与实现一致（年干·日干 / :both）', () => {
    const def = SHENSHA_LIB.find((d) => d.id === 'j001')!;
    expect(def.name).toBe(STAR);
    expect(def.base).toBe('年干·日干');
    expect(def.method).toBe('ganmap:tianyi:both');
  });

  it('宫层实现为双基准（源码锁）', () => {
    const src = readFileSync(new URL('../../src/engine/bazi/bazi_engine.ts', import.meta.url), 'utf8');
    expect(src).toContain('(tianyiMap[dayGan] ?? []).includes(palaceZhi) || (tianyiMap[yearGan] ?? []).includes(palaceZhi)');
  });

  it('三面全等对拍：10 年干 × 10 日干 × 12 支（柱层 ⇔ 宫层 ⇔ 计分库）', () => {
    let checked = 0;
    for (let yi = 0; yi < 10; yi++) {
      for (let di = 0; di < 10; di++) {
        const yearGan = TIANGAN[yi];
        const dayGan = TIANGAN[di];
        const yearZhi = BRANCHES[yi];
        const dayZhi = BRANCHES[di];
        for (let k = 0; k < 12; k++) {
          const zhi = BRANCHES[k];
          const pillarHit = calculatePillarShensha(zhi, yearZhi, dayZhi, dayGan, yearGan, '辰').includes(STAR);
          const palaceHit = calculatePalaceShensha(zhi, yearZhi, dayZhi, dayGan, yearGan, '辰', '戌').includes(STAR);
          const libHit = calcShensha({
            yearGan, yearZhi, monthGan: '甲', monthZhi: zhi,
            dayGan, dayZhi, hourGan: '甲', hourZhi: '戌',
          }).some((r) => r.name === STAR && r.trigger.includes('月柱'));
          expect(pillarHit, `柱层 ⇔ 宫层 不一致(${yearGan}/${dayGan}/${zhi})`).toBe(palaceHit);
          expect(libHit, `计分 ⇔ 宫层 不一致(${yearGan}/${dayGan}/${zhi})`).toBe(palaceHit);
          checked += 2;
        }
      }
    }
    expect(checked).toBe(10 * 10 * 12 * 2);
    void POSITIONS;
  });

  it('语料表体锚：甲戊庚见丑未、乙己见子申、丙丁见亥酉、壬癸见卯巳、辛见午寅', () => {
    const expectTable: Record<string, string[]> = {
      甲: ['丑', '未'], 戊: ['丑', '未'], 庚: ['丑', '未'],
      乙: ['子', '申'], 己: ['子', '申'], 丙: ['亥', '酉'], 丁: ['亥', '酉'],
      壬: ['卯', '巳'], 癸: ['卯', '巳'], 辛: ['午', '寅'],
    };
    for (const [gan, zhis] of Object.entries(expectTable)) {
      for (const zhi of zhis) {
        const hits = calcShensha({
          yearGan: gan, yearZhi: '辰', monthGan: '甲', monthZhi: zhi,
          dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: '戌',
        });
        expect(hits.some((r) => r.name === STAR && r.trigger.includes('月柱')), `${gan}见${zhi} 应命中`).toBe(true);
      }
    }
  });
});
