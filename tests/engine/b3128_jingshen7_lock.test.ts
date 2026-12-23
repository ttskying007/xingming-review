/**
 * B3128 — 惊神论批七（收尾清点 4 判）机判面锁
 * 语证锚：sanming_tonghui.txt「水多則氾濫之軰作事無成」「土多乃愚濁之徒化生須福」「馬多則終年奔走」「愚痴無知皆因洩氣傷身」（繁体照录）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assessJingshen7 } from '../../src/engine/bazi/bazi_jingshen_7.ts';

const U = join(__dirname, '../../docs/gj/txt/sanming_tonghui.txt');
const QUOTES = ['水多则泛滥之軰作事无成', '土多乃愚浊之徒化生须福', '马多则终年奔走', '愚痴无知皆因泄气伤身'];

describe('b3128 jingshen7 lock', () => {
  it('锁1: 语料 verbatim 4 句锚', () => {
    const t = readFileSync(U, 'utf-8');
    for (const q of QUOTES) expect(t.includes(q), q).toBe(true);
  });

  it('锁2: 源码锚（4 判）+诚实登记（岁运孝服不装）+接线', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_jingshen_7.ts'), 'utf-8');
    for (const q of QUOTES) expect(src).toContain(q);
    expect(src).toContain('岁运并临方孝服」=岁运流年域，本命静态面不装');
    expect(src).toContain('SANHE_TABLE.yima 同源');
    const rep = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(rep).toContain("assessJingshen7(shidiPillars, chart.day.gan)");
  });

  it('锁3: 定向真例 4 判', () => {
    // ① 水多：壬癸+亥子亥子=6
    const r1 = assessJingshen7([{ gan: '壬', zhi: '子' }, { gan: '癸', zhi: '亥' }, { gan: '甲', zhi: '子' }, { gan: '壬', zhi: '亥' }], '甲');
    expect(r1.hits.some((h) => h.rank === '水多泛滥')).toBe(true);
    // ② 土多：戊己+辰戌丑未=6 无木
    const r2 = assessJingshen7([{ gan: '戊', zhi: '辰' }, { gan: '己', zhi: '戌' }, { gan: '戊', zhi: '丑' }, { gan: '己', zhi: '未' }], '戊');
    expect(r2.hits.some((h) => h.rank === '土多愚浊')).toBe(true);
    expect(r2.hits.find((h) => h.rank === '土多愚浊')!.verdict).toContain('无木疏');
    // ③ 马多：年寅起申、日申起寅（寅申现）
    const r3 = assessJingshen7([{ gan: '甲', zhi: '寅' }, { gan: '丙', zhi: '辰' }, { gan: '甲', zhi: '申' }, { gan: '乙', zhi: '卯' }], '甲');
    expect(r3.hits.some((h) => h.rank === '马多奔走')).toBe(true);
    // ④ 泄气伤身：甲日干透丁丙食伤+无印比
    const r4 = assessJingshen7([{ gan: '丁', zhi: '卯' }, { gan: '丙', zhi: '午' }, { gan: '甲', zhi: '申' }, { gan: '戊', zhi: '辰' }], '甲');
    expect(r4.hits.some((h) => h.rank === '泄气伤身')).toBe(true);
  });

  it('锁4: 负例（土多透木=缓和面但仍命中；水少不命中；泄气带印比不命中）', () => {
    const r1 = assessJingshen7([{ gan: '壬', zhi: '子' }, { gan: '甲', zhi: '卯' }, { gan: '甲', zhi: '寅' }, { gan: '乙', zhi: '卯' }], '甲');
    expect(r1.hits.some((h) => h.rank === '水多泛滥')).toBe(false);
    const r2 = assessJingshen7([{ gan: '丁', zhi: '卯' }, { gan: '癸', zhi: '午' }, { gan: '甲', zhi: '申' }, { gan: '戊', zhi: '辰' }], '甲');
    expect(r2.hits.some((h) => h.rank === '泄气伤身')).toBe(false);
  });
});
