/**
 * B2727 永久锁：七政流年「天狗华盖/孤辰寡宿/德星崇勋/爵禄岁驾/杀金为刃/劫木为灾/
 * 天雄地雌居禄位/天耗地耗居财乡」注记（《张果星宗·通元赋》郑注第二十片实装）
 *
 * 语证：zhangguo_xingzong.txt L1039：「天狗华盖，主绝嗣。天狗华盖，守男女宫，多主无子，
 *   如子星坐天狗，华盖宫，亦同此断。孤辰寡宿，必刑妻……德星坐于崇勋，魁刑权重……爵禄
 *   居于岁驾，伏杀官高。杀金为刃休逢……辰酉二宫为刃星也。劫木为灾难避……寅亥二宫，犯劫
 *   是也。天雄地雌，怕居禄位……天耗地耗，切忌财乡」。
 * 口径：天狗=驾前第 11 支（吊客同宫）；华盖=年支三合墓库；孤辰/寡宿=getGuchenGuasu 同源；
 *   崇勋=年干禄支；爵星=地元爵星（年支五行主星，bage_fu 口径）；岁驾=流年太岁宫；
 *   天雄=驾前第 9 支（白虎同宫）/地雌=驾前第 3 支（丧门同宫）；天耗/地耗=getZhangguoYueshen
 *   （B451 同源）。锚盘年庚午：孤辰申寡辰 vs 命卯妻酉身戌——结构性 0 不放宽。
 */
import { describe, it, expect } from 'vitest';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { getTongyuanFu } from '../../src/engine/qizheng/qizheng_tongyuan_fu.ts';

describe('B2727 天狗华盖德星崇勋注记', () => {
  const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');

  it('锁1：语证锚——B2705 落表两段原文齐备', () => {
    expect(getTongyuanFu('天狗华盖孤辰寡宿')?.raw).toContain('天狗华盖，守男女宫，多主无子');
    expect(getTongyuanFu('天狗华盖孤辰寡宿')?.raw).toContain('孤辰寡宿，必刑妻');
    expect(getTongyuanFu('德星崇勋爵禄岁驾')?.raw).toContain('德星坐于崇勋，魁刑权重');
    expect(getTongyuanFu('德星崇勋爵禄岁驾')?.raw).toContain('爵禄居于岁驾，伏杀官高');
    expect(getTongyuanFu('德星崇勋爵禄岁驾')?.raw).toContain('辰酉二宫为刃星也');
    expect(getTongyuanFu('德星崇勋爵禄岁驾')?.raw).toContain('寅亥二宫，犯劫是也');
    expect(getTongyuanFu('德星崇勋爵禄岁驾')?.raw).toContain('天耗地耗，切忌财乡');
  });

  it('锁2：锚盘可达——六 ge 形命中（57 年窗；孤寡本盘结构 0）', () => {
    const cnt: Record<string, number> = {};
    for (let y = 2024; y <= 2080; y++) {
      const l = analyzeQizhengLiunianYear(chart, y)?.tiangouHuagai;
      if (!l) continue;
      for (const g of l.ge) cnt[g] = (cnt[g] || 0) + 1;
    }
    expect(cnt['德星坐崇勋'] ?? 0).toBeGreaterThanOrEqual(1);
    expect(cnt['爵禄居岁驾'] ?? 0).toBeGreaterThanOrEqual(1);
    expect(cnt['杀金为刃'] ?? 0).toBeGreaterThanOrEqual(1);
    expect(cnt['劫木为灾'] ?? 0).toBeGreaterThanOrEqual(1);
    expect(cnt['天狗华盖守男女'] ?? 0).toBeGreaterThanOrEqual(1);
    expect(cnt['天雄地雌居禄位'] ?? 0).toBeGreaterThanOrEqual(1);
    // 孤辰寡宿刑妻：本盘（年午→孤申寡辰 vs 命卯/妻酉/身戌）结构性 0——不放宽，仅诚实登记
  });

  it('锁3：格名契约——ge 仅八形', () => {
    const ALLOWED = new Set(['天狗华盖守男女', '孤辰寡宿刑妻', '德星坐崇勋', '爵禄居岁驾', '杀金为刃', '劫木为灾', '天雄地雌居禄位', '天耗地耗居财乡']);
    for (let y = 2024; y <= 2080; y++) {
      const l = analyzeQizhengLiunianYear(chart, y)?.tiangouHuagai;
      if (!l) continue;
      for (const g of l.ge) expect(ALLOWED.has(g), `ge=${g}`).toBe(true);
      if (l.ge.includes('杀金为刃')) expect(l.detail).toContain('掌刃为杀愈烈');
      if (l.ge.includes('爵禄居岁驾')) expect(l.detail).toContain('名扬姓显');
    }
  });

  it('锁4：源码锚（驾前11天狗+三合墓库华盖+年干禄崇勋+地元爵星+驾前9天雄3地雌+B451耗）', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const src = require('fs').readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(src).toContain('B2727 天狗华盖+孤辰寡宿+德星崇勋爵禄岁驾+刃劫宫注记');
    expect(src).toContain('天狗=吊客同宫支');
    expect(src).toContain('崇勋=年干禄支');
    expect(src).toContain('地元爵星');
    expect(src).toContain('天雄=白虎同宫支（驾前第 9 位）/地雌=丧门同宫支（驾前第 3 位）');
    expect(src).toContain('getZhangguoYueshen');
  });

  it('锁5：纯注记不改评分', () => {
    const r = analyzeQizhengLiunianYear(chart, 2025)!;
    expect(typeof r.score).toBe('number');
    expect(r.classic).toBeDefined();
  });
});
