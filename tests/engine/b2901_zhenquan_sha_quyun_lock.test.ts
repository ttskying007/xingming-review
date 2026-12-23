/**
 * B2901：《子平真诠》偏官（七煞）取运段（L300-305）实装锁
 *
 * ① T 型喜忌（assessZhenquanShaQuyun）：T4 杂官域 → T1 煞用食制三分支 → T2 煞用印绶 →
 *    T3 煞用财双分支（去印存食/财足/财未足）→ T5 用刃当煞
 * ② 运层守卫（assessZhenquanShaQuyunDayun）：运干官混 + 运冲煞提
 * ③ 古例锚：岳统制 癸卯丁巳庚寅庚辰（去官留煞伤官清）、赵员外 戊辰甲寅戊寅戊午（煞用刃当）
 * ④ 语证行号 L300-305 逐条核
 * ⑤ 诚实登记：重轻频次近似；岳统制杀藏支不透判据（官透即杂域）
 *
 * 探针证据：npx tsx tests/engine/_probe_b2901.ts（已删，结论固化于本锁锚盘）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assessZhenquanShaQuyun, assessZhenquanShaQuyunDayun } from '../../src/engine/bazi/bazi_zhenquan_jixiong_chunza.ts';

const P = (s: string) => ({ gan: s[0], zhi: s[1] });

describe('B2901 子平真诠煞格取运（L300-305）', () => {
  it('T1 煞用食制三分支：煞重食轻/煞轻食重/身根轻助身', () => {
    // 甲日申月（庚杀藏+透@年x2=煞重）丙食@时
    const heavy = assessZhenquanShaQuyun(['庚午', '庚申', '甲子', '丙寅'].map(P));
    expect(heavy[0]?.verse).toBe('煞用食制煞重食轻');
    // 丙食x2 煞1 → 煞轻食重
    const light = assessZhenquanShaQuyun(['丙寅', '庚申', '甲申', '丙辰'].map(P));
    expect(light[0]?.verse).toBe('煞用食制煞轻食重');
    // 煞食各1+日坐绝（甲坐申）→ 身根轻助身
    const gen = assessZhenquanShaQuyun(['庚午', '壬申', '甲申', '丙寅'].map(P));
    expect(gen[0]?.verse).toBe('煞用食制身根轻');
  });

  it('T2 煞用印绶：不利财乡伤官为美（官透不入此域）', () => {
    const t2 = assessZhenquanShaQuyun(['庚午', '庚申', '甲子', '癸酉'].map(P));
    expect(t2[0]?.verse).toBe('煞用印绶');
    expect(t2[0]?.quote).toBe('煞用印绶，不利财乡，伤官为美，印绶身旺，俱为福地');
  });

  it('T3 煞用财三分支：去印存食/财足/财未足', () => {
    const qu = assessZhenquanShaQuyun(['戊辰', '庚申', '甲子', '丙寅'].map(P));
    expect(qu[0]?.verse).toBe('煞用食制身根轻'); // 食制域优先（诚实登记域交叠）
    const zu = assessZhenquanShaQuyun(['戊辰', '庚申', '甲子', '戊辰'].map(P));
    expect(zu[0]?.verse).toBe('煞用财足喜食印');
    const wei = assessZhenquanShaQuyun(['戊辰', '庚申', '甲子', '庚午'].map(P));
    expect(wei[0]?.verse).toBe('煞用财未足喜财煞');
  });

  it('T4 煞带正官三分支：身轻/食轻/守清（官透即杂域）', () => {
    const sq = assessZhenquanShaQuyun(['辛卯', '庚申', '甲申', '辛未'].map(P));
    expect(sq[0]?.verse).toBe('煞带正官身轻');
    const shiq = assessZhenquanShaQuyun(['辛巳', '庚申', '甲子', '丙寅'].map(P));
    expect(shiq[0]?.verse).toBe('煞带正官食轻');
    const guard = assessZhenquanShaQuyun(['辛卯', '庚申', '甲子', '癸酉'].map(P));
    expect(guard[0]?.verse).toBe('煞带正官守清');
  });

  it('T5 煞用刃当煞（阳刃支+杀透+无食无印）', () => {
    const t5 = assessZhenquanShaQuyun(['庚午', '庚申', '甲子', '乙卯'].map(P));
    expect(t5[0]?.verse).toBe('煞用刃当煞');
    expect(t5[0]?.quote).toContain('刃轻煞重，则宜制伏');
  });

  it('古例锚：岳统制（去官留煞）/赵员外（煞用刃当）', () => {
    const yue = assessZhenquanShaQuyun(['癸卯', '丁巳', '庚寅', '庚辰'].map(P));
    expect(yue[0]?.verse).toBe('煞带正官食轻'); // 伤官清（制神1透）
    const zhao = assessZhenquanShaQuyun(['戊辰', '甲寅', '戊寅', '戊午'].map(P));
    expect(zhao[0]?.verse).toBe('煞用刃当煞'); // 戊刃午@时
  });

  it('非煞格不出注', () => {
    expect(assessZhenquanShaQuyun(['癸未', '辛酉', '甲寅', '甲子'].map(P))).toHaveLength(0);
  });

  // ── 运层守卫 ──
  const BASE = ['庚午', '庚申', '甲子', '丙寅'];

  it('运层：辛运官混/寅运冲煞提/丙运无守卫', () => {
    expect(assessZhenquanShaQuyunDayun(BASE.map(P), '辛巳')[0]?.verse).toBe('运逢官混');
    expect(assessZhenquanShaQuyunDayun(BASE.map(P), '壬寅').map((w) => w.verse)).toContain('运冲煞提');
    expect(assessZhenquanShaQuyunDayun(BASE.map(P), '丙戌')).toHaveLength(0);
  });

  // ── 语证行号锚 ──
  it('语证 L300-305：6 句引文逐条命中（ziping_zhenquan.txt 1-based）', () => {
    const corpus = readFileSync(resolve(__dirname, '../../docs/gj/txt/ziping_zhenquan.txt'), 'utf-8').split('\n');
    const blob = corpus.slice(299, 305).join('\n');
    const quotes = [
      '煞用食制，煞重食轻则助食，煞轻食重则助煞，煞食均而日主根轻则助身。忌正官之混杂，畏印绶之夺食',
      '煞用印绶，不利财乡，伤官为美，印绶身旺，俱为福地',
      '七煞用财，其以财而去印存食者，不利劫财，伤食皆吉，喜财怕印，透煞亦顺',
      '其以财而助煞不及者，财已足，则喜食印与帮身；财未足，则喜财旺而露煞',
      '煞带正官，不论去官留煞，去煞留官，身轻则喜助身，食轻则喜助食。莫去取清之物，无伤制煞之神',
      '煞无食制而用刃当煞，煞轻刃重则喜助煞，刃轻煞重，则宜制伏，无食可夺，印运何伤？七煞既纯，杂官不利',
    ];
    for (const q of quotes) expect(blob).toContain(q);
  });

  // ── 接线锚 ──
  it('接线：bazi_comprehensive_report.ts B2901 块源锚', () => {
    const src = readFileSync(resolve(__dirname, '../../src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(src).toContain('assessZhenquanShaQuyun');
  });

  // ── 诚实登记锁 ──
  it('诚实登记：重轻频次近似（无量级数值表）+官透即杂域判据', () => {
    const src = readFileSync(resolve(__dirname, '../../src/engine/bazi/bazi_zhenquan_jixiong_chunza.ts'), 'utf-8');
    expect(src).toContain('重轻频次近似');
    expect(src).toContain('官透即杂');
  });
});
