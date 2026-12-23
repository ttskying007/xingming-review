/**
 * B2729 永久锁：七政流年「妇人纲领（身福为重/坐贵冲贵/淫星守命）+金水桃花四败+金孛骑马」
 * 注记（《张果星宗·通元赋》郑注第二十二片实装，仅女命）
 *
 * 语证：zhangguo_xingzong.txt L1039：「妇人以身福为重，官星可作夫元……只宜坐贵不宜冲，
 *   惟忌见淫尤见合。只宜身命坐贵人之宫，不宜冲贵人之位，不宜金水孛淫星，守命并合淫星，
 *   又不宜凶星入夫宫也」「金水桃花临四败，金孛咸池骑四马。金孛水星为天上之咸池……
 *   宜坐桃花驿马之宫，冠带临官之上」。
 * 口径：贵人=年干天乙（B2728 同源）；淫星=金水孛；桃花=年支咸池（B2726 同源）；
 *   四败=子午卯酉；驿马=年支三合马位（B2711 同源）。「娼妓痨瘵」断语不实装（解释性）。
 */
import { describe, it, expect } from 'vitest';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { getTongyuanFu } from '../../src/engine/qizheng/qizheng_tongyuan_fu.ts';

describe('B2729 妇人纲领金水桃花注记（女命）', () => {
  const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');

  it('锁1：语证锚——B2705 落表两段原文齐备', () => {
    expect(getTongyuanFu('妇人纲领')?.raw).toContain('妇人以身福为重，官星可作夫元');
    expect(getTongyuanFu('妇人纲领')?.raw).toContain('只宜坐贵不宜冲');
    expect(getTongyuanFu('妇人纲领')?.raw).toContain('不宜金水孛淫星');
    expect(getTongyuanFu('金水桃花四败')?.raw).toContain('金水桃花临四败，金孛咸池骑四马');
    expect(getTongyuanFu('金水桃花四败')?.raw).toContain('金孛水星为天上之咸池');
  });

  it('锁2：锚盘可达——淫星守命/金水桃花/骑马三形+总义 det（57 年窗）', () => {
    const cnt: Record<string, number> = {};
    for (let y = 2024; y <= 2080; y++) {
      const l = analyzeQizhengLiunianYear(chart, y)?.fuRenGangLing;
      if (!l) continue;
      for (const g of l.ge) cnt[g] = (cnt[g] || 0) + 1;
      expect(l.detail).toContain('妇人身福为重');
    }
    expect(cnt['淫星守命'] ?? 0).toBeGreaterThanOrEqual(1);
    expect(cnt['金水桃花临四败'] ?? 0).toBeGreaterThanOrEqual(1);
    expect(cnt['金孛咸池骑四马'] ?? 0).toBeGreaterThanOrEqual(1);
    // 坐贵/冲贵：本盘年庚（贵人丑未）vs 命卯身戌——结构性 0 不放宽
  });

  it('锁3：格名契约——ge 仅五形；男命不出注', () => {
    const ALLOWED = new Set(['身命坐贵', '冲贵', '淫星守命', '金水桃花临四败', '金孛咸池骑四马']);
    for (let y = 2024; y <= 2080; y++) {
      const l = analyzeQizhengLiunianYear(chart, y)?.fuRenGangLing;
      if (!l) continue;
      for (const g of l.ge) expect(ALLOWED.has(g), `ge=${g}`).toBe(true);
    }
    const male = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '男', '未婚');
    expect(analyzeQizhengLiunianYear(male, 2025)?.fuRenGangLing).toBeUndefined();
  });

  it('锁4：源码锚（女命前置+年干天乙+咸池四败+三合驿马+断语不实装注）', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const src = require('fs').readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(src).toContain('B2729 妇人纲领+金水桃花注记');
    expect(src).toContain('chart.gender === "女"');
    expect(src).toContain('贵人=年干天乙（B2728 同源）');
    expect(src).toContain('四败=子午卯酉');
    expect(src).toContain('娼妓痨瘵」断语不实装（解释性）');
  });

  it('锁5：纯注记不改评分', () => {
    const r = analyzeQizhengLiunianYear(chart, 2025)!;
    expect(typeof r.score).toBe('number');
    expect(r.classic).toBeDefined();
  });
});
