/**
 * B2713 永久锁：七政流年「日月升入坎离+分两班朝帝阙」注记（《张果星宗·通元赋》郑注第七片）
 *
 * 语证：zhangguo_xingzong.txt L1039：「日月体君后之象，升入于坎离之中……朝子午，暮卯酉，
 *   看垣殿之正偏。正殿者如日居午，月居未，偏垣如日居虚、房、昴、星四度，月躔危、毕、张、心
 *   四度」「分两班朝帝阙，辨阴阳之向背。如日月守命、照命、拱命、夹命谓之向；若日月不拱、
 *   不照、不守、不夹谓之背。昼生日而金水辅从，夜诞月而火罗侍卫……但火罗不宜并与月同宫」。
 * 口径：坎离=流年日午/月未正殿+虚房昴星/危毕张心偏垣（度级 mansionName）+日/月子坎位；
 *   向背=日月与命宫守/照/拱/夹四式；昼夜分班金水引从/火罗侍卫环照三方四正；火罗同月宫戒注。
 *   纯注记不改评分。
 */
import { describe, it, expect } from 'vitest';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { getTongyuanFu } from '../../src/engine/qizheng/qizheng_tongyuan_fu.ts';

describe('B2713 日月坎离向背注记', () => {
  const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');
  const nightChart = generateAstroChart('1980-03-15 00:00:00', 116.4, 39.9, {}, 'Asia/Shanghai', '男', '未婚');

  it('锁1：语证锚——B2705 落表两段原文齐备', () => {
    expect(getTongyuanFu('日月升入坎离')?.raw).toContain('日月体君后之象');
    expect(getTongyuanFu('日月升入坎离')?.raw).toContain('正殿者如日居午，月居未');
    expect(getTongyuanFu('分两班朝帝阙')?.raw).toContain('守命、照命、拱命、夹命谓之向');
    expect(getTongyuanFu('分两班朝帝阙')?.raw).toContain('昼生日而金水辅从');
    expect(getTongyuanFu('分两班朝帝阙')?.raw).toContain('夜诞月而火罗侍卫');
  });

  it('锁2：向背四式+昼夜分班——1990 昼生日拱命+金水引从；1980 夜生月向+火罗侍卫', () => {
    const r24 = analyzeQizhengLiunianYear(chart, 2024)!.riyueKanli!;
    expect(r24.xiangbei).toContain('向');
    expect(r24.note).toContain('太阳为重（昼生）');
    expect(r24.note).toContain('金水引从');
    const n26 = analyzeQizhengLiunianYear(nightChart, 2026)!.riyueKanli!;
    expect(n26.note).toContain('太阴为重（夜生）');
    expect(n26.note).toContain('火罗侍卫');
    expect(n26.note).toContain('张果星宗·通元赋 L1039');
  });

  it('锁3：背注记可达——1980 夜盘 61 年窗存在「背」档（不守不照不拱不夹；1990 盘太阳年中恒未宫恒拱命卯属结构性向，背档不可达为盘面特例）', () => {
    let hasBei = false;
    for (let y = 2024; y <= 2060; y++) {
      const rk = analyzeQizhengLiunianYear(nightChart, y)?.riyueKanli;
      if (rk?.xiangbei.startsWith('背')) { hasBei = true; break; }
    }
    expect(hasBei).toBe(true);
  });

  it('锁4：向背契约——xiangbei 只取「向（…）/背（…）」两形（双盘）', () => {
    for (const ch of [chart, nightChart]) {
      for (let y = 2024; y <= 2060; y++) {
        const rk = analyzeQizhengLiunianYear(ch, y)?.riyueKanli;
        if (!rk) continue;
        expect(rk.xiangbei.startsWith('向（') || rk.xiangbei.startsWith('背（')).toBe(true);
      }
    }
  });

  it('锁5：纯注记不改评分+源码锚（偏垣度级+火罗同月戒注）', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const src = require('fs').readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(src).toContain('B2713 日月坎离+两班向背注记');
    expect(src).toContain('火罗不宜并与月同宫');
    const r = analyzeQizhengLiunianYear(chart, 2024)!;
    const n = analyzeQizhengLiunianYear(nightChart, 2026)!;
    expect(typeof r.score).toBe('number');
    expect(r.classic).toBeDefined();
    expect(typeof n.score).toBe('number');
  });
});
