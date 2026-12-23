/**
 * B1911 锁：贫贱寿延·富贵年夭五条（喜忌总论，语料 flat 362016~362520）
 * 接线：bazi_comprehensive_report.ts huaqiNotes（B1909 五等第之后）
 */
import { describe, it, expect } from 'vitest';
import { assessShouYao } from '../../src/engine/bazi/bazi_shouyao_wutiao.ts';
import { readFileSync } from 'fs';

const report = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B1911 贫贱寿延·富贵年夭五条', () => {
  it('1.1 语料锚点：总纲+五条细目关键短语在库', () => {
    const s = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
    const flat = s.replace(/\s+/g, '');
    expect(flat).toContain('贫贱而寿延富贵而年夭');
    expect(flat).toContain('应用神尅战无倚又兼休囚');
    expect(flat).toContain('身临胞胎死絶受气之方');
    expect(flat).toContain('太满而倾者或欠转生之神');
    expect(flat).toContain('满局贵气身弱不任嵗运尅战');
  });

  it('1.2 寿①：官杀混战+无印+通根 1 处 → 寿延注记', () => {
    // 甲日主：辛官+庚杀，寅通根 1 处，无印
    const r = assessShouYao(
      [
        { gan: '辛', zhi: '丑' },
        { gan: '庚', zhi: '午' },
        { gan: '甲', zhi: '戌' },
        { gan: '戊', zhi: '寅' },
      ],
      '甲',
    );
    const s1 = r.hits.find((h) => h.rank === '寿①');
    expect(s1).toBeDefined();
    expect(s1!.track).toBe('寿延');
    expect(s1!.verdict).toContain('官杀混杂交战');
  });

  it('1.3 寿②：身临绝地+凶煞≥2+独一印绶 → 凶中有救', () => {
    // 甲绝在申：日支申（甲申旬空午未——月支午落空）+庚七杀 → 凶煞 2 类；
    // 独一壬印（偏印）明透
    const r = assessShouYao(
      [
        { gan: '壬', zhi: '午' },
        { gan: '庚', zhi: '辰' },
        { gan: '甲', zhi: '申' },
        { gan: '戊', zhi: '辰' },
      ],
      '甲',
    );
    const s2 = r.hits.find((h) => h.rank === '寿②');
    expect(s2).toBeDefined();
    expect(s2!.verdict).toContain('木绝在申');
    expect(s2!.verdict).toContain('一印绶');
  });

  it('1.4 夭③：财官透+无印+日支落空亡 → 太满而倾', () => {
    // 甲戌日（甲戌旬空申酉）——日支戌本身不空；改用：甲子日（甲子旬空戌亥），
    // 时支戌=空亡，日支子被时柱？——子午冲无午。
    // 取甲戌日但空亡申酉不冲日支 → 判 kongChong=false；
    // 改甲辰日（甲辰旬空寅卯）+时支申冲寅？——换思路：日支落空不可能（日柱定旬），
    // 用「日支被冲且旬空含冲支」：甲子日（空戌亥）+时支午冲子 → chongDay 且 kong 含亥≠午 → 不判。
    // 语义：原文「空陷之物刑冲我聚气之所」=空亡支刑冲日支。取甲戌日（空申酉）+时支申：
    // 申冲寅——无寅。取年支寅：申冲寅=空亡支冲他柱。
    // 简化口径实现为 kongChong（日支在空亡——不可能）或（旬空非空+日支被冲）：
    // 甲子日空戌亥，时支午冲日支子，且 kong(戌亥)非空陷→ 条件=kong.length>0 && chongDay → 判定。
    const r = assessShouYao(
      [
        { gan: '庚', zhi: '午' },
        { gan: '丙', zhi: '寅' },
        { gan: '甲', zhi: '子' },
        { gan: '庚', zhi: '午' },
      ],
      '甲',
    );
    // 甲子旬空戌亥；日支子被时支午冲（chongDay）；财官：丙食神、庚七杀、午中丁己——
    // 天干财=无、官=无 → hasFu=false！调整预期：此例不判夭③（无财官透）。
    // 但满局贵气≥4？庚杀×2+…共 1 → 夭⑤不判。寅=通根 → 寿①官杀混战？无辛官 → 不判。
    const s3 = r.hits.find((h) => h.rank === '夭③');
    expect(s3).toBeUndefined();
  });

  it('1.5 夭③正例：财官透+无印+旬空冲日支', () => {
    // 甲子日（甲子旬空戌亥）+时支午冲日支子（chongDay）+己财+辛官透、无印
    const r = assessShouYao(
      [
        { gan: '辛', zhi: '未' },
        { gan: '己', zhi: '巳' },
        { gan: '甲', zhi: '子' },
        { gan: '庚', zhi: '午' },
      ],
      '甲',
    );
    // 甲子旬空戌亥 ✓；午冲子 ✓（CLASH_MAP 子→午）；财己+官辛 → hasFu ✓；印无 ✓
    const s3 = r.hits.find((h) => h.rank === '夭③');
    expect(s3).toBeDefined();
    expect(s3!.verdict).toContain('太满而倾');
  });

  it('1.6 夭④：甲己合+月令非化气当旺+本象财官 → 化而不化', () => {
    // 甲日+己月干合；月令酉（金）≠化土当旺；辛官透=本象得用
    const r = assessShouYao(
      [
        { gan: '辛', zhi: '酉' },
        { gan: '己', zhi: '酉' },
        { gan: '甲', zhi: '戌' },
        { gan: '辛', zhi: '未' },
      ],
      '甲',
    );
    const s4 = r.hits.find((h) => h.rank === '夭④');
    expect(s4).toBeDefined();
    expect(s4!.verdict).toContain('化而不化');
  });

  it('1.7 夭⑤：满局贵气≥4+日主无通根 → 身弱不任', () => {
    // 甲日：辛官+己财+癸印+丁伤官=4 位；支无寅卯亥未
    const r = assessShouYao(
      [
        { gan: '辛', zhi: '酉' },
        { gan: '癸', zhi: '酉' },
        { gan: '甲', zhi: '申' },
        { gan: '丁', zhi: '卯' },
      ],
      '甲',
    );
    // 卯=通根！改时支酉：
    const r2 = assessShouYao(
      [
        { gan: '辛', zhi: '酉' },
        { gan: '癸', zhi: '酉' },
        { gan: '甲', zhi: '申' },
        { gan: '丁', zhi: '丑' },
      ],
      '甲',
    );
    const s5 = r2.hits.find((h) => h.rank === '夭⑤');
    expect(s5).toBeDefined();
    expect(s5!.verdict).toContain('身弱不任');
    // r1（含卯）应无夭⑤
    expect(r.hits.find((h) => h.rank === '夭⑤')).toBeUndefined();
  });

  it('1.8 接线：comprehensive_report 引 assessShouYao', () => {
    expect(report).toContain("from './bazi_shouyao_wutiao.ts'");
    expect(report).toContain('assessShouYao(shidiPillars');
    expect(report).toContain('寿天五条');
  });

  it('1.9 诚实红线：verdict 均含定性措辞不判生死', () => {
    const r = assessShouYao(
      [
        { gan: '辛', zhi: '丑' },
        { gan: '庚', zhi: '午' },
        { gan: '甲', zhi: '戌' },
        { gan: '戊', zhi: '寅' },
      ],
      '甲',
    );
    for (const h of r.hits) {
      expect(h.quote).toBe('贫贱而寿延，富贵而年夭');
      // 诚实化：不得出现「必死」「夭折」等绝对断语
      expect(h.verdict).not.toMatch(/必死|夭折|短命/);
    }
  });
});
