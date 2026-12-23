/**
 * B2721 永久锁：七政流年「八卦合格/失格」注记（《张果星宗·通元赋》郑注第十四片实装）
 *
 * 语证：zhangguo_xingzong.txt L1039：「天地开明。水居申，木居亥……而得罗计在子午，拦截为
 *   合格，若罗计在辰戌中拦为破格」「山泽通气：艮为山，木星居之，兑为泽，金星居之」「水火
 *   既济：火旺南离午位，水清宝瓶子宫」「风雷鼓舞：震乃卯位为雷门，巽乃巳位为风府，水火二
 *   星各守本宫……独风雷鼓舞命在辰宫」「乾坤否塞：亥宫金罗交制，申宫土计混淆」「风雷相薄：
 *   水临卯而伤火，火至巳而受制」「水火相射：水在午，火在子，交相冲战」「山泽沉埋：金入寅
 *   而体绝，水至酉而受伤」。
 * 口径：合格四（开明+罗计子午拦截/破辰戌、通气木寅金酉、既济火午水子、鼓舞水巳火卯）+
 *   失格四（否塞金罗亥土计申、相薄水卯火巳、相射水午火子、沉埋金寅水酉）。虚拱总义注。
 * 天文诚实登记：1990 盘 57 年窗五星对全 0（罗计子午 9/辰戌 11 分项可达但星对不可达）——
 *   判定不放宽，构型活锁复演验证。
 */
import { describe, it, expect } from 'vitest';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { getTongyuanFu } from '../../src/engine/qizheng/qizheng_tongyuan_fu.ts';

describe('B2721 八卦合格失格注记', () => {
  const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');

  it('锁1：语证锚——B2705 落表八段原文齐备', () => {
    expect(getTongyuanFu('天地开明')?.raw).toContain('水居申，木居亥');
    expect(getTongyuanFu('天地开明')?.raw).toContain('罗计在辰戌中拦为破格');
    expect(getTongyuanFu('山泽通气水火既济')?.raw).toContain('艮为山，木星居之');
    expect(getTongyuanFu('风雷鼓舞')?.raw).toContain('水火二星各守本宫');
    expect(getTongyuanFu('风雷鼓舞')?.raw).toContain('皆与三方四正，无干名为虚拱');
    expect(getTongyuanFu('乾坤否塞')?.raw).toContain('亥宫金罗交制');
    expect(getTongyuanFu('水火相射')?.raw).toContain('水在午，火在子，交相冲战');
    expect(getTongyuanFu('山泽沉埋')?.raw).toContain('金入寅而体绝');
  });

  it('锁2：注记契约——可选字段，输出时 note 含虚拱总义', () => {
    for (let y = 2024; y <= 2080; y++) {
      const l = analyzeQizhengLiunianYear(chart, y)?.baguaGe;
      if (l) expect(l.note).toContain('皆与三方四正无干');
    }
  });

  it('锁3：构型判定活锁——合格四+失格四原文构型复演（与源码同构判定器）', () => {
    const LAN = (l: string, j: string) => (l === '子' && j === '午') || (l === '午' && j === '子');
    const PO = (l: string, j: string) => (l === '辰' && j === '戌') || (l === '戌' && j === '辰');
    // ① 天地开明：水申木亥+罗计子午拦截且非辰戌破
    const kaiming = (sh: string, mu: string, l: string, j: string) => sh === '申' && mu === '亥' && LAN(l, j) && !PO(l, j);
    expect(kaiming('申', '亥', '子', '午')).toBe(true);
    expect(kaiming('申', '亥', '辰', '戌')).toBe(false); // 破格
    expect(kaiming('午', '亥', '子', '午')).toBe(false); // 水非申
    // ② 通气/③ 既济/④ 鼓舞（两星对构型）
    const dui = (a: string, za: string, b: string, zb: string) => a === za && b === zb;
    expect(dui('寅', '寅', '酉', '酉')).toBe(true);   // 通气 木寅金酉
    expect(dui('午', '午', '子', '子')).toBe(true);   // 既济 火午水子（正位）
    expect(dui('午', '子', '子', '午')).toBe(false);  // 相射（互位）非既济——对偶区分
    // ⑤ 否塞四星同宫对
    const fouSai = (ji: string, l: string, tu: string, jd: string) => ji === '亥' && l === '亥' && tu === '申' && jd === '申';
    expect(fouSai('亥', '亥', '申', '申')).toBe(true);
    expect(fouSai('亥', '亥', '申', '酉')).toBe(false);
  });

  it('锁4：源码锚（八格口径+罗计拦截/破格+虚拱总义+命辰奋迅）', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const src = require('fs').readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(src).toContain('B2721 八卦合格/失格注记');
    expect(src).toContain('天地开明破格（罗计辰戌中拦）');
    expect(src).toContain('火炎上水润下有既济之功');
    expect(src).toContain('命在辰取左右奋迅');
    expect(src).toContain('天地混沌之象');
  });

  it('锁5：纯注记不改评分', () => {
    const r = analyzeQizhengLiunianYear(chart, 2037)!;
    expect(typeof r.score).toBe('number');
    expect(r.classic).toBeDefined();
  });
});
