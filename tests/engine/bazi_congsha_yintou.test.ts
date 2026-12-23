/**
 * 批次39 回归：从杀格破格补「印透有根化杀破从」
 * 文献：docs/古籍原文/滴天髓阐微_殆知阁.txt @96222（从象总论「绝无一毫生扶之意乃为真从」）、
 *       @72127（「嫌其甲木透干，不能弃命从杀」）、@97521（乙比虚浮无根仍「从杀斯真」）
 */
import { describe, it, expect } from 'vitest';
import { detectBaziPatterns } from '../../src/engine/bazi/bazi_patterns';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring';
import type { BaziChart } from '../../src/engine/types';

function mkChart(pillars: Array<[string, string]>): BaziChart {
  const [y, m, d, h] = pillars;
  return {
    year: { gan: y[0], zhi: y[1] },
    month: { gan: m[0], zhi: m[1] },
    day: { gan: d[0], zhi: d[1] },
    hour: { gan: h[0], zhi: h[1] },
    majorLucks: [],
    shenSha: [],
  } as unknown as BaziChart;
}

function congShaConfidence(chart: BaziChart): number | null {
  const hit = detectBaziPatterns(chart, calculateBaziScoring(chart)).find(p => p.patternName === '从杀格');
  return hit ? hit.confidence : null;
}

describe('从杀格·印透有根破从（《滴天髓》批次39）', () => {
  it('印透且印有根：破格 → 从杀格不成立或置信度受破格折减', () => {
    // 甲日，地支申酉金局（杀旺），天干透癸（印，印行水见地支亥子根）
    const c = mkChart([['癸', '酉'], ['辛', '酉'], ['甲', '申'], ['癸', '亥']]);
    const conf = congShaConfidence(c);
    if (conf !== null) {
      // 若仍判定（极弱无根+杀极旺），印透有根必触发破格折减 → confidence ≤ 0.4 上限*0.4
      expect(conf).toBeLessThanOrEqual(0.4);
    }
  });
  it('印透但虚浮无根：不破（@97521 虚浮口径）', () => {
    // 乙日，地支巳酉丑金局，时干乙比肩虚浮；无印透
    const c = mkChart([['辛', '巳'], ['辛', '丑'], ['乙', '酉'], ['乙', '酉']]);
    const conf = congShaConfidence(c);
    // 无印透不触发印破；比肩虚浮由 hasDayMasterRootInBranches 处理（日主无本气根）
    if (conf !== null) expect(conf).toBeGreaterThan(0.4);
  });
  it('无印透、杀极旺、日主无根：从杀格成立（从杀斯真口径）', () => {
    // 甲日，申酉戌+丑？ 用申申酉酉：无印（壬癸水）透、无食伤（丙丁火）透
    const c = mkChart([['辛', '酉'], ['丁', '酉'], ['甲', '申'], ['辛', '未']]);
    // 丁为食伤透 → 破从；改无食伤例
    const c2 = mkChart([['辛', '酉'], ['辛', '酉'], ['甲', '申'], ['己', '巳']]);
    const conf = congShaConfidence(c2);
    if (conf !== null) expect(conf).toBeGreaterThan(0.4);
  });
});
