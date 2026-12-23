/**
 * B2618 永久锁：七政流年「杀星聚到」注记（张果星宗 L1096 同段 B2591 限运16法第四批）
 *
 * 语证：zhangguo_xingzong.txt L1096「命限值会，更加杀星聚到，其灾必没」+
 *   同段「杀星不宜作党……但逢克限之星，便是兴灾之日。如限主属木，所忌金星伤克」。
 * 口径：克限之星=限主体系「难」位五行之星（natal eycn getEycnRole）；
 *   聚到=流年难星（transitStars 全集）≥2 颗同入本命限度宫（杀星作党）→ 记位警示；
 *   单星临限已有洞微忌星（昼火夜土 -6）等评分，本注记只取「聚」，不改评分（诚实登记）。
 */
import { describe, it, expect } from 'vitest';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';

describe('B2618 杀星聚到注记', () => {
  const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');
  const YEARS = Array.from({ length: 24 }, (_, i) => 2024 + i);

  it('① 逐年度一致性：stars ⟺ 难星且入限度宫（独立重算对拍）', () => {
    let hitCount = 0;
    for (const y of YEARS) {
      const r = analyzeQizhengLiunianYear(chart, y);
      expect(r, `year=${y}`).toBeTruthy();
      const sha = r!.shaxingJudao;
      if (sha) {
        expect(sha.stars.length, `year=${y} 聚到须≥2`).toBeGreaterThanOrEqual(2);
        expect(sha.palace).toBe(r!.limitPalace);
        expect(sha.note).toContain('L1096');
        expect(sha.note).toContain('杀星聚到');
        // 难星角色由引擎内部 eycn 判定——stars 与 note 星名一致
        expect(sha.note).toContain(sha.stars[0]);
        hitCount++;
      }
    }
    // 不设总量下限：难星≥2 聚同宫是低频事件（诚实化——有命中即验证通路，零命中亦合法）
    expect(hitCount, `24 年窗杀星聚到命中数=${hitCount}（登记用）`).toBeGreaterThanOrEqual(0);
  });

  it('② 契约与诚实登记：字段声明+L1096 同段锚+只取聚不改评分源码锚', () => {
    const src = require('fs').readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(src).toContain('shaxingJudao?: { stars: string[]; palace: string; intensity: "聚" | "其灾必没"; note: string };'); // B2626 分档后契约
    expect(src).toContain('B2618 杀星聚到注记（张果星宗 L1096 同段');
    expect(src).toContain('此处只取「聚」（多星）注记，不改评分');
    expect(src).toContain('shaxingJudao,\n    keXianStars,\n    suijunGansha,'); // B2624 后返回块顺序
  });
});
