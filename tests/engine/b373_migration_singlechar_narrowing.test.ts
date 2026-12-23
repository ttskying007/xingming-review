/**
 * B373 单字宽匹配排除式收窄第二批（MIG/PREG/SIB）锁
 *
 * 背景（B371 同构缺陷扫频，全语料=铁板 16920+邵子 6144 条上下文抽验）：
 * - MIG 单字 行/出/外/遊/游/旅/邦 误标面 2171（铁板）+1261（邵子）条，
 *   真迁移义占比：行 4%（61/1508）、出 2.4%（22/906 出外）、外 14%（~48/351）、
 *   遊泮/游泮 167 条为入学义、旅 8 条多火山旅卦义、邦 15 条多治国义
 * - PREG 单字 怀/懷 430 条全部情怀/胸怀义，真孕仅典故 20 条（玉燕/夢熊/熊羆入怀）
 * - SIB 单字 昆 83 条中「玉出昆冈」美玉典约占一半
 * 处置（B371 排除式方法论）：删单字，保留复合形式；新映射对拍=0 真迁移/真孕/兄弟误删，
 * 真迁移词条文覆盖率 98%（铁板 270/275、邵子 165/167）。
 * 维持登记（双向混杂不可分，B370 配合先例）：祿/寿/名/文/亡/丧/显。
 */
import { describe, expect, it } from 'vitest';
import { tagClauseText, EVENT_KEYWORD_RULES } from '../../src/engine/common/event_keyword_rules';

const migRule = EVENT_KEYWORD_RULES.find(r => r.tag === 'MIGRATION_EVENT')!;

describe('B373 词表形态锁', () => {
  it('MIG 规则不再含单字 行/出/外/遊/游/旅/邦 宽匹配', () => {
    const src = migRule.re.source;
    // 单字形态（非复合）不得出现
    expect(src.includes('|行|')).toBe(false);
    expect(src.includes('|出|')).toBe(false);
    expect(src.includes('|外|')).toBe(false);
    expect(src.includes('|旅|')).toBe(false);
    expect(src.includes('|邦|')).toBe(false);
    // 保留的复合形式
    expect(src).toContain('出外');
    expect(src).toContain('在外');
    expect(src).toContain('行[船程]');
    expect(src).toContain('異邦');
  });

  it('PREG 规则不含单字 怀/懷（典故形式替代）', () => {
    const preg = EVENT_KEYWORD_RULES.find(r => r.tag === 'PREGNANCY_SIGNAL')!;
    expect(preg.re.source.includes('|[怀懷]|')).toBe(false);
    expect(preg.re.source).toContain('玉燕');
    expect(preg.re.source).toContain('夢熊');
  });

  it('SIB 规则昆排除昆冈玉典', () => {
    const sib = EVENT_KEYWORD_RULES.find(r => r.tag === 'SIBLING_EVENT')!;
    expect(sib.re.source).toContain('昆(?!冈|岡)');
  });
});

describe('B373 打标正反例锁（tagClauseText 直打）', () => {
  // 真迁移正例（收窄后必须仍命中）
  const migTrue = [
    '出外興家衣祿榮',            // 出外
    '不分祖業客他鄉',            // 他鄉
    '離鄉別井，創成立萬家。',     // 離鄉
    '在外生涯雍客衾',            // 在外
    '小舟行船順水去',            // 行船
    '命逢天馬喜他鄉 注定天涯作客商',
  ];
  it.each(migTrue)('真迁移命中：%s', s => {
    expect(tagClauseText(s)).toContain('MIGRATION_EVENT');
  });

  // 伪迁移反例（收窄后不得再标 MIG）
  const migFalse = [
    '五行配命主文明',            // 行（五行）
    '运行丁未吉凶生',            // 行运
    '荷花出水似芙蓉',            // 出水
    '日出高高看乍升',            // 日出
    '陡醒方覺其外',              // 其外
    '竹叶梅枝分外明',            // 分外
    '喜遊泮水到池邊',            // 遊泮（入学义）
    '玉出昆冈未有瑕',            // 昆冈玉典（同时是 SIB 反例）
  ];
  it.each(migFalse)('伪迁移不命中：%s', s => {
    expect(tagClauseText(s)).not.toContain('MIGRATION_EVENT');
  });

  it('玉出昆冈不标 SIBLING（昆冈排除）', () => {
    expect(tagClauseText('玉出昆冈未有瑕')).not.toContain('SIBLING_EVENT');
    expect(tagClauseText('昆玉行中三弟兄')).toContain('SIBLING_EVENT');
  });

  it('真孕典故命中、情怀反例不命中', () => {
    expect(tagClauseText('玉燕相投抱满怀')).toContain('PREGNANCY_SIGNAL');
    expect(tagClauseText('常存公正方怀德')).not.toContain('PREGNANCY_SIGNAL');
    expect(tagClauseText('謀為順遂稱心懷')).not.toContain('PREGNANCY_SIGNAL');
  });
});

describe('B373 映射基线锁（tag_clause_events.ts 重生成后）', () => {
  it('MIG/PREG/SIB 收窄后基线', async () => {
    const tb = await import('../../src/engine/tieban/tieban_clause_events');
    const sz = await import('../../src/engine/shaozi/shaozi_clause_events');
    const hj = await import('../../src/engine/huangji/huangji_clause_events');
    const count = (m: Record<number, string[]>, tag: string) =>
      Object.values(m).filter(v => v.includes(tag as never)).length;
    // B371 后→B373 收窄基线（MIG 大幅收缩为真迁移复合词命中）
    expect(count(tb.tiebanClauseEvents as never, 'MIGRATION_EVENT')).toBe(396);
    expect(count(sz.shaoziClauseEvents as never, 'MIGRATION_EVENT')).toBe(259);
    expect(count(hj.huangjiClauseEvents as never, 'MIGRATION_EVENT')).toBe(257);
    expect(count(tb.tiebanClauseEvents as never, 'PREGNANCY_SIGNAL')).toBe(386);
    expect(count(sz.shaoziClauseEvents as never, 'PREGNANCY_SIGNAL')).toBe(307);
    expect(count(tb.tiebanClauseEvents as never, 'SIBLING_EVENT')).toBe(947);
    expect(count(sz.shaoziClauseEvents as never, 'SIBLING_EVENT')).toBe(508);
  });
});
