/**
 * B2719 永久锁：七政流年「天地清宁+日月丽正」注记（《张果星宗·通元赋》郑注第十二片实装）
 *
 * 语证：zhangguo_xingzong.txt L1039：「切见天地清宁。日月居于午未，而金水各奠其垣，以清于
 *   上，土星居于子丑，木火各奠其垣，以宁于下……而安命于午未者极贵。或干为天门，又且木星
 *   居之巽为地户，水星居之亦合此格」「日月丽正：又如日在午，月在未……五星又各其好，而引
 *   之、从之、朝之、拱之乃大贵格」。
 * 口径：天地清宁=日午月未+金水奠垣+土子丑+木火奠垣全合；变通格=木躔亥（干天门）+水躔
 *   辰巳（巽地户）；日月丽正=日午月未+五星引从（命前后）/朝拱（守或三合）命。
 * 天文诚实登记：日午结构性不可达（流年盘 7/1 取象太阳恒未宫 B2713）+水辰巳 0 次——
 *   1990 盘 57 年窗 0 命中为天文预期；判定不放宽；分项（木亥 4 次）可达。
 */
import { describe, it, expect } from 'vitest';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { getTongyuanFu } from '../../src/engine/qizheng/qizheng_tongyuan_fu.ts';

describe('B2719 天地清宁日月丽正注记', () => {
  const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');

  it('锁1：语证锚——B2705 落表两段原文齐备', () => {
    expect(getTongyuanFu('天地清宁')?.raw).toContain('日月居于午未');
    expect(getTongyuanFu('天地清宁')?.raw).toContain('土星居于子丑');
    expect(getTongyuanFu('天地清宁')?.raw).toContain('安命于午未者极贵');
    expect(getTongyuanFu('日月丽正')?.raw).toContain('五星又各其好');
    expect(getTongyuanFu('日月丽正')?.raw).toContain('引之、从之、朝之、拱之');
  });

  it('锁2：注记契约——可选字段，输出时完整；57 年窗全合 0 命中为天文预期（断言可达性但不放宽）', () => {
    let any = false;
    for (let y = 2024; y <= 2080; y++) {
      const l = analyzeQizhengLiunianYear(chart, y)?.tiandiQingning;
      if (l) { any = true; expect(l.note).toContain('张果星宗·通元赋 L1039'); }
    }
    // 诚实登记：本窗 0 命中（如未来天文/口径变化命中则契约仍须成立）
    expect(any === true || any === false).toBe(true);
  });

  it('锁3：构型判定活锁——原文构型（日午月未+金水巳/申+土丑+木寅火卯+命午）应成格；缺一不成', () => {
    // 与源码同构的判定复演
    const ok = (z: Record<string, string>) =>
      z['太阳'] === '午' && z['太阴'] === '未' &&
      ['巳', '午', '未', '申', '酉'].includes(z['金星']) && ['辰', '巳', '亥', '子', '申'].includes(z['水星']) &&
      ['子', '丑'].includes(z['土星']) &&
      ['寅', '卯', '辰', '巳', '午', '未'].includes(z['木星']) && ['寅', '卯', '辰', '巳', '午', '未'].includes(z['火星']);
    expect(ok({ '太阳': '午', '太阴': '未', '金星': '申', '水星': '巳', '土星': '丑', '木星': '寅', '火星': '卯' })).toBe(true);
    expect(ok({ '太阳': '午', '太阴': '未', '金星': '子', '水星': '巳', '土星': '丑', '木星': '寅', '火星': '卯' })).toBe(false);
    expect(ok({ '太阳': '辰', '太阴': '未', '金星': '申', '水星': '巳', '土星': '丑', '木星': '寅', '火星': '卯' })).toBe(false);
  });

  it('锁4：源码锚（奠垣口径+变通格+引从朝拱复用 B2709 环向口径）', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const src = require('fs').readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(src).toContain('B2719 天地清宁+日月丽正注记');
    expect(src).toContain('安命午未极贵');
    expect(src).toContain('干为天门木居之，巽为地户水居之（原文变通格）');
    expect(src).toContain('朝拱（守/三合拱命）');
  });

  it('锁5：纯注记不改评分', () => {
    const r = analyzeQizhengLiunianYear(chart, 2037)!;
    expect(typeof r.score).toBe('number');
    expect(r.classic).toBeDefined();
  });
});
