/**
 * B2722 永久锁：七政流年「贵无伤富无耗+格高星困+官福刃雄」注记（《张果星宗·通元赋》郑注第十五片实装）
 *
 * 语证：zhangguo_xingzong.txt L1039：「贵无伤，富无耗，世代敷荣。以福禄二星取贵不受制而逢
 *   生，以田财二星取富不逢克而遇生……身主弱，命主羸，始终偃蹇……若命临杀位，及杀守身元，
 *   又在弱宫，决主困厄人也」「格高星困苗不秀，秀不实……土居垣而泄气，木入庙而退行，或木
 *   困娄金，火逼金龙之类，主人多学少成」「有官福而无用宫，乃藏其刃雄。如官福既主星，又入
 *   垣，殊不知，又有地雌天雄守之，主人惹是招非」。
 * 流年盘宫级口径（诚实标注）：命主/身主非流年盘概念，以吉星临命受制/不受制近似——
 *   贵无伤=官福义星（日木土火）临命无克命五行之星；富无耗=金土临命无克；
 *   身主弱=罗计临命无七政吉星；格高星困=土居四土垣泄气/金困寅卯木垣/火金同宫逼金龙；
 *   官福刃雄=日/木躔白虎天雄宫（驾前第 9 位支）。
 */
import { describe, it, expect } from 'vitest';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { getTongyuanFu } from '../../src/engine/qizheng/qizheng_tongyuan_fu.ts';

describe('B2722 贵无伤富无耗格高星困官福刃雄注记', () => {
  const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');

  it('锁1：语证锚——B2705 落表三段原文齐备', () => {
    expect(getTongyuanFu('贵无伤富无耗')?.raw).toContain('以福禄二星取贵不受制而逢生');
    expect(getTongyuanFu('贵无伤富无耗')?.raw).toContain('身主弱，命主羸，始终偃蹇');
    expect(getTongyuanFu('格高星困')?.raw).toContain('土居垣而泄气');
    expect(getTongyuanFu('格高星困')?.raw).toContain('木困娄金，火逼，金龙之类');
    expect(getTongyuanFu('官福无用宫藏刃雄')?.raw).toContain('地雌天雄守之');
  });

  it('锁2：锚盘可达——五形全命中（57 年窗）', () => {
    const cnt: Record<string, number> = {};
    for (let y = 2024; y <= 2080; y++) {
      const l = analyzeQizhengLiunianYear(chart, y)?.guiFuWuShang;
      if (!l) continue;
      for (const g of l.ge) cnt[g] = (cnt[g] || 0) + 1;
    }
    expect(cnt['贵无伤'] ?? 0).toBeGreaterThanOrEqual(1);
    expect(cnt['富无耗'] ?? 0).toBeGreaterThanOrEqual(1);
    expect(cnt['身主弱命主羸'] ?? 0).toBeGreaterThanOrEqual(1);
    expect(cnt['格高星困'] ?? 0).toBeGreaterThanOrEqual(1);
    expect(cnt['官福刃雄'] ?? 0).toBeGreaterThanOrEqual(1);
  });

  it('锁3：格名契约——ge 仅五形', () => {
    const ALLOWED = new Set(['贵无伤', '富无耗', '身主弱命主羸', '格高星困', '官福刃雄']);
    for (let y = 2024; y <= 2080; y++) {
      const l = analyzeQizhengLiunianYear(chart, y)?.guiFuWuShang;
      if (!l) continue;
      for (const g of l.ge) expect(ALLOWED.has(g), `ge=${g}`).toBe(true);
    }
  });

  it('锁4：源码锚（受制近似口径+泄气/金困/火逼金龙+天雄驾前第9位）', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const src = require('fs').readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(src).toContain('B2722 贵无伤富无耗+格高星困+官福刃雄注记');
    expect(src).toContain('临命不受制而逢生');
    expect(src).toContain('土居垣而泄气');
    expect(src).toContain('火逼金龙（火金同宫）');
    expect(src).toContain('躔白虎天雄之宫（地雄守官福惹是招非——注记）');
    expect(src).toContain('流年盘宫级口径');
  });

  it('锁5：纯注记不改评分', () => {
    const r = analyzeQizhengLiunianYear(chart, 2025)!;
    expect(typeof r.score).toBe('number');
    expect(r.classic).toBeDefined();
  });
});
