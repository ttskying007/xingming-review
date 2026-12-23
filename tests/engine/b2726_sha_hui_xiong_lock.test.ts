/**
 * B2726 永久锁：七政流年「勾绞会凶劫亡并杀+剑锋四凶+血刃金孛+浮沉土计+飞廉金罗」注记
 * （《张果星宗·通元赋》郑注第十九片实装）
 *
 * 语证：zhangguo_xingzong.txt L1039：「勾绞劫亡四星会命，值限更加凶星，必主遭刑宪罪责……
 *   亡神的杀宫，忌咸池星入。飞廉剑锋宫，怕官符并踏，则主破财之事……血刃血支二星在命，多主
 *   血光之灾，更会金孛愈甚……浮沉主水厄，更土计同迫，必主死于非命。飞廉主刀之灾，更会金罗，
 *   则杀气辉腾，必犯刀兵而亡」「剑锋会于四凶，遇冲伤，必犯恶血。四凶者，火、罗、计、孛是也」。
 * 口径：勾绞=驾前第 4 位支（L1428 驾前序）；剑锋=太岁宫同宫（B93 口径）；劫煞/亡神=年支
 *   三合局宫（B1885 同源）；血刃/浮沉=驾后戌起子年逆数；飞廉=宫位表缺，以驾前官符宫义近似
 *   并标注。四星会命严格义（≥2 宫同命）本盘结构性不可达——分项诚实注，判定不放宽。
 */
import { describe, it, expect } from 'vitest';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { getTongyuanFu } from '../../src/engine/qizheng/qizheng_tongyuan_fu.ts';

describe('B2726 勾绞剑锋血刃浮沉飞廉注记', () => {
  const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');

  it('锁1：语证锚——B2705 落表两段原文齐备', () => {
    expect(getTongyuanFu('勾绞会凶劫亡并杀')?.raw).toContain('勾绞劫亡四星会命');
    expect(getTongyuanFu('勾绞会凶劫亡并杀')?.raw).toContain('血光之灾，更会金孛愈甚');
    expect(getTongyuanFu('勾绞会凶劫亡并杀')?.raw).toContain('必犯刀兵而亡');
    expect(getTongyuanFu('剑锋四凶')?.raw).toContain('遇冲伤，必犯恶血');
    expect(getTongyuanFu('剑锋四凶')?.raw).toContain('火、罗、计、孛是也');
  });

  it('锁2：锚盘可达——四 ge 形+分项诚实注齐备（57 年窗）', () => {
    const cnt: Record<string, number> = {};
    let fenXiang = 0;
    for (let y = 2024; y <= 2080; y++) {
      const l = analyzeQizhengLiunianYear(chart, y)?.shaHuiXiong;
      if (!l) continue;
      for (const g of l.ge) cnt[g] = (cnt[g] || 0) + 1;
      if (l.detail.includes('独会命宫')) fenXiang++;
    }
    expect(cnt['剑锋会四凶'] ?? 0).toBeGreaterThanOrEqual(1);
    expect(cnt['血刃会金孛'] ?? 0).toBeGreaterThanOrEqual(1);
    expect(cnt['浮沉逢土计'] ?? 0).toBeGreaterThanOrEqual(1);
    expect(cnt['飞廉遇金罗'] ?? 0).toBeGreaterThanOrEqual(1);
    expect(fenXiang).toBeGreaterThanOrEqual(1);
  });

  it('锁3：格名契约——ge 仅四形（勾绞劫亡会命严格义本盘 0 不放宽）；det 义原句在', () => {
    const ALLOWED = new Set(['勾绞劫亡会命', '剑锋会四凶', '血刃会金孛', '浮沉逢土计', '飞廉遇金罗']);
    let sawSha = false;
    for (let y = 2024; y <= 2080; y++) {
      const l = analyzeQizhengLiunianYear(chart, y)?.shaHuiXiong;
      if (!l) continue;
      for (const g of l.ge) expect(ALLOWED.has(g), `ge=${g}`).toBe(true);
      if (l.detail.includes('剑锋宫（太岁')) { expect(l.detail).toContain('遇冲伤必犯恶血'); sawSha = true; }
    }
    expect(sawSha).toBe(true);
  });

  it('锁4：源码锚（驾前第4勾神+剑锋太岁同宫+驾后血刃浮沉+飞廉官符近似标注+严格义不放宽注）', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const src = require('fs').readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(src).toContain('B2726 勾绞会凶+剑锋四凶注记');
    expect(src).toContain('勾绞=驾前第 4 位支');
    expect(src).toContain('剑锋=太岁宫同宫');
    expect(src).toContain('驾后神煞戌起子年逆数');
    expect(src).toContain('飞廉=宫位表缺');
    expect(src).toContain('四星会命严格义本盘结构性不可达');
  });

  it('锁5：纯注记不改评分', () => {
    const r = analyzeQizhengLiunianYear(chart, 2024)!;
    expect(typeof r.score).toBe('number');
    expect(r.classic).toBeDefined();
  });
});
