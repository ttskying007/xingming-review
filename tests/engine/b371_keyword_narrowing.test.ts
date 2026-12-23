/**
 * B371 打标词表单字宽匹配排除式收窄锁
 *
 * 语料依据：铁板（17128 条）/邵子（6144 条）全量语境扫频 + 新旧映射 diff（零婚义误删验证）。
 *
 * 净变化（B371 重生成 vs B370）：
 * - 铁板：MF 1812→1782（-30=35 丢失中 27 组合义+8 他义[会阳配合/戌坐日支相配合/乾博二卦
 *   配合情/姚星好色]，0 婚义可疑）、PROPERTY 743→333（-410 妻房/蘭房/洞房/偏房等婚室义
 *   误标消除，神数条文域「房」95%+ 为婚室义）、PARENT 2321→2296（-25 成親误标移出）
 * - 邵子：MF 1117→1087、PROPERTY 598→235、PARENT 1318→1293（同构）
 *
 * 修复面（均排除式，正向词不变）：
 * - MF「配」→ 配(?!合) + 配合×婚域词共现窗口（[^。]{0,20}）回加真婚义
 *   （鸳鸯配合在前生/配合妻宫/配合因缘/配合夫君/阴阳配合称佳偶/配合佳人）
 * - MF 新增 成親/成亲（旧「親」单字把这些婚嫁条误标 PARENT）
 * - PROPERTY「房」→ 排除婚室复合前缀（妻/洞/蘭/偏/填/过/續/三/新/兩/前…房）+ 房考
 * - PARENT「親」→ 排除 成親/結親（婚嫁义归 MF）
 */
import { describe, expect, it } from 'vitest';
import { tagClauseText } from '../../src/engine/common/event_keyword_rules';

describe('B371 配合组合义误标消除锁', () => {
  const combos = [
    '五行配合定命宮，提綱順遂驗吉凶',
    '配合天門定命宮，提綱順遂是亨通',
    '陰陽配合犯刑傷，雙親祿位同難保',
    '乾坤配合卯宮行，堂上雙親數已分',
    '命中配合五行清，二十九歲入伴宮',
  ];
  it.each(combos)('「%s」不再误标 MARRIAGE_FORMATION', (text) => {
    expect(tagClauseText(text)).not.toContain('MARRIAGE_FORMATION');
  });

  const marriages = [
    '鸳鸯配合在前生，妻相属牛克子星', // 鸳鸯+配合共现
    '配合妻宫必姓荣，交颈同衾情意合', // 妻宫
    '赤绳系足结相思，配合因缘今世宜', // 因缘
    '生逢五刻数分明，配合夫君是兔庚', // 夫君
    '阴阳配合称佳偶，琴瑟调和福禄荣', // 佳偶
    '兰房得有同相会，配合佳人表姑娘', // 佳人
  ];
  it.each(marriages)('「%s」真婚义共现回加 MARRIAGE_FORMATION', (text) => {
    expect(tagClauseText(text)).toContain('MARRIAGE_FORMATION');
  });
});

describe('B371 成親/結親 域归属锁', () => {
  it('成親 命中 MARRIAGE_FORMATION（新增）', () => {
    expect(tagClauseText('父母之命，成親之喜')).toContain('MARRIAGE_FORMATION');
  });
  it('成親 不再误标 PARENT_EVENT', () => {
    expect(tagClauseText('二刻生人天配定，成親偕老樂長春')).not.toContain('PARENT_EVENT');
  });
  it('父親/母親/雙親/六親 PARENT 语义不变', () => {
    expect(tagClauseText('母親屬鼠先去世')).toContain('PARENT_EVENT');
    expect(tagClauseText('雙親健壽，數由前定')).toContain('PARENT_EVENT');
  });
});

describe('B371 婚室义「房」不再误标 PROPERTY 锁', () => {
  const bedrooms = ['洞房之喜，定在此年。', '蘭房花燭是前生', '妻房屬兔方相合', '偏房雖小，亦主恩深'];
  it.each(bedrooms)('「%s」不再触发 PROPERTY_EVENT', (text) => {
    expect(tagClauseText(text)).not.toContain('PROPERTY_EVENT');
  });
  it('真房产/宅义保留 PROPERTY（家宅/宅舍/置業）', () => {
    expect(tagClauseText('修造宅舍，置業安居')).toContain('PROPERTY_EVENT');
    expect(tagClauseText('家宅安寧，人口平安')).toContain('PROPERTY_EVENT');
  });
});
