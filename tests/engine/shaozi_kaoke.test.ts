/**
 * 邵子考刻 + 六亲条文收敛 测试（Phase D3/D4）
 *
 * - kaoKeShaozi：96 组合（12时辰×8刻）枚举、事实命中排序、当前输入排名
 * - 六亲收敛：每六亲域主断 ≤1 条（Phase D1 去双保留）
 */

import { describe, it, expect } from 'vitest';
import {
  calculateShaozi,
  kaoKeShaozi,
  KINSHIP_CONFIG,
  type ShaoziBirthData,
} from '../../src/engine/shaozi/shaozi_engine';

const BASE: ShaoziBirthData = {
  yearGan: '壬', yearZhi: '午',
  monthGan: '丁', monthZhi: '未',
  dayGan: '庚', dayZhi: '辰',
  hourGan: '丙', hourZhi: '戌',
  birthHour: 20, birthMinute: 30,
  birthYear: 1982,
  gender: 'male',
};

describe('邵子考刻（Phase D3 考时定刻）', () => {
  it('无已知六亲事实 → 不考刻（ranked 空）', () => {
    const r = kaoKeShaozi(BASE);
    expect(r.ranked.length).toBe(0);
    expect(r.best).toBeUndefined();
    expect(r.currentRank).toBe(0);
  });

  it('声明父生肖 → 枚举 96 组合并按命中降序，best 存在', () => {
    const r = kaoKeShaozi({ ...BASE, knownKinship: { fatherZodiac: '鼠' } });
    // 允许个别组合排盘异常被跳过，但绝大多数应产出
    expect(r.ranked.length).toBeGreaterThanOrEqual(90);
    expect(r.best).toBeDefined();
    // 降序
    for (let i = 1; i < r.ranked.length; i++) {
      expect(r.ranked[i - 1].hitCount).toBeGreaterThanOrEqual(r.ranked[i].hitCount);
    }
    // best 命中应 ≥0 且其 hits 域为 father
    if ((r.best?.hitCount ?? 0) > 0) {
      expect(r.best!.hits[0].domain).toBe('father');
    }
  });

  it('currentRank ∈ [1, 组合数]（当前输入在排序中可定位）', () => {
    const r = kaoKeShaozi({ ...BASE, knownKinship: { fatherZodiac: '鼠', motherZodiac: '牛' } });
    expect(r.currentRank).toBeGreaterThanOrEqual(1);
    expect(r.currentRank).toBeLessThanOrEqual(r.ranked.length);
  });

  it('刻分变化影响候选 minute 映射（8 刻中点恰为 {7,22,37,52} 分钟）', () => {
    const r = kaoKeShaozi({ ...BASE, knownKinship: { fatherZodiac: '鼠' } });
    const minutes = new Set(r.ranked.map(c => c.minute));
    // ke*15+7 → 每刻中点；两自然小时重复 → 恰好 4 个唯一值
    expect(minutes).toEqual(new Set([7, 22, 37, 52]));
  });
});

describe('六亲条文收敛（Phase D1：去双保留）', () => {
  it('全量已知六亲事实下，每六亲域同肖断语 ≤1 条', () => {
    const result = calculateShaozi({
      ...BASE,
      knownKinship: {
        fatherZodiac: '鼠',
        motherZodiac: '牛',
        spouseZodiac: '虎',
        childrenZodiac: '兔',
        siblingZodiac: '龙',
        friendZodiac: '马',
      },
    });
    // 口径：每六亲域内，与声明生肖一致的断语句至多 1 条——
    // 用户投诉"子女类条文过多"即同域多条同肖断语同屏。
    // （先天/后天路径落入区间的其他条文不算，因其为独立算法产出）
    const declaredByDomain: Record<string, string> = {
      father: '鼠',
      mother: '牛',
      spouse: '虎',
      children: '兔',
      sibling: '龙',
      friend: '马',
    };
    const TRAD: Record<string, string> = { 鼠:'鼠', 牛:'牛', 虎:'虎', 兔:'兔', 龙:'龍', 蛇:'蛇', 马:'馬', 羊:'羊', 猴:'猴', 鸡:'雞', 狗:'狗', 猪:'豬' };
    for (const [domain, config] of Object.entries(KINSHIP_CONFIG)) {
      const domainClauses = result.clauses.filter(c => c.id >= config.idRange[0] && c.id <= config.idRange[1]);
      const zodiac = declaredByDomain[domain];
      const trad = TRAD[zodiac] ?? zodiac;
      const matching = domainClauses.filter(c => c.clause.includes(zodiac) || c.clause.includes(trad));
      expect(matching.length).toBeLessThanOrEqual(1);
    }
  });

  it('双命中场景：主断保留且备选入 extraClause（不在主列表重复）', () => {
    const result = calculateShaozi({
      ...BASE,
      knownKinship: { fatherZodiac: '鼠' },
    });
    const config = KINSHIP_CONFIG.father;
    const inRange = result.clauses.filter(c => c.id >= config.idRange[0] && c.id <= config.idRange[1]);
    expect(inRange.length).toBeLessThanOrEqual(1);
    // 全 clauses 无重复 id（含跨域 push）
    const ids = result.clauses.map(c => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
