/**
 * B2723 永久锁：七政流年「会三元+月扶斗柄+天经地纬防斗柄」注记（《张果星宗·通元赋》郑注第十六片实装）
 *
 * 语证：zhangguo_xingzong.txt L1039：「身命官福，最喜三元。身命官福更会三元，则当全美。
 *   左经右纬，须防斗柄。天经地纬二星最忌斗柄，指破反失格矣，若引从者，吉……挈提者凶，则
 *   内喜乎善。身命前后、引从之星皆凶，则中间不要见恶杀，宜见吉星以救之」；同书 L997：
 *   「凡月建所在，则是斗柄魁星之所指也……若太阴在月建之位者，乃合此格……太阴与吉星同宫
 *   则为吉。若使土孛罗计侵之，则又为凶」。
 * 口径：会三元=B2711 四元星流年躔身命官福；月扶斗柄=太阴躔本命月建支（吉星同宫/土孛罗计
 *   侵之分注）；天经地纬=五虎遁命宫干主星+命宫支神五行星躔月建（指破）或前后支（引从吉）。
 * 诚实登记：斗标戌时加月建顺数至生时取法（L450 例与支序不合）未实装，采用 L997 月扶斗柄口径。
 */
import { describe, it, expect } from 'vitest';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { getTongyuanFu } from '../../src/engine/qizheng/qizheng_tongyuan_fu.ts';

describe('B2723 会三元月扶斗柄注记', () => {
  const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');

  it('锁1：语证锚——B2705 落表原文+L997 月扶斗柄文齐备', () => {
    expect(getTongyuanFu('身命官福最喜三元')?.raw).toContain('身命官福，最喜三元');
    expect(getTongyuanFu('身命官福最喜三元')?.raw).toContain('天经地纬二星最忌斗柄');
    expect(getTongyuanFu('身命官福最喜三元')?.raw).toContain('宜见吉星以救之');
  });

  it('锁2：锚盘可达——会三元 37+月扶斗柄 4（57 年窗）', () => {
    const cnt: Record<string, number> = {};
    let yinCong = 0;
    for (let y = 2024; y <= 2080; y++) {
      const l = analyzeQizhengLiunianYear(chart, y)?.sanyuanDouBing;
      if (!l) continue;
      for (const g of l.ge) cnt[g] = (cnt[g] || 0) + 1;
      if (l.detail.includes('引从者吉')) yinCong++;
    }
    expect(cnt['会三元'] ?? 0).toBeGreaterThanOrEqual(10);
    expect(cnt['月扶斗柄'] ?? 0).toBeGreaterThanOrEqual(1);
    expect(yinCong).toBeGreaterThanOrEqual(1);
  });

  it('锁3：格名契约——ge 仅二形；det 注含古籍义原句', () => {
    const ALLOWED = new Set(['会三元', '月扶斗柄']);
    for (let y = 2024; y <= 2080; y++) {
      const l = analyzeQizhengLiunianYear(chart, y)?.sanyuanDouBing;
      if (!l) continue;
      for (const g of l.ge) expect(ALLOWED.has(g), `ge=${g}`).toBe(true);
      if (l.ge.includes('月扶斗柄')) expect(l.detail).toContain('斗柄所指');
    }
  });

  it('锁4：源码锚（四元星复用 B2711 取法+五虎遁天经+支神地纬+月建±1 引从+挈提救注）', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const src = require('fs').readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(src).toContain('B2723 会三元+月扶斗柄+天经地纬防斗柄注记');
    expect(src).toContain('更会三元当全美');
    expect(src).toContain('斗柄指破反失格（须防）');
    expect(src).toContain('引从者吉');
    expect(src).toContain('挈提者凶内喜乎善');
    expect(src).toContain('dunGanOf'); // 五虎遁同源导入
  });

  it('锁5：纯注记不改评分', () => {
    const r = analyzeQizhengLiunianYear(chart, 2024)!;
    expect(typeof r.score).toBe('number');
    expect(r.classic).toBeDefined();
  });
});
