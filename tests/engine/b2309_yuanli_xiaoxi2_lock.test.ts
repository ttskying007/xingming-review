/** B2309 锁：元理消息赋批二（五行性情/组合域十五判） */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanliXiaoxi } from '../../src/engine/bazi/bazi_yuanli_xiaoxi';

describe('B2309 元理消息赋批二', () => {
  it('r1 五行性情四判（木盛/水旺/金坚/土薄）', () => {
    const d = assessYuanliXiaoxi({ wsTotal: 50, dayGan: '甲',
      pillars: [{ gan: '甲', zhi: '子' }, { gan: '壬', zhi: '亥' }, { gan: '甲', zhi: '卯' }, { gan: '壬', zhi: '亥' }] });
    expect(d.find((n) => n.verse === '木盛多仁')?.quote).toBe('木盛多仁');
    expect(d.find((n) => n.verse === '水旺有智')?.quote).toBe('水旺居垣须有智');
    // 金0土0 → 土薄；金坚不触发
    expect(d.find((n) => n.verse === '土薄寡信')?.quote).toBe('土薄寡信');
    expect(d.find((n) => n.verse === '金坚主义')).toBeUndefined();
  });
  it('r2 财神被劫+地支财伏', () => {
    // 甲日财=戊己：戊透+比劫甲乙透
    const d = assessYuanliXiaoxi({ wsTotal: 50, dayGan: '甲',
      pillars: [{ gan: '戊', zhi: '辰' }, { gan: '乙', zhi: '丑' }, { gan: '甲', zhi: '子' }, { gan: '乙', zhi: '酉' }] });
    expect(d.find((n) => n.verse === '财神被劫')?.quote).toBe('孤寡者，只为财神被劫');
    // 财不透而支藏财≥2：辰丑藏戊
    const d2 = assessYuanliXiaoxi({ wsTotal: 50, dayGan: '甲',
      pillars: [{ gan: '乙', zhi: '丑' }, { gan: '丁', zhi: '卯' }, { gan: '甲', zhi: '辰' }, { gan: '丁', zhi: '卯' }] });
    expect(d2.find((n) => n.verse === '地支财伏')?.quote).toBe('地支财伏，暗生者奇');
  });
  it('r3 丙子辛卯+日时卯酉+戌亥+亥卯', () => {
    const d = assessYuanliXiaoxi({ wsTotal: 50, dayGan: '辛',
      pillars: [{ gan: '丙', zhi: '子' }, { gan: '辛', zhi: '卯' }, { gan: '辛', zhi: '酉' }, { gan: '丁', zhi: '亥' }] });
    // 日支酉时支亥不构成卯酉对；丙子+辛卯整柱 → 滚浪；戌亥：有亥无戌
    expect(d.find((n) => n.verse === '丙辛滚浪')?.quote).toBe('丙子辛卯相逢，荒淫滚浪');
    expect(d.find((n) => n.verse === '戌亥敬神')).toBeUndefined();
    const d2 = assessYuanliXiaoxi({ wsTotal: 50, dayGan: '甲',
      pillars: [{ gan: '甲', zhi: '戌' }, { gan: '乙', zhi: '亥' }, { gan: '甲', zhi: '卯' }, { gan: '丁', zhi: '酉' }] });
    expect(d2.find((n) => n.verse === '戌亥敬神')?.quote).toBe('平生敬信神祇，造化因逢戌亥');
    expect(d2.find((n) => n.verse === '日时卯酉')?.quote).toBe('日时相逢卯酉，始生必主迂移');
    expect(d2.find((n) => n.verse === '龙藏亥卯')?.quote).toBe('龙藏亥卯，经商利络丝绵');
  });
  it('r4 财印混杂+偏正浊乱', () => {
    // 甲日：财=戊己、印=壬癸、正财=己、偏印=壬
    const d = assessYuanliXiaoxi({ wsTotal: 50, dayGan: '甲',
      pillars: [{ gan: '己', zhi: '丑' }, { gan: '壬', zhi: '子' }, { gan: '甲', zhi: '辰' }, { gan: '戊', zhi: '戌' }] });
    // 财(己戊)透+印(壬)透 → 混杂；正财己+偏财戊同透 → 浊乱
    expect(d.find((n) => n.verse === '财印混杂')?.quote).toBe('财印混杂，终为困穷');
    expect(d.find((n) => n.verse === '偏正浊乱')?.quote).toBe('偏正浊乱，必致伤残');
    // 印混域反例：只有正印无财 → 不触发
    const d2 = assessYuanliXiaoxi({ wsTotal: 50, dayGan: '甲',
      pillars: [{ gan: '癸', zhi: '子' }, { gan: '丁', zhi: '卯' }, { gan: '甲', zhi: '辰' }, { gan: '丁', zhi: '卯' }] });
    expect(d2.find((n) => n.verse === '财印混杂')).toBeUndefined();
  });
  it('r5 癸戊合+庚逢丙扰+日坐沐浴', () => {
    const d = assessYuanliXiaoxi({ wsTotal: 50, dayGan: '癸',
      pillars: [{ gan: '戊', zhi: '子' }, { gan: '壬', zhi: '子' }, { gan: '癸', zhi: '卯' }, { gan: '壬', zhi: '子' }] });
    // 癸日戊透 → 合；癸坐卯：癸长生卯? 癸长生在卯→非沐浴
    expect(d.find((n) => n.verse === '癸戊合')?.quote).toBe('癸从戊合，少长无情，多有不仁');
    const d2 = assessYuanliXiaoxi({ wsTotal: 50, dayGan: '庚',
      pillars: [{ gan: '丙', zhi: '子' }, { gan: '戊', zhi: '子' }, { gan: '庚', zhi: '子' }, { gan: '丙', zhi: '子' }] });
    // 庚沐浴在午，坐子非沐浴
    expect(d2.find((n) => n.verse === '庚逢丙扰')?.quote).toBe('庚逢丙扰，岂知遇正官，却无俸禄');
    expect(d2.find((n) => n.verse === '日坐沐浴')).toBeUndefined();
    const d3 = assessYuanliXiaoxi({ wsTotal: 50, dayGan: '甲',
      pillars: [{ gan: '甲', zhi: '戌' }, { gan: '丁', zhi: '卯' }, { gan: '甲', zhi: '子' }, { gan: '丁', zhi: '卯' }] });
    // 甲沐浴在子 → 日坐子=沐浴
    expect(d3.find((n) => n.verse === '日坐沐浴')?.quote).toBe('日犯裸形沐浴，浊滥淫娼');
  });
  it('r6 引语核验+接线复用', () => {
    const { execSync } = require('node:child_process') as any;
    const out = execSync(`python -c "import re,sys;sys.stdout.reconfigure(encoding='utf-8');s=open('docs/gj/txt/yuanhai_ziping.txt',encoding='utf-8').read();flat=''.join(re.findall(r'[\u4e00-\u9fff]',s));qs=['土薄寡信','水旺居垣须有智','金坚主义却能为','孤寡者只为财神被劫','丙子辛卯相逢荒淫滚浪','日时相逢卯酉始生必主迂移','平生敬信神祇造化因逢戌亥','龙藏亥卯经商利络丝绵','财印混杂终为困穷','偏正浊乱必致伤残','癸从戊合少长无情多有不仁','庚逢丙扰岂知遇正官却无俸禄','日犯裸形沐浴浊滥淫娼','地支财伏暗生者奇'];bad=[q for q in qs if flat.count(q)!=1];print(len(qs)-len(bad),'/',len(qs),'bad:',bad)"`).toString();
    expect(out.trim()).toContain('14 / 14 bad: []');
    expect(readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8')).toContain('assessYuanliXiaoxi');
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2309（八百六十四');
  });
});
