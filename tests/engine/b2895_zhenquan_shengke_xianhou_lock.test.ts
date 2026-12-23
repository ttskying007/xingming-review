/**
 * B2895 锁：子平真诠·论生克先后分吉凶（L166-172）
 * 语料：docs/gj/txt/ziping_zhenquan.txt L166-172（逐字核验）
 * 实装：src/engine/bazi/bazi_zhenquan_jixiong_chunza.ts assessZhenquanShengkeXianhou
 *   R1-R4 同格同神柱序先后 4 对吉凶判（通则：时位之神主晚运结局——时位救应则吉、破格则凶）
 *   R5 伤因财间/官伤无隔（L170 财格透官伤域，财隔→小贵/无隔→格破，印隔互斥归 R6）
 *   R6 不愁隔印之伤/伤印无隔（L171 透官伤印域，印隔→许贵/无隔→贵绝）
 * 诚实不装：L172 通例（印畏财破/财惧比劫/食伤忌枭印）为泛化指引 R1-R4 已按格域覆盖不出总纲注
 * 重复审查：B2313/B2315 三命通会论生尅制化=先干次位/支神前气域（sanming_tonghui.txt @373786），
 *   与本章「同格同神、柱序先后殊途」不同语域不重叠；B2437 生克复域、B220 格局成败不涉柱序。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assessZhenquanShengkeXianhou } from '../../src/engine/bazi/bazi_zhenquan_jixiong_chunza.ts';

const ROOT = resolve(__dirname, '../..');
const CORPUS = readFileSync(resolve(ROOT, 'docs/gj/txt/ziping_zhenquan.txt'), 'utf-8').split('\n');

describe('B2895 子平真诠·论生克先后分吉凶（L166-172）', () => {
  it('语料行号在位：L166 丁先戊后 / L167 己先癸后 / L168 庚先丙后 / L169 癸先辛后 / L170 伤因财间 / L171 不愁隔戊之壬 / L172 通例', () => {
    expect(CORPUS[165]).toContain('同是财伤并透，而先后有殊');
    expect(CORPUS[165]).toContain('丁先戊后');
    expect(CORPUS[166]).toContain('贪财坏印，而先后有殊');
    expect(CORPUS[166]).toContain('己先癸后');
    expect(CORPUS[167]).toContain('财枭并透，而先后有殊');
    expect(CORPUS[167]).toContain('庚先丙后');
    expect(CORPUS[168]).toContain('财食并透，而先后大殊');
    expect(CORPUS[168]).toContain('癸先辛后');
    expect(CORPUS[169]).toContain('伤因财间');
    expect(CORPUS[170]).toContain('不愁隔戊之壬');
    expect(CORPUS[171]).toContain('印畏财破');
  });

  it('R1 官格·伤先财后（时财解伤）→ 后运必有结局（真锚：丁卯年癸酉月甲辰日戊辰时，甲日酉月正官格）', () => {
    const notes = assessZhenquanShengkeXianhou([
      { gan: '丁', zhi: '卯' }, { gan: '癸', zhi: '酉' }, { gan: '甲', zhi: '辰' }, { gan: '戊', zhi: '辰' },
    ]);
    expect(notes).toHaveLength(1);
    expect(notes[0].verse).toBe('官格伤先财后');
    expect(notes[0].verdict).toContain('后运必有结局');
    expect(notes[0].quote).toContain('丁先戊后');
  });

  it('R1 官格·财先伤在时（时伤破官）→ 终无结局（真锚：戊申年癸酉月甲辰日丁卯时）', () => {
    const notes = assessZhenquanShengkeXianhou([
      { gan: '戊', zhi: '申' }, { gan: '癸', zhi: '酉' }, { gan: '甲', zhi: '辰' }, { gan: '丁', zhi: '卯' },
    ]);
    expect(notes).toHaveLength(1);
    expect(notes[0].verse).toBe('官格财先伤在时');
    expect(notes[0].verdict).toContain('终无结局');
    expect(notes[0].quote).toContain('戊先而丁后时');
  });

  it('R2 印格·财先印在时（时印归位）→ 稍顺晚境（真锚：甲戌年己丑月庚申日戊寅时，庚日丑月正印格）', () => {
    const notes = assessZhenquanShengkeXianhou([
      { gan: '甲', zhi: '戌' }, { gan: '己', zhi: '丑' }, { gan: '庚', zhi: '申' }, { gan: '戊', zhi: '寅' },
    ]);
    expect(notes).toHaveLength(1);
    expect(notes[0].verse).toBe('印格财先印在时');
    expect(notes[0].verdict).toContain('稍顺晚境');
    expect(notes[0].quote).toContain('己先癸后');
  });

  it('R2 印格·印先财在时（时财坏印）→ 晚景亦悴（真锚：戊申年己丑月庚申日甲申时）', () => {
    const notes = assessZhenquanShengkeXianhou([
      { gan: '戊', zhi: '申' }, { gan: '己', zhi: '丑' }, { gan: '庚', zhi: '申' }, { gan: '甲', zhi: '申' },
    ]);
    expect(notes).toHaveLength(1);
    expect(notes[0].verse).toBe('印格印先财在时');
    expect(notes[0].verdict).toContain('晚景亦悴');
    expect(notes[0].quote).toContain('癸先而己在时');
  });

  it('R3 食格·枭先财后（时财制枭护食）→ 晚运必亨（真锚：庚子年壬寅月壬子日丙午时，壬日寅月食神格）', () => {
    const notes = assessZhenquanShengkeXianhou([
      { gan: '庚', zhi: '子' }, { gan: '壬', zhi: '寅' }, { gan: '壬', zhi: '子' }, { gan: '丙', zhi: '午' },
    ]);
    expect(notes).toHaveLength(1);
    expect(notes[0].verse).toBe('食格枭先财后');
    expect(notes[0].verdict).toContain('晚运必亨');
    expect(notes[0].quote).toContain('庚先丙后');
  });

  it('R3 食格·财先枭在时（时枭夺食）→ 富贵两空（真锚：丙午年壬寅月壬子日庚戌时）', () => {
    const notes = assessZhenquanShengkeXianhou([
      { gan: '丙', zhi: '午' }, { gan: '壬', zhi: '寅' }, { gan: '壬', zhi: '子' }, { gan: '庚', zhi: '戌' },
    ]);
    expect(notes).toHaveLength(1);
    expect(notes[0].verse).toBe('食格财先枭在时');
    expect(notes[0].verdict).toContain('富贵两空');
    expect(notes[0].quote).toContain('丙先而庚在时');
  });

  it('R4 煞格·财先食后（时食制煞）→ 不失大贵（真锚：癸未年乙卯月己卯日辛未时，己日卯月七杀格）', () => {
    const notes = assessZhenquanShengkeXianhou([
      { gan: '癸', zhi: '未' }, { gan: '乙', zhi: '卯' }, { gan: '己', zhi: '卯' }, { gan: '辛', zhi: '未' },
    ]);
    expect(notes).toHaveLength(1);
    expect(notes[0].verse).toBe('煞格财先食后');
    expect(notes[0].verdict).toContain('不失大贵');
    expect(notes[0].quote).toContain('癸先辛后');
  });

  it('R4 煞格·食先财在时（时财党煞）→ 兼难永寿（真锚：辛未年乙卯月己卯日癸酉时）', () => {
    const notes = assessZhenquanShengkeXianhou([
      { gan: '辛', zhi: '未' }, { gan: '乙', zhi: '卯' }, { gan: '己', zhi: '卯' }, { gan: '癸', zhi: '酉' },
    ]);
    expect(notes).toHaveLength(1);
    expect(notes[0].verse).toBe('煞格食先财在时');
    expect(notes[0].verdict).toContain('兼难永寿');
    expect(notes[0].quote).toContain('辛先而癸在时');
  });

  it('R5 财格·伤因财间（财隔官伤之间）→ 间有小贵（例锚：癸巳年辛酉月丙申日己亥时，丙日酉月正财格）', () => {
    const notes = assessZhenquanShengkeXianhou([
      { gan: '癸', zhi: '巳' }, { gan: '辛', zhi: '酉' }, { gan: '丙', zhi: '申' }, { gan: '己', zhi: '亥' },
    ]);
    expect(notes).toHaveLength(1);
    expect(notes[0].verse).toBe('伤因财间');
    expect(notes[0].verdict).toContain('间有小贵');
    expect(notes[0].quote).toContain('伤因财间');
  });

  it('R5 财格·官伤无隔（官伤相邻财印俱不透）→ 格尽破（例锚：壬戌年己酉月丙辰日癸巳时）', () => {
    const notes = assessZhenquanShengkeXianhou([
      { gan: '壬', zhi: '戌' }, { gan: '己', zhi: '酉' }, { gan: '丙', zhi: '辰' }, { gan: '癸', zhi: '巳' },
    ]);
    expect(notes).toHaveLength(1);
    expect(notes[0].verse).toBe('官伤无隔格破');
    expect(notes[0].verdict).toContain('格尽破');
    expect(notes[0].quote).toContain('中无辛隔');
  });

  it('R6 劫月·不愁隔印之伤（印隔伤护官）→ 格亦许贵（例锚：壬子年戊申月辛丑日丙申时，辛日申月劫财域）', () => {
    const notes = assessZhenquanShengkeXianhou([
      { gan: '壬', zhi: '子' }, { gan: '戊', zhi: '申' }, { gan: '辛', zhi: '丑' }, { gan: '丙', zhi: '申' },
    ]);
    expect(notes).toHaveLength(1);
    expect(notes[0].verse).toBe('不愁隔印之伤');
    expect(notes[0].verdict).toContain('格亦许贵');
    expect(notes[0].quote).toContain('不愁隔戊之壬');
  });

  it('R6 劫月·伤印无隔（官伤相邻）→ 无望其贵（例锚：丙子年壬申月辛丑日戊戌时）', () => {
    const notes = assessZhenquanShengkeXianhou([
      { gan: '丙', zhi: '子' }, { gan: '壬', zhi: '申' }, { gan: '辛', zhi: '丑' }, { gan: '戊', zhi: '戌' },
    ]);
    expect(notes).toHaveLength(1);
    expect(notes[0].verse).toBe('伤印无隔贵绝');
    expect(notes[0].verdict).toContain('无望其贵');
    expect(notes[0].quote).toContain('壬能克丙');
  });

  it('R5/R6 互斥实证：官伤之间有印隔时不出破格注而出许贵注（印隔盘：癸未年乙酉月丙戌日己丑时）', () => {
    const notes = assessZhenquanShengkeXianhou([
      { gan: '癸', zhi: '未' }, { gan: '乙', zhi: '酉' }, { gan: '丙', zhi: '戌' }, { gan: '己', zhi: '丑' },
    ]);
    // 官(癸@0)伤(己@3)之间印(乙@1)隔在位 → L171 不愁隔印之伤许贵，不套 L170 破格（互斥口径实证）
    expect(notes.map((n) => n.verse)).toEqual(['不愁隔印之伤']);
  });

  it('引语 10 条扁平后全库唯一（防跨章重复装）', () => {
    const anchors: Array<Array<{ gan: string; zhi: string }>> = [
      [{ gan: '丁', zhi: '卯' }, { gan: '癸', zhi: '酉' }, { gan: '甲', zhi: '辰' }, { gan: '戊', zhi: '辰' }],
      [{ gan: '戊', zhi: '申' }, { gan: '癸', zhi: '酉' }, { gan: '甲', zhi: '辰' }, { gan: '丁', zhi: '卯' }],
      [{ gan: '甲', zhi: '戌' }, { gan: '己', zhi: '丑' }, { gan: '庚', zhi: '申' }, { gan: '戊', zhi: '寅' }],
      [{ gan: '戊', zhi: '申' }, { gan: '己', zhi: '丑' }, { gan: '庚', zhi: '申' }, { gan: '甲', zhi: '申' }],
      [{ gan: '庚', zhi: '子' }, { gan: '壬', zhi: '寅' }, { gan: '壬', zhi: '子' }, { gan: '丙', zhi: '午' }],
      [{ gan: '丙', zhi: '午' }, { gan: '壬', zhi: '寅' }, { gan: '壬', zhi: '子' }, { gan: '庚', zhi: '戌' }],
      [{ gan: '癸', zhi: '未' }, { gan: '乙', zhi: '卯' }, { gan: '己', zhi: '卯' }, { gan: '辛', zhi: '未' }],
      [{ gan: '辛', zhi: '未' }, { gan: '乙', zhi: '卯' }, { gan: '己', zhi: '卯' }, { gan: '癸', zhi: '酉' }],
      [{ gan: '癸', zhi: '巳' }, { gan: '辛', zhi: '酉' }, { gan: '丙', zhi: '申' }, { gan: '己', zhi: '亥' }],
      [{ gan: '壬', zhi: '戌' }, { gan: '己', zhi: '酉' }, { gan: '丙', zhi: '辰' }, { gan: '癸', zhi: '巳' }],
      [{ gan: '壬', zhi: '子' }, { gan: '戊', zhi: '申' }, { gan: '辛', zhi: '丑' }, { gan: '丙', zhi: '申' }],
      [{ gan: '丙', zhi: '子' }, { gan: '壬', zhi: '申' }, { gan: '辛', zhi: '丑' }, { gan: '戊', zhi: '戌' }],
    ];
    const quotes = anchors.flatMap((p) => assessZhenquanShengkeXianhou(p).map((n) => n.quote));
    expect(quotes).toHaveLength(12);
    expect(new Set(quotes).size).toBe(12);
  });

  it('L172 通例不出总纲注（诚实不装：R1-R4 已按格域覆盖）', () => {
    const verses = new Set<string>(['印畏财破', '财惧比劫', '食伤忌枭印']);
    const anchors: Array<Array<{ gan: string; zhi: string }>> = [
      [{ gan: '丁', zhi: '卯' }, { gan: '癸', zhi: '酉' }, { gan: '甲', zhi: '辰' }, { gan: '戊', zhi: '辰' }],
      [{ gan: '甲', zhi: '戌' }, { gan: '己', zhi: '丑' }, { gan: '庚', zhi: '申' }, { gan: '戊', zhi: '寅' }],
      [{ gan: '庚', zhi: '子' }, { gan: '壬', zhi: '寅' }, { gan: '壬', zhi: '子' }, { gan: '丙', zhi: '午' }],
      [{ gan: '癸', zhi: '未' }, { gan: '乙', zhi: '卯' }, { gan: '己', zhi: '卯' }, { gan: '辛', zhi: '未' }],
    ];
    for (const p of anchors) {
      for (const n of assessZhenquanShengkeXianhou(p)) expect(verses.has(n.verse)).toBe(false);
    }
  });

  it('接线：bazi_comprehensive_report.ts 已 push【子平真诠·生克先后·…】', () => {
    const src = readFileSync(resolve(ROOT, 'src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(src).toContain('assessZhenquanShengkeXianhou');
    expect(src).toContain('【子平真诠·生克先后·${zxh.verse}】');
  });

  it('模块头注已更新：L166-172 从诚实不装清单移入已装清单', () => {
    const src = readFileSync(resolve(ROOT, 'src/engine/bazi/bazi_zhenquan_jixiong_chunza.ts'), 'utf-8');
    expect(src).toContain('B2895（L166-172 论生克先后分吉凶）已装于本文件');
    expect(src).not.toContain('诚实不装（L166-172');
  });

  it('B2891 锁已演进：未装声明改为已装指向', () => {
    const lock = readFileSync(resolve(ROOT, 'tests/engine/b2891_zhenquan_chunza_jixiong_lock.test.ts'), 'utf-8');
    expect(lock).toContain('已由 B2895 装于同模块');
    expect(lock).not.toContain('未装——grep 引擎零命中');
  });
});
