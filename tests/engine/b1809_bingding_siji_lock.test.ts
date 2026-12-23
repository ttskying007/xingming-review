/**
 * B1809（三百六十三）论丙丁·十干四季用神测试锁
 * 语料：《三命通会》卷四「论丙丁」（sanming_tonghui.txt 128401~131164）。
 * 口径同 B1807：语序首条命中；排除日柱+月支主气（月干计入）；地支五行各计 1。
 * 不实装（诚实登记，勿伪造）：炎上倒冲/飞晶拱禄类象格细节、行运吉凶、命例引证、
 * 日时特殊格（丙申日壬辰时等）。
 */
import { describe, expect, it } from 'vitest';
import {
  BINGDING_SIJI_RULES,
  assessBingDingSiji,
  type PillarLite,
} from '../../src/engine/bazi/bazi_wuxing_shidi.ts';

const P = (s: string): PillarLite => ({ gan: s[0], zhi: s[1] });
const p4 = (a: string, b: string, c: string, d: string): PillarLite[] => [P(a), P(b), P(c), P(d)];

describe('B1809 论丙丁·十干四季用神', () => {
  it('规则库规模：36 条、覆盖十二支、quote/verdict 完整', () => {
    expect(BINGDING_SIJI_RULES.length).toBe(36);
    const byMonth = new Map<string, number>();
    for (const r of BINGDING_SIJI_RULES) {
      byMonth.set(r.yueZhi, (byMonth.get(r.yueZhi) || 0) + 1);
      expect(r.verdict.length).toBeGreaterThan(2);
      expect(r.quote.length).toBeGreaterThan(2);
    }
    expect([...byMonth.keys()].sort()).toEqual(
      ['丑', '子', '寅', '辰', '巳', '午', '未', '申', '戌', '亥', '卯', '酉'].sort(),
    );
    // 分月条数：寅卯巳午辰未申戌亥子各3、酉2、丑4
    expect(byMonth.get('酉')).toBe(2);
    expect(byMonth.get('丑')).toBe(4);
    expect(byMonth.get('寅')).toBe(3);
    expect(byMonth.get('亥')).toBe(3);
  });

  it('日主过滤：丙/丁以外返回 null', () => {
    expect(assessBingDingSiji(p4('甲子', '丙寅', '戊午', '庚午'), '甲')).toBeNull();
    expect(assessBingDingSiji(p4('甲子', '丙寅', '乙卯', '庚午'), '乙')).toBeNull();
    expect(assessBingDingSiji(p4('甲子', '丙寅', '戊午', '庚午'), '戊')).toBeNull();
  });

  it('寅月：丁壬合化优先于水多印浮（语序）', () => {
    const hit = assessBingDingSiji(p4('壬子', '壬寅', '丁卯', '丙午'), '丁');
    expect(hit).not.toBeNull();
    expect(hit!.verdict).toContain('丁壬合化');
  });

  it('寅月：水≥2 印浮（丙日）', () => {
    const hit = assessBingDingSiji(p4('壬子', '壬寅', '丙子', '癸亥'), '丙');
    expect(hit!.verdict).toContain('印浮');
  });

  it('寅月：无水兜底木印当令不忌虚金', () => {
    const hit = assessBingDingSiji(p4('甲寅', '甲寅', '丙申', '庚寅'), '丙');
    expect(hit!.verdict).toContain('木印当令');
  });

  it('巳月：金水相逢富贵论', () => {
    const hit = assessBingDingSiji(p4('庚辰', '辛巳', '丙戌', '甲午'), '丙');
    expect(hit!.verdict).toContain('金水');
  });

  it('巳月：无金水土→无格局兜底（诚实）', () => {
    const hit = assessBingDingSiji(p4('甲寅', '丁巳', '丙寅', '丙寅'), '丙');
    expect(hit!.verdict).toContain('不吉');
  });

  it('巳月：戊己为用', () => {
    const hit = assessBingDingSiji(p4('戊辰', '丁巳', '丙寅', '戊戌'), '丙');
    expect(hit!.verdict).toContain('戊己为用');
  });

  it('午月：丁日元自旺支土为用优先于金水（语序）', () => {
    const hit = assessBingDingSiji(p4('庚午', '壬午', '丁丑', '庚子'), '丁');
    expect(hit!.verdict).toContain('支土为用');
  });

  it('午月：丙取金水', () => {
    const hit = assessBingDingSiji(p4('壬子', '戊午', '丙申', '甲午'), '丙');
    expect(hit!.verdict).toContain('金水');
  });

  it('辰月：寅午戌时伤官从土入格（B1807 诚实缺口对照——丙丁辰月非 null）', () => {
    const hit = assessBingDingSiji(p4('甲辰', '戊辰', '丙寅', '庚寅'), '丙');
    expect(hit!.verdict).toContain('寅午戌时');
  });

  it('辰月：土透亦吉不忌官星', () => {
    const hit = assessBingDingSiji(p4('甲辰', '戊辰', '丙子', '甲申'), '丙');
    expect(hit!.verdict).toContain('土透亦吉');
  });

  it('辰月：无土→卯未随乙反伤', () => {
    const hit = assessBingDingSiji(p4('乙卯', '甲辰', '丙寅', '乙卯'), '丙');
    expect(hit!.verdict).toContain('反伤');
  });

  it('未月：寅午戌时入格', () => {
    const hit = assessBingDingSiji(p4('甲午', '辛未', '丙戌', '庚寅'), '丙');
    expect(hit!.verdict).toContain('寅午戌时');
  });

  it('申月：戊己食神制煞', () => {
    const hit = assessBingDingSiji(p4('戊辰', '戊申', '丙子', '壬辰'), '丙');
    expect(hit!.verdict).toContain('制煞');
  });

  it('申月：丁官煞财重行南则吉', () => {
    const hit = assessBingDingSiji(p4('甲午', '庚申', '丁卯', '庚寅'), '丁');
    expect(hit!.verdict).toContain('官煞财重');
  });

  it('酉月：丙死财多秀而不实', () => {
    const hit = assessBingDingSiji(p4('丁卯', '癸酉', '丙寅', '庚寅'), '丙');
    expect(hit!.verdict).toContain('秀而不实');
  });

  it('酉月：丁弃命就财', () => {
    const hit = assessBingDingSiji(p4('丁卯', '癸酉', '丁卯', '庚子'), '丁');
    expect(hit!.verdict).toContain('弃命就财');
  });

  it('戌月：庚辛为用（不见木水官煞）', () => {
    const hit = assessBingDingSiji(p4('戊午', '庚戌', '丙申', '庚辰'), '丙');
    expect(hit!.verdict).toContain('庚辛为用');
  });

  it('戌月：甲乙壬癸破用', () => {
    const hit = assessBingDingSiji(p4('甲午', '庚戌', '丙寅', '壬辰'), '丙');
    expect(hit!.verdict).toContain('破用');
  });

  it('亥月：丁寅时正化格', () => {
    const hit = assessBingDingSiji(p4('庚午', '乙亥', '丁卯', '壬寅'), '丁');
    expect(hit!.verdict).toContain('正化格');
  });

  it('亥月：水≥2 从化作上命', () => {
    const hit = assessBingDingSiji(p4('壬子', '乙亥', '丙寅', '壬子'), '丙');
    expect(hit!.verdict).toContain('从化');
  });

  it('子月：水≥2 从杀', () => {
    const hit = assessBingDingSiji(p4('壬子', '庚子', '丙子', '壬辰'), '丙');
    expect(hit!.verdict).toContain('从杀');
  });

  it('子月：丙柱无壬亥申以财官论', () => {
    const hit = assessBingDingSiji(p4('甲午', '庚子', '丙寅', '甲午'), '丙');
    expect(hit!.verdict).toContain('财官论');
  });

  it('丑月：戊己为用', () => {
    const hit = assessBingDingSiji(p4('甲午', '丁丑', '丙寅', '戊戌'), '丙');
    expect(hit!.verdict).toContain('戊己为用');
  });

  it('接线锁：bazi_comprehensive_report 引用 assessBingDingSiji 并标注《三命通会》论丙丁', async () => {
    const src = await import('fs').then(fs =>
      fs.promises.readFile('src/engine/bazi/bazi_comprehensive_report.ts', 'utf8'),
    );
    expect(src).toContain('assessBingDingSiji');
    expect(src).toContain('论丙丁');
  });
});
