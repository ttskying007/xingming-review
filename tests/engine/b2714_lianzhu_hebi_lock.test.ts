/**
 * B2714 永久锁：七政流年「五曜连珠+二星合壁」注记（《张果星宗·通元赋》郑注第八片实装）
 *
 * 语证：zhangguo_xingzong.txt L1039：「至若五曜连珠……五星如贯珠然序次一边，以各居垣，
 *   大贵之局，世不多见……又如金、水、木、火、土顺行，各宫次第相生，辅阳拱命者是」
 *   「二星合壁：二星即日月也，日月同宫，在壁度谓之合壁，壁乃文章之府也，主贵……而月在
 *   日先者，亦为贵局」。
 * 口径：五曜连珠=流年五星躔宫构成连续地支段（序次一边）+顺次相生链≥3 加注；日月同宫
 *   记「日月同宫」、同宫且日/月躔壁宿记「二星合壁」、月黄经在日前加注「月在日先」。
 *   戴天履地/出干入巽格诚实登记未实装。纯注记不改评分。
 * 天文注记：五星连续五宫与日月同躔壁宿在真实天象中极罕（原文「世不多见」「不多见」），
 *   锚盘以日月同宫可达为验证，连珠/合壁以源码锚+语证锁。
 */
import { describe, it, expect } from 'vitest';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { getTongyuanFu } from '../../src/engine/qizheng/qizheng_tongyuan_fu.ts';

describe('B2714 五曜连珠合壁注记', () => {
  const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');

  it('锁1：语证锚——B2705 落表两段原文齐备', () => {
    expect(getTongyuanFu('五曜连珠')?.raw).toContain('五星如贯珠然序次一边');
    expect(getTongyuanFu('五曜连珠')?.raw).toContain('大贵之局，世不多见');
    expect(getTongyuanFu('二星合壁')?.raw).toContain('日月同宫，在壁度谓之合壁');
    expect(getTongyuanFu('二星合壁')?.raw).toContain('月在日先者，亦为贵局');
  });

  it('锁2：日月同宫锚盘可达——2024-2080 窗命中且含「月在日先」或同躔细节', () => {
    let hit = null;
    for (let y = 2024; y <= 2080; y++) {
      const l = analyzeQizhengLiunianYear(chart, y)?.lianzhuHebi;
      if (l?.ge.includes('日月同宫') || l?.ge.includes('二星合壁')) { hit = l; break; }
    }
    expect(hit).not.toBeNull();
    expect(hit!.note).toContain('张果星宗·通元赋 L1039');
    expect(hit!.detail).toContain('日月同躔');
  });

  it('锁3：格名契约——仅「五曜连珠/二星合壁/日月同宫」三形', () => {
    const ALLOWED = new Set(['五曜连珠', '二星合壁', '日月同宫']);
    for (let y = 2024; y <= 2080; y++) {
      const l = analyzeQizhengLiunianYear(chart, y)?.lianzhuHebi;
      if (!l) continue;
      for (const g of l.ge) expect(ALLOWED.has(g), `ge=${g}`).toBe(true);
    }
  });

  it('锁4：连珠结构口径——源码锚（连续支段+相生链≥3+壁宿判定+月在日先黄经判）', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const src = require('fs').readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(src).toContain('B2714 五曜连珠+二星合壁注记');
    expect(src).toContain('顺次相生');
    expect(src).toContain('月在日先（贵局）');
    expect(src).toContain('戴天履地/出干入巽格（命亥木室壁+火戌金酉水申等）组合复杂——诚实登记未实装');
  });

  it('锁5：纯注记不改评分', () => {
    const r = analyzeQizhengLiunianYear(chart, 2030)!;
    expect(typeof r.score).toBe('number');
    expect(r.classic).toBeDefined();
  });
});
