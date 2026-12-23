/**
 * B370 神数婚域隐喻词表扩充锁（B178 待办专项）
 *
 * 语料依据：铁板（17128 条）/邵子（6144 条）条文库全量逐词上下文抽验
 * （scripts/tag_clause_events.ts 重生成映射：铁板 MF 1701→1812、MC 101→167；
 * 邵子/皇极 MF 1028→1117、MC 83→149）。
 *
 * B371 有意识更新：单字宽匹配排除式收窄（配(?!合)+共现窗口回加/房排婚室前缀/親排成親）
 * 后基线改为：铁板 MF 1782、邵子 MF 1087（B370 首轮 1812/1117 含组合义误标 27+27 与
 * 婚室义 PROPERTY 误标 410+363、成親 PARENT 误标 25+25，B371 净化后重置基线）。
 *
 * 收录（MF）：洞房、花燭、月老、合巹/合卺、比翼、連理、唱隨、鳳侶、朱陳、秦晉、
 *   宜室宜家（复合词限四字）、結親；（MC）：折散（条文作「折」非「拆」）。
 * 不收（反例实锤，逐词登记）：鴛鴦（离散反例多）、偕老（语境混杂）、琴瑟
 *   （「父母如琴瑟」+「一弦忽斷」丧偶义）、紅葉（「紅葉紛紛滿地寒」出生景）、
 *   于歸（「漢子于歸」异文）、成雙（「桂子結成雙」双子）、並蒂（「母腹結雙子」
 *   双胞胎）、室家（宅义）、配合（「五行配合」组合义 108+96 条 vs 婚义双向混杂，
 *   正则不可分维持「配」单字现状）、子許成雙（全库孤例 n=1）。
 *
 * 真值核因（真实案例 A 铁板侧，诚实化登记）：yearlyClauses 53 条（idDiff=0 exact
 * conf=0.88），真值婚域年 2021/2023/2024 绑定条文均无婚域语义；婚约隐语条
 * 「子許成雙是良材」出现在 2019/2022/2030（条文按太玄数公式轮回，非真值锚定）。
 * → 三神数婚域缺口主因 = 条文轮回机制与真值年不同源，词表扩充提升潜在召回
 * 但对 Case A 真值覆盖仍为 0（B80a/B178 链）。
 */
import { describe, expect, it } from 'vitest';
import { tagClauseText } from '../../src/engine/common/event_keyword_rules';
import { tiebanClauseEvents } from '../../src/engine/tieban/tieban_clause_events';
import { shaoziClauseEvents } from '../../src/engine/shaozi/shaozi_clause_events';
import { calculateTieban } from '../../src/engine/tieban/tieban_engine';
import type { TiebanBirthData } from '../../src/engine/tieban/tieban_engine';

describe('B370 婚域隐喻词表正例锁', () => {
  const positives: Array<[string, string]> = [
    ['洞房之喜，定在此年。', '洞房'],
    ['紅鸞相照，洞房花燭。', '花燭'],
    ['月老重訂姻緣簿再娶屬馬才妥當', '月老'],
    ['側姬共飲合巹杯，妻宮屬鼠成佳偶', '合巹'],
    ['先天注定配少妻，合卺同牢永不離', '合卺'],
    ['鴛鴦比翼飛來去，紅袖添香有落茵', '比翼'],
    ['永偕連理地天長', '連理'],
    ['唱隨偕樂敬如賓', '唱隨'],
    ['鷥傳鳳侶注在天', '鳳侶'],
    ['結就朱陳永百年', '朱陳'],
    ['百年秦晉結蘭房', '秦晉'],
    ['姻緣匹配數無差，佳人連氏必宜室宜家', '宜室宜家'],
    ['三刻生人問結親，妻宮必配屬牛人', '結親'],
  ];
  it.each(positives)('「%s」命中 MARRIAGE_FORMATION（%s）', (text) => {
    expect(tagClauseText(text)).toContain('MARRIAGE_FORMATION');
  });

  it('「折散」离散语境命中 MARRIAGE_CONFLICT', () => {
    expect(tagClauseText('鴛鴦折散各西東，再要必是茹氏女')).toContain('MARRIAGE_CONFLICT');
  });
});

describe('B370 反例不误标锁（B178 逐词区分度定案）', () => {
  const negatives: string[] = [
    '子許成雙是良材，量有埋蛇救蟻功。', // 成雙（孤例短语不收）
    '母腹結雙子，我生並蒂蓮。', // 並蒂=双胞胎
    '灼灼桃夭，麗色如錦繡。', // 桃夭=色貌
    '漢子于歸無聲，君子展大成。', // 于歸异文
    '紅葉紛紛滿地寒，生逢閏九初三日', // 紅葉=出生景
    '窺見室家之好，牢拴穴隙之情。', // 室家=宅义
    '青年朱弦斷，鴛鴦再會難。', // 鴛鴦离散（不成婚义）
  ];
  it.each(negatives)('「%s」不产婚域标签', (text) => {
    const tags = tagClauseText(text);
    expect(tags).not.toContain('MARRIAGE_FORMATION');
    expect(tags).not.toContain('MARRIAGE_CONFLICT');
  });
});

describe('B370 映射面统计锁（防词表回退）', () => {
  it('铁板/邵子映射 MF 标签数不低于重生成基线（B209 修订：剋妻/刑夫类 MF→MC；B212：紅鸾主婚喜 MF+11，铁板 1731、邵子 1044）', () => {
    const count = (m: Record<number, string[]>, tag: string) =>
      Object.values(m).filter((v) => v.includes(tag as never)).length;
    expect(count(tiebanClauseEvents as never, 'MARRIAGE_FORMATION')).toBeGreaterThanOrEqual(1731);
    expect(count(shaoziClauseEvents as never, 'MARRIAGE_FORMATION')).toBeGreaterThanOrEqual(1044);
    expect(count(tiebanClauseEvents as never, 'MARRIAGE_CONFLICT')).toBeGreaterThanOrEqual(314);
    expect(count(shaoziClauseEvents as never, 'MARRIAGE_CONFLICT')).toBeGreaterThanOrEqual(275);
  });
});

describe('B370 真值核因锁（Case A 铁板条文轮回现状）', () => {
  const tb: TiebanBirthData = {
    yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '子',
    dayGan: '戊', dayZhi: '寅', hourGan: '丁', hourZhi: '巳',
    gender: 'male', birthYear: 1984,
  };
  const result = calculateTieban(tb);

  it('yearlyClauses 为近邻精确条文（idDiff=0）', () => {
    const ycs = result.yearlyClauses ?? [];
    expect(ycs.length).toBeGreaterThanOrEqual(40);
    expect(ycs.every((y) => y.idDiff === 0 || y.exact === true)).toBe(true);
  });

  it('真值婚域年 2021/2023/2024 绑定条文无婚域语义（B80a 条文轮回不同源现状）', () => {
    const ycs = result.yearlyClauses ?? [];
    for (const year of [2021, 2023, 2024]) {
      const yc = ycs.find((y) => y.year === year);
      expect(yc, `${year} 年条文存在`).toBeTruthy();
      const clause = yc?.clause ?? '';
      // 不含任何婚域词（含 B370 新词）——现状诚实化
      expect(/婚|娶|嫁|姻|洞房|花燭|月老|合[巹卺]|比翼|連理|唱隨|鳳侶|朱陳|秦晉|宜室宜家|結親|折散|妻|夫/.test(clause), `${year} 条文「${clause}」`).toBe(false);
    }
  });
});
