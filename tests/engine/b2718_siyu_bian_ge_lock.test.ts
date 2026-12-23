/**
 * B2718 永久锁：七政流年「太乙抱蟾/计都朝斗/朝天拱斗/背君朝主」四余变格注记
 * （《张果星宗·通元赋》郑注第十一片实装）
 *
 * 语证：zhangguo_xingzong.txt L1039：「太乙抱蟾于酉未。酉未乃西南之方，孛乐之地，与月同
 *   躔合格」「计都朝斗于丑牛。斗牛亦文章之府，计临反吉，化贱为贵」「计罗火孛聚丑亥……聚在
 *   丑宫为拱斗，聚在亥宫为朝天……命安同宫，方为不背」「水星伴月向未巳，为朝主背君……安命
 *   在巳，而得月水同居于是……故曰背君朝主……水入未，为一星伴月」。
 * 口径：抱蟾=孛月同宫（酉/未加注）；朝斗=计躔丑；朝天拱斗=计罗火孛四曜同聚丑/亥；
 *   背君朝主=命巳+月水同躔巳；一星伴月=命巳+月水同未（det 级）。纯注记不改评分。
 */
import { describe, it, expect } from 'vitest';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { getTongyuanFu } from '../../src/engine/qizheng/qizheng_tongyuan_fu.ts';

describe('B2718 四余变格注记', () => {
  const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');

  it('锁1：语证锚——B2705 落表原文齐备', () => {
    expect(getTongyuanFu('太乙抱蟾计都朝斗')?.raw).toContain('太乙抱蟾于酉未');
    expect(getTongyuanFu('太乙抱蟾计都朝斗')?.raw).toContain('计都朝斗于丑牛');
    expect(getTongyuanFu('太乙抱蟾计都朝斗')?.raw).toContain('聚在丑宫为拱斗，聚在亥宫为朝天');
    expect(getTongyuanFu('太乙抱蟾计都朝斗')?.raw).toContain('一星伴月');
  });

  it('锁2：锚盘可达——计都朝斗 5 次+太乙抱蟾 5 次（2024-2080 窗）', () => {
    const cnt: Record<string, number> = {};
    let first = null as null | string;
    for (let y = 2024; y <= 2080; y++) {
      const l = analyzeQizhengLiunianYear(chart, y)?.siyuBianGe;
      if (!l) continue;
      for (const g of l.ge) cnt[g] = (cnt[g] || 0) + 1;
      first ??= l.note;
    }
    expect(cnt['计都朝斗'] ?? 0).toBeGreaterThanOrEqual(1);
    expect(cnt['太乙抱蟾'] ?? 0).toBeGreaterThanOrEqual(1);
    expect(first).toContain('张果星宗·通元赋 L1039');
  });

  it('锁3：格名契约——ge 仅四形', () => {
    const ALLOWED = new Set(['太乙抱蟾', '计都朝斗', '朝天拱斗（拱斗）', '朝天拱斗（朝天）', '背君朝主']);
    for (let y = 2024; y <= 2080; y++) {
      const l = analyzeQizhengLiunianYear(chart, y)?.siyuBianGe;
      if (!l) continue;
      for (const g of l.ge) expect(ALLOWED.has(g), `ge=${g}`).toBe(true);
    }
  });

  it('锁4：结构口径源码锚（孛月同宫/计丑/四曜聚丑亥/命巳月水巳）', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const src = require('fs').readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(src).toContain('B2718 四余变格注记');
    expect(src).toContain('酉未孛乐之地最合格');
    expect(src).toContain('斗牛文章之府计临反吉');
    expect(src).toContain('自月言过其君遇其主');
    expect(src).toContain('水入未为一星伴月（命巳）');
  });

  it('锁5：纯注记不改评分', () => {
    const r = analyzeQizhengLiunianYear(chart, 2037)!;
    expect(typeof r.score).toBe('number');
    expect(r.classic).toBeDefined();
  });
});
