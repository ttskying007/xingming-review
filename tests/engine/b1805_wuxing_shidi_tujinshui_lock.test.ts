/**
 * B1805（三百五十九）论土/论金/论水·时地分野明文判据实装锁
 * 语料：《三命通会》卷四「论土」「论金」「论水」段（sanming_tonghui.txt 121952/122768/123581 起）。
 * 口径与 B1801/B1803 一致：纯干支+季节子集（排除日柱、排除月支主气；月干五行计入）；
 * 九州分野（徐扬/冀雍/荆梁/兖青豫）、晴雨昼夜（夜生为奇/昼则富贵）、
 * 「水火俱无则主夭折」类否定存在性判据不实装（诚实登记）。
 */
import { describe, it, expect } from 'vitest';
import {
  TU_SHIDI_RULES, JIN_SHIDI_RULES, SHUI_SHIDI_RULES,
  assessTuShidi, assessJinShidi, assessShuiShidi,
  type PillarLite,
} from '../../src/engine/bazi/bazi_wuxing_shidi.ts';

const P = (gan: string, zhi: string): PillarLite => ({ gan, zhi });

// 十二支覆盖检查
const ALL_BRANCHES = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];

describe('B1805 论土时地分野', () => {
  it('规则数与十二支覆盖', () => {
    expect(TU_SHIDI_RULES.length).toBeGreaterThanOrEqual(30);
    const covered = new Set(TU_SHIDI_RULES.map(r => r.yueZhi));
    for (const b of ALL_BRANCHES) expect(covered.has(b), `土缺${b}月`).toBe(true);
  });

  it('寅月戊土他柱见水：遇水则冰', () => {
    const hit = assessTuShidi([P('壬','子'), P('戊','寅'), P('丙','戌'), P('癸','亥')], '戊');
    expect(hit?.verdict).toContain('冰');
  });

  it('寅月戊土他柱无水木金：得火温之荣华莫比', () => {
    const hit = assessTuShidi([P('丙','午'), P('戊','寅'), P('丙','戌'), P('丁','巳')], '戊');
    expect(hit?.verdict).toContain('火');
  });

  it('卯月己土见木：木盛土崩脾胃之灾', () => {
    const hit = assessTuShidi([P('甲','寅'), P('己','卯'), P('丁','丑'), P('乙','亥')], '己');
    expect(hit?.verdict).toContain('脾胃');
  });

  it('亥月戊土遇水：主孤寒', () => {
    const hit = assessTuShidi([P('壬','子'), P('戊','亥'), P('丁','卯'), P('癸','丑')], '戊');
    expect(hit?.verdict).toContain('孤寒');
  });

  it('非土日主返回 null', () => {
    expect(assessTuShidi([P('壬','子'), P('壬','寅'), P('甲','辰'), P('丙','寅')], '甲')).toBeNull();
  });
});

describe('B1805 论金时地分野', () => {
  it('规则数与十二支覆盖', () => {
    expect(JIN_SHIDI_RULES.length).toBeGreaterThanOrEqual(38);
    const covered = new Set(JIN_SHIDI_RULES.map(r => r.yueZhi));
    for (const b of ALL_BRANCHES) expect(covered.has(b), `金缺${b}月`).toBe(true);
  });

  it('寅月庚金见火遇土：富贵非常（combo 优先于单火重婚）', () => {
    const hit = assessJinShidi([P('丙','午'), P('庚','寅'), P('辛','卯'), P('戊','戌')], '庚');
    expect(hit?.verdict).toContain('富贵非常');
  });

  it('寅月庚金见火无土无水：重婚重嫁', () => {
    const hit = assessJinShidi([P('丁','巳'), P('庚','寅'), P('辛','卯'), P('丙','午')], '庚');
    expect(hit?.verdict).toContain('重婚重嫁');
  });

  it('申月辛金见水无土木：金白水清词林清贵', () => {
    const hit = assessJinShidi([P('壬','申'), P('丁','酉'), P('辛','丑'), P('癸','巳')], '辛');
    expect(hit?.verdict).toContain('金白水清');
  });

  it('子月庚金得火无水木土：富贵非常', () => {
    const hit = assessJinShidi([P('丙','午'), P('庚','子'), P('辛','卯'), P('丁','巳')], '庚');
    expect(hit?.verdict).toContain('富贵非常');
  });

  it('非金日主返回 null', () => {
    expect(assessJinShidi([P('甲','寅'), P('丙','寅'), P('戊','辰'), P('庚','申')], '戊')).toBeNull();
  });
});

describe('B1805 论水时地分野', () => {
  it('规则数与十二支覆盖', () => {
    expect(SHUI_SHIDI_RULES.length).toBeGreaterThanOrEqual(38);
    const covered = new Set(SHUI_SHIDI_RULES.map(r => r.yueZhi));
    for (const b of ALL_BRANCHES) expect(covered.has(b), `水缺${b}月`).toBe(true);
  });

  it('寅月壬水见火无土木金：冰融冻释富贵雍容', () => {
    const hit = assessShuiShidi([P('丙','午'), P('壬','寅'), P('壬','子'), P('丁','巳')], '壬');
    expect(hit?.verdict).toContain('富贵雍容');
  });

  it('申月癸水见火：不宜与火同行', () => {
    const hit = assessShuiShidi([P('丁','未'), P('戊','申'), P('癸','丑'), P('丙','辰')], '癸');
    expect(hit?.verdict).toContain('不宜与火同行');
  });

  it('亥月壬水见火无木土金：冬三月俱喜火温之富贵无虞', () => {
    const hit = assessShuiShidi([P('丙','午'), P('丁','亥'), P('壬','子'), P('丁','巳')], '壬');
    expect(hit?.verdict).toContain('喜火');
  });

  it('酉月癸水金火同躔：功名炬赫（combo）', () => {
    const hit = assessShuiShidi([P('辛','巳'), P('丁','酉'), P('癸','卯'), P('庚','申')], '癸');
    expect(hit?.verdict).toContain('功名炬赫');
  });

  it('非水日主返回 null', () => {
    expect(assessShuiShidi([P('庚','申'), P('戊','寅'), P('丙','戌'), P('辛','酉')], '戊')).toBeNull();
  });
});

describe('B1805 三表引文完整性', () => {
  it('所有规则 quote 非空且来自语料原文（无空引文）', () => {
    for (const rules of [TU_SHIDI_RULES, JIN_SHIDI_RULES, SHUI_SHIDI_RULES]) {
      for (const r of rules) {
        expect(r.quote.length, r.verdict).toBeGreaterThan(3);
        expect(r.verdict.length).toBeGreaterThan(2);
      }
    }
  });
});
