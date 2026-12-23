/**
 * B1589 永久锁：钱翁造（千里命稿 L3084）大运列缺失澄清（B1584 遗留收尾）
 *
 * 考证：钱翁造柱区排版=壬子/戊申/戊辰/辛酉（四柱）+「辛酉 二岁/十二/廿二/
 *   三二/四二/五二」——**大运干支列整体缺失**（仅起运年龄列存）；
 *   「辛酉二岁」首行之辛酉系时柱重复排版，并非大运首柱。
 * 更正（B1584 摘要疑误）：此前记「原书大运列辛酉二岁与引擎己酉@2 疑排版
 *   错位」——真相是原文根本无大运干支可比，不存在「错位对比」；结案。
 * 引擎自洽：壬子阳年男顺排 己酉@1853(2岁)/庚戌/辛亥/壬子/癸丑/甲寅——
 *   起运年龄「二岁」与引擎一致；干支无原文对照（原书缺），登记无从对拍。
 * 文义印证：释文「寿愈杖朝」（>80 岁）与顺排金水运→晚运甲寅@1903(52 起)
 *   木火燥土扶身……无流年强断言，不强拍（红线 4 同口径）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';

const QG = readFileSync(resolve(__dirname, '../../docs/gj/txt/qianli_minggao.txt'), 'utf-8');
const gz = (p: { ganzhi?: string }) => p?.ganzhi ?? '';

describe('B1589 钱翁造大运列缺失澄清', () => {
  it('锁1 典据锚：柱区四柱+年龄列在场；大运干支列缺失（区间负断言）', () => {
    expect(QG).toContain('此吾邑钱翁之命也');
    // 源文件 CRLF，用换行符容错匹配
    expect(QG).toMatch(/壬子[\r\n]+戊申[\r\n]+戊辰[\r\n]+辛酉[\t ]*二岁/);
    // 柱区至释文起点之间不得出现大运干支序列（己酉/庚戌/辛亥…），证明缺失
    const start = QG.search(/辛酉[\t ]*二岁/);
    const end = QG.indexOf('此吾邑钱翁之命也');
    const zone = QG.slice(start, end);
    expect(zone).not.toContain('己酉');
    expect(zone).not.toContain('庚戌');
    expect(zone).not.toContain('辛亥');
  });

  it('锁2 引擎自洽：1852-09-03 酉时=壬子/戊申/戊辰/辛酉，阳年男顺排己酉@1853 起', () => {
    const c = calculateBazi('1852-09-03 17:30', 120.2, 30.3, 'Asia/Shanghai', '男', false) as unknown as {
      year: { ganzhi?: string }; month: { ganzhi?: string }; day: { ganzhi?: string }; hour: { ganzhi?: string };
      luckDirection?: string; majorLucks?: Array<{ ganzhi?: string; startYear?: number }>;
    };
    expect([gz(c.year), gz(c.month), gz(c.day), gz(c.hour)]).toEqual(['壬子', '戊申', '戊辰', '辛酉']);
    expect(c.luckDirection).toBe('顺');
    expect((c.majorLucks ?? []).map((l) => `${gz(l)}@${l.startYear}`).slice(0, 6).join(' '))
      .toBe('己酉@1853 庚戌@1863 辛亥@1873 壬子@1883 癸丑@1893 甲寅@1903');
  });
});
