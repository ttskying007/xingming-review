/**
 * B2728 永久锁：七政流年「杀重总断+华盖紫气天乙荫星+三方有曜+四角无星」注记
 * （《张果星宗·通元赋》郑注第二十一片实装）
 *
 * 语证：zhangguo_xingzong.txt L1039：「如凶多吉定为凶，断不可作吉言也」「华盖紫气是良辰。
 *   华紫二星为善星，人命得之，必主好善慈祥出家乐道。天乙荫星为善曜。天乙即天乙贵人也，
 *   荫星注受也，坐命安身，定能化凶为吉。三方有曜必须参详……有吉有凶。四角无星未为凶断」
 *   「四角者，命宫妻位、迁移、男女四宫是也，虽无吉星临照，然身命主起何如，未可便为凶论」。
 * 口径：华盖=年支三合墓库（B2727 同源）；天乙=年干贵人（甲戊庚丑未…同 guanxing_mifa）；
 *   荫星=注受（B451 月建六神）；三方=命 +4/+8；四角=命/夫妻/迁移/男女。
 */
import { describe, it, expect } from 'vitest';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { getTongyuanFu } from '../../src/engine/qizheng/qizheng_tongyuan_fu.ts';

describe('B2728 杀重华盖紫气四角无星注记', () => {
  const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');

  it('锁1：语证锚——B2705 落表三段原文齐备', () => {
    expect(getTongyuanFu('杀重刑重')?.raw).toContain('如凶多吉定为凶，断不可作吉言也');
    expect(getTongyuanFu('华盖紫气天乙荫星')?.raw).toContain('华盖紫气是良辰');
    expect(getTongyuanFu('华盖紫气天乙荫星')?.raw).toContain('天乙即天乙贵人也');
    expect(getTongyuanFu('华盖紫气天乙荫星')?.raw).toContain('三方有曜必须参详');
    expect(getTongyuanFu('四角无星')?.raw).toContain('四角者，命宫妻位、迁移、男女四宫是也');
    expect(getTongyuanFu('四角无星')?.raw).toContain('未可便为凶论');
  });

  it('锁2：锚盘可达——华盖紫气+四角无星 ge 形+三方有曜 det 注（57 年窗）', () => {
    const cnt: Record<string, number> = {};
    let sanFang = 0;
    for (let y = 2024; y <= 2080; y++) {
      const l = analyzeQizhengLiunianYear(chart, y)?.shaZhongSijiao;
      if (!l) continue;
      for (const g of l.ge) cnt[g] = (cnt[g] || 0) + 1;
      if (l.detail.includes('三方有曜')) sanFang++;
    }
    expect(cnt['华盖紫气'] ?? 0).toBeGreaterThanOrEqual(1);
    expect(cnt['四角无星'] ?? 0).toBeGreaterThanOrEqual(1);
    expect(sanFang).toBeGreaterThanOrEqual(1);
    // 天乙荫星坐命安身：本盘年庚（贵人丑未）vs 命卯身戌——结构性 0 不放宽
  });

  it('锁3：格名契约——ge 仅三形；四角无星 det 义原句在', () => {
    const ALLOWED = new Set(['华盖紫气', '天乙荫星坐命安身', '四角无星']);
    for (let y = 2024; y <= 2080; y++) {
      const l = analyzeQizhengLiunianYear(chart, y)?.shaZhongSijiao;
      if (!l) continue;
      for (const g of l.ge) expect(ALLOWED.has(g), `ge=${g}`).toBe(true);
      if (l.ge.includes('四角无星')) expect(l.detail).toContain('未可便为凶论');
      if (l.ge.includes('华盖紫气')) expect(l.detail).toContain('好善慈祥');
    }
  });

  it('锁4：源码锚（三合墓库华盖+年干天乙+注受荫星+四角四宫+杀重总断承上）', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const src = require('fs').readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(src).toContain('B2728 杀重总断+华盖紫气天乙荫星+四角无星注记');
    expect(src).toContain('天乙=天乙贵人位（年干');
    expect(src).toContain('荫星=注受');
    expect(src).toContain('四角=命宫/夫妻/迁移/男女四宫');
    expect(src).toContain('杀重总断承上诸杀段');
  });

  it('锁5：纯注记不改评分', () => {
    const r = analyzeQizhengLiunianYear(chart, 2024)!;
    expect(typeof r.score).toBe('number');
    expect(r.classic).toBeDefined();
  });
});
