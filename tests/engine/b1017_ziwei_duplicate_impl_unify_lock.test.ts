/**
 * B1017 永久测试：紫微重复实现处置（B1015/B1016 方法平移至紫微域）
 *
 * 扫描结果（紫微域 9 组重复函数名）与处置：
 *   | 组 | 判定 | 处置 |
 *   |---|---|---|
 *   | `getStarBrightnessScore`（dayun_enhanced ↔ dayun_report） | **逐字相同**且**进入评分** ⇒ 未来单侧改动即真分叉 | **归一**（report 唯一实现，enhanced 引用） |
 *   | `getStarBrightness`（taiwei_readings ↔ yuchan_readings） | **逐字相同**（仅引号风格） | **归一**（`ziwei_stars.getStarBrightnessAt`，两读物引用） |
 *   | `getLiunianGanZhi`（dayun_report ↔ ziwei_transit） | **同名异义**（前者虚岁推干支、后者干支→索引） | 登记（非缺陷，命名易混） |
 *   | `findStarPalace` / `findStarPalaceIndex` / `getPalaceByName` / `hasStarInMingSanfang` / `hasStarInPalace` / `palaceHasSha` | 待核（本批未展开） | 登记 |
 *
 * 本测试对两处「归一」做**逐值等价证明**（全星 × 12 宫），确保重构无行为变更。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  BRIGHTNESS_TABLE, BRIGHTNESS_SCORES, getStarBrightnessAt,
} from '../../src/engine/ziwei/ziwei_stars.ts';
import { getStarBrightnessScore } from '../../src/engine/ziwei/ziwei_dayun_report.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

/** 旧实现（readings 私有版）——用于等价性证明 */
function legacyStarBrightness(
  chart: { palaces: Array<{ mainStars?: string[]; auxStars?: string[]; shaStars?: string[] }> },
  starName: string,
): string {
  for (let i = 0; i < 12; i++) {
    const p = chart.palaces[i];
    if ([...(p.mainStars ?? []), ...(p.auxStars ?? []), ...(p.shaStars ?? [])].includes(starName)) {
      return BRIGHTNESS_TABLE[starName]?.[i] ?? '平';
    }
  }
  return '平';
}

describe('B1017 紫微重复实现处置', () => {
  it('亮度得分唯一实现（enhanced 无副本 + 引用；评分链不变）', () => {
    const enhanced = read('src/engine/ziwei/ziwei_dayun_enhanced.ts');
    const report = read('src/engine/ziwei/ziwei_dayun_report.ts');
    expect(enhanced).not.toContain('function getStarBrightnessScore');
    expect(report).toContain('export function getStarBrightnessScore');
    expect(enhanced).toContain('getStarBrightnessScore, // B1017：亮度得分唯一实现');
  });

  it('亮度取宫唯一实现（两读物无副本，改用 ziwei_stars）', () => {
    for (const f of ['ziwei_taiwei_readings', 'ziwei_yuchan_readings']) {
      const s = read(`src/engine/ziwei/${f}.ts`);
      expect(s, `${f} 不得自带实现`).not.toContain('function getStarBrightness(');
      expect(s, `${f} 应改用共享实现`).toContain('getStarBrightnessAt');
      expect(s, `${f} 应导入共享实现`).toContain("from './ziwei_stars.ts'");
      expect(s, `${f} 不得残留旧调用`).not.toContain('getStarBrightness(chart');
    }
    const stars = read('src/engine/ziwei/ziwei_stars.ts');
    expect(stars).toContain('export function getStarBrightnessAt');
  });

  it('等价性证明：getStarBrightnessAt ≡ 旧实现（全星 × 12 宫，含缺省/缺表情形）', () => {
    const stars = Object.keys(BRIGHTNESS_TABLE);
    expect(stars.length).toBeGreaterThan(10);
    for (const star of stars) {
      for (let i = 0; i < 12; i++) {
        // 构造「该星仅在 i 宫」的盘
        const chart = { palaces: Array.from({ length: 12 }, (_, k) => ({ mainStars: k === i ? [star] : [] })) };
        expect(getStarBrightnessAt(chart, star), `${star}@${i}`).toBe(legacyStarBrightness(chart, star));
      }
    }
    // 未在盘中的星 → '平'
    const empty = { palaces: Array.from({ length: 12 }, () => ({ mainStars: [] })) };
    expect(getStarBrightnessAt(empty, '紫微')).toBe('平');
    // 表中无该星但盘中有 → '平'（回退语义）
    const odd = { palaces: Array.from({ length: 12 }, (_, k) => ({ mainStars: k === 3 ? ['未知星'] : [] })) };
    expect(getStarBrightnessAt(odd, '未知星')).toBe('平');
  });

  it('亮度得分与亮度表一致：score(star@i) = BRIGHTNESS_SCORES[level]', () => {
    for (const [star, row] of Object.entries(BRIGHTNESS_TABLE)) {
      for (let i = 0; i < 12; i++) {
        const level = row[i] || '平';
        const expectScore = BRIGHTNESS_SCORES[level] ?? 0;
        expect(getStarBrightnessScore(star, i), `${star}@${i}(${level})`).toBe(expectScore);
      }
    }
    // 缺表回退 0
    expect(getStarBrightnessScore('未知星', 0)).toBe(0);
  });

  it('同名异义登记：ziwei_transit.getLiunianGanZhi 语义不同于 dayun_report 版本', () => {
    const transit = read('src/engine/ziwei/ziwei_transit.ts');
    const report = read('src/engine/ziwei/ziwei_dayun_report.ts');
    expect(transit).toContain('function getLiunianGanZhi(gan: string, zhi: string)');
    expect(report).toContain('export function getLiunianGanZhi(birthYearGan: string, birthYearZhi: string, age: number)');
  });
});
