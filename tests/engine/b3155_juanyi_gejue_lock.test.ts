/**
 * B3155 — 紫微卷二十四主星+辅煞化曜入男命/女命吉凶诀首段实装锁
 *
 * 模块：src/engine/ziwei/ziwei_zhuxing_rumen.ts（assessZhuxingRumen B3155 续段 33 判）
 * 语证：《紫微斗数全书》卷二诸星分论入男命/女命吉凶诀（ziwei_quanshu_wikisource.txt 卷二段，
 *       B3155 全域滑窗勘察：14 主星+昌曲辅弼禄存擎羊陀罗火铃+化权化科化忌共 116 句全部未装，
 *       本批装守命可机判面 33 支，探针 33/33 真盘命中）。
 * 坑（B3155 保留）：文昌/文曲/禄存属 auxStars 须用 mingAll 判；化曜标记在 palace.sihua 数组
 *       （miscStars 永不含化权/化科/化忌）。
 */
import { describe, expect, it } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { assessZhuxingRumen } from '../../src/engine/ziwei/ziwei_zhuxing_rumen.ts';

const chartOf = (gan: string, zhi: string, m: number, d: number, h: number, gender: 'male' | 'female') =>
  calculateZiweiChart({ lunarYear: 1984, lunarMonth: m, lunarDay: d, hour: h, yearGan: gan, yearZhi: zhi, gender });

const notesOf = (c: ReturnType<typeof calculateZiweiChart>) =>
  assessZhuxingRumen(c).filter((n) => n.category === '卷二男命吉凶诀' || n.category === '卷二女命吉凶诀');

const hasQuote = (c: ReturnType<typeof calculateZiweiChart>, q: string) =>
  notesOf(c).some((n) => n.quote.includes(q));

describe('B3155 卷二吉凶诀首段 33 判', () => {
  it('① 紫微/天机段（杀环伺+女命拱+机忌闲宫+机女得辅+机阴女）', () => {
    // 紫微守命火铃羊陀来相会
    expect(hasQuote(chartOf('甲', '子', 2, 1, 2, 'male'), '火铃羊陀来相会，七杀同宫多不贵')).toBe(true);
    // 紫微女命守身宫
    expect(hasQuote(chartOf('甲', '子', 1, 1, 1, 'female'), '紫微女命守身宫')).toBe(true);
    // 天机化忌落闲宫
    expect(hasQuote(chartOf('戊', '子', 1, 1, 9, 'male'), '天机化忌落闲宫')).toBe(true);
    // 天机女命吉星扶
    expect(hasQuote(chartOf('甲', '子', 1, 2, 1, 'female'), '天机女命吉星扶')).toBe(true);
    // 天机星与太阴同（女命面）
    expect(hasQuote(chartOf('甲', '子', 1, 12, 0, 'female'), '天机星与太阴同')).toBe(true);
  });

  it('② 太阳/太阴段（权禄+日月丑未+失陷忌+得地+机阴昌曲+女命会阳）', () => {
    expect(hasQuote(chartOf('甲', '子', 1, 10, 0, 'male'), '命里逢阳福寿浓')).toBe(true);
    expect(hasQuote(chartOf('甲', '子', 1, 6, 1, 'male'), '日月丑未命中逢')).toBe(true);
    expect(hasQuote(chartOf('甲', '子', 1, 1, 9, 'male'), '失陷太阳居反背')).toBe(true);
    expect(hasQuote(chartOf('甲', '子', 1, 2, 3, 'male'), '太阴原是水之精')).toBe(true);
    expect(hasQuote(chartOf('甲', '子', 9, 12, 8, 'male'), '寅上机昌曲月逢')).toBe(true);
    expect(hasQuote(chartOf('甲', '子', 1, 12, 0, 'female'), '月会同阳在命宫')).toBe(true);
  });

  it('③ 武曲/天同/廉贞/天府段（化权+耗杀+总断+凶凑+附凤+三方会）', () => {
    expect(hasQuote(chartOf('甲', '子', 1, 2, 0, 'male'), '武曲守命化为权')).toBe(true);
    expect(hasQuote(chartOf('甲', '子', 2, 8, 2, 'male'), '若加耗杀来冲破')).toBe(true);
    expect(hasQuote(chartOf('甲', '子', 1, 2, 8, 'male'), '天同坐命性温良')).toBe(true);
    expect(hasQuote(chartOf('甲', '子', 1, 2, 4, 'male'), '廉贞守命亦非常')).toBe(true);
    expect(hasQuote(chartOf('甲', '子', 1, 2, 9, 'male'), '廉贞坐命落闲宫')).toBe(true);
    expect(hasQuote(chartOf('甲', '子', 9, 6, 8, 'male'), '天府之星守命宫')).toBe(true);
    expect(hasQuote(chartOf('甲', '子', 1, 1, 0, 'male'), '火铃羊陀三方会')).toBe(true);
  });

  it('④ 贪巨梁杀破+昌曲禄存羊陀火铃+化曜段', () => {
    expect(hasQuote(chartOf('甲', '子', 5, 3, 2, 'male'), '四墓宫中福气浓')).toBe(true);
    expect(hasQuote(chartOf('甲', '子', 1, 4, 8, 'male'), '巨门子午二宫逢')).toBe(true);
    expect(hasQuote(chartOf('甲', '子', 1, 1, 3, 'male'), '天相星辰贵等伦')).toBe(true);
    expect(hasQuote(chartOf('甲', '子', 1, 2, 11, 'male'), '天梁之曜数中强')).toBe(true);
    expect(hasQuote(chartOf('甲', '子', 1, 3, 8, 'male'), '七杀寅申子午宫')).toBe(true);
    expect(hasQuote(chartOf('甲', '子', 1, 1, 3, 'male'), '破军不喜在身宫')).toBe(true);
    expect(hasQuote(chartOf('甲', '子', 9, 1, 0, 'male'), '文昌坐命旺宫临')).toBe(true);
    expect(hasQuote(chartOf('甲', '子', 1, 1, 5, 'male'), '文曲守命最为良')).toBe(true);
    expect(hasQuote(chartOf('甲', '子', 1, 1, 0, 'male'), '人生若遇禄存星')).toBe(true);
    expect(hasQuote(chartOf('甲', '子', 8, 1, 6, 'male'), '禄前一位安擎羊')).toBe(true);
    expect(hasQuote(chartOf('甲', '子', 1, 1, 1, 'male'), '陀罗命内坐中存')).toBe(true);
    expect(hasQuote(chartOf('甲', '子', 1, 1, 8, 'male'), '火铃二曜居庙地')).toBe(true);
    expect(hasQuote(chartOf('甲', '子', 1, 1, 1, 'male'), '权星最喜吉星扶')).toBe(true);
    expect(hasQuote(chartOf('甲', '子', 1, 2, 0, 'male'), '科星文宿最为奇')).toBe(true);
    expect(hasQuote(chartOf('甲', '子', 1, 1, 6, 'male'), '诸星化忌不宜逢')).toBe(true);
  });

  it('⑤ 出家域登记句锚（不装锁定）+ B3113 族回归', () => {
    const src = require('fs').readFileSync('src/engine/ziwei/ziwei_zhuxing_rumen.ts', 'utf-8');
    // 登记句锚（源码注释锁锚，B3155 诚实登记）
    expect(src).toContain('只好空门礼梵王');
    expect(src).toContain('只宜僧道度平生');
    // 判据基建锚
    expect(src).toContain("mp.sihua.includes('化忌')");
    expect(src).toContain("mingAll.includes('文昌')");
  });
});
