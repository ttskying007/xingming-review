// B3238 滴天髓阐微·十干性论机判锁（ditiansui_chanwei_clean.txt @7309-12440）
import { describe, it, expect } from 'vitest';
import { assessDitiansuiGanxing } from '../../src/engine/bazi/bazi_ditiansui_ganxing.ts';

const P = (g: string, z: string) => ({ gan: g, zhi: z });

describe('B3238 滴天髓十干性论', () => {
  it('甲：春不容金/秋不容土/火炽乘龙/水宕骑虎', () => {
    const a = assessDitiansuiGanxing([P('丙', '寅'), P('辛', '卯'), P('甲', '子'), P('庚', '午')]);
    expect(a.some(n => n.quote === '春不容金' && n.negative)).toBe(true);
    const b = assessDitiansuiGanxing([P('丙', '申'), P('丁', '酉'), P('甲', '戌'), P('己', '巳')]);
    expect(b.some(n => n.quote === '秋不容土' && n.negative)).toBe(true);
    const c = assessDitiansuiGanxing([P('丙', '寅'), P('丁', '午'), P('甲', '辰'), P('戊', '戌')]);
    expect(c.some(n => n.quote === '火炽乘龙' && !n.negative)).toBe(true);
    const d = assessDitiansuiGanxing([P('壬', '申'), P('癸', '子'), P('甲', '寅'), P('壬', '辰')]);
    expect(d.some(n => n.quote === '水宕骑虎' && !n.negative)).toBe(true);
    // 寅午戌全无辰 → 被焚登记
    const e = assessDitiansuiGanxing([P('丙', '寅'), P('丁', '午'), P('甲', '戌'), P('庚', '午')]);
    expect(e.some(n => n.quote.includes('寅午戌') && n.negative)).toBe(true);
  });

  it('乙：刲羊解牛/怀丁抱丙/虚湿骑马忧/藤萝系甲', () => {
    const a = assessDitiansuiGanxing([P('戊', '丑'), P('己', '未'), P('乙', '未'), P('丙', '子')]);
    expect(a.some(n => n.quote === '刲羊解牛')).toBe(true);
    const b = assessDitiansuiGanxing([P('丙', '申'), P('丁', '酉'), P('乙', '巳'), P('己', '卯')]);
    expect(b.some(n => n.quote === '怀丁抱丙跨凤乘猴')).toBe(true);
    const c = assessDitiansuiGanxing([P('壬', '亥'), P('癸', '子'), P('乙', '卯'), P('己', '卯')]);
    expect(c.some(n => n.quote === '虚湿之地骑马亦忧' && n.negative)).toBe(true);
    const d = assessDitiansuiGanxing([P('甲', '寅'), P('丙', '子'), P('乙', '亥'), P('丁', '卯')]);
    expect(d.some(n => n.quote === '藤萝系甲可春可秋')).toBe(true);
  });

  it('丙：虎马犬乡甲来成灭/逢辛反怯/土众成慈/水猖显节', () => {
    const a = assessDitiansuiGanxing([P('甲', '寅'), P('丙', '午'), P('丙', '戌'), P('戊', '戌')]);
    expect(a.some(n => n.quote.includes('虎马犬乡') && n.negative)).toBe(true);
    const b = assessDitiansuiGanxing([P('辛', '卯'), P('丙', '申'), P('丙', '子'), P('丁', '酉')]);
    expect(b.some(n => n.quote === '逢辛反怯')).toBe(true);
    const c = assessDitiansuiGanxing([P('戊', '辰'), P('己', '未'), P('丙', '寅'), P('戊', '子')]);
    expect(c.some(n => n.quote === '土众成慈')).toBe(true);
    const d = assessDitiansuiGanxing([P('壬', '子'), P('癸', '巳'), P('丙', '申'), P('壬', '辰')]);
    expect(d.some(n => n.quote === '水猖显节')).toBe(true);
  });

  it('丁：透甲乙秋不畏金/支藏寅卯冬不忌水/合壬而忠', () => {
    const a = assessDitiansuiGanxing([P('甲', '申'), P('乙', '酉'), P('丁', '丑'), P('庚', '子')]);
    expect(a.some(n => n.quote === '干透甲乙秋生不畏金')).toBe(true);
    const b = assessDitiansuiGanxing([P('壬', '子'), P('癸', '亥'), P('丁', '卯'), P('庚', '寅')]);
    expect(b.some(n => n.quote === '支藏寅卯冬产不忌水')).toBe(true);
    const c = assessDitiansuiGanxing([P('壬', '寅'), P('丙', '午'), P('丁', '卯'), P('庚', '子')]);
    expect(c.some(n => n.quote === '合壬而忠')).toBe(true);
  });

  it('戊：艮坤怕冲/四季月喜金/春夏宜水润', () => {
    const a = assessDitiansuiGanxing([P('甲', '申'), P('丙', '寅'), P('戊', '申'), P('庚', '申')]);
    expect(a.some(n => n.quote === '若在艮坤怕冲宜静' && n.negative)).toBe(true);
    const b = assessDitiansuiGanxing([P('庚', '申'), P('辛', '丑'), P('戊', '戌'), P('辛', '酉')]);
    expect(b.some(n => n.quote.includes('秀气流行'))).toBe(true);
    const c = assessDitiansuiGanxing([P('丙', '寅'), P('甲', '卯'), P('戊', '子'), P('丁', '巳')]);
    expect(c.some(n => n.quote === '火旺宜水润之')).toBe(true);
  });

  it('己：火少火晦/金多金光/不愁木盛', () => {
    const a = assessDitiansuiGanxing([P('丁', '卯'), P('壬', '子'), P('己', '亥'), P('庚', '午')]);
    expect(a.some(n => n.quote === '火少火晦')).toBe(true);
    const b = assessDitiansuiGanxing([P('辛', '未'), P('丁', '酉'), P('己', '丑'), P('甲', '子')]);
    expect(b.some(n => n.quote === '金多金光')).toBe(true);
    expect(b.some(n => n.quote === '不愁木盛不畏水狂')).toBe(true);
  });

  it('庚：春夏湿土则生/燥土则脆/输于乙妹', () => {
    const a = assessDitiansuiGanxing([P('丙', '寅'), P('甲', '午'), P('庚', '辰'), P('壬', '午')]);
    expect(a.some(n => n.quote === '遇丑辰之湿土则生')).toBe(true);
    const b = assessDitiansuiGanxing([P('丙', '寅'), P('甲', '午'), P('庚', '戌'), P('壬', '午')]);
    expect(b.some(n => n.quote === '逢未戌之燥土则脆' && n.negative)).toBe(true);
    const c = assessDitiansuiGanxing([P('乙', '酉'), P('丁', '亥'), P('庚', '子'), P('戊', '寅')]);
    expect(c.some(n => n.quote === '输于乙妹')).toBe(true);
  });

  it('辛：畏土之叠/乐水之盈/热喜母/寒喜丁', () => {
    const a = assessDitiansuiGanxing([P('戊', '戌'), P('己', '未'), P('辛', '丑'), P('壬', '辰')]);
    expect(a.some(n => n.quote === '畏土之叠' && n.negative)).toBe(true);
    const b = assessDitiansuiGanxing([P('壬', '申'), P('癸', '未'), P('辛', '巳'), P('戊', '子')]);
    expect(b.some(n => n.quote === '乐水之盈')).toBe(true);
    const c = assessDitiansuiGanxing([P('己', '未'), P('庚', '午'), P('辛', '卯'), P('甲', '午')]);
    expect(c.some(n => n.quote === '热则喜母')).toBe(true);
    const d = assessDitiansuiGanxing([P('丁', '亥'), P('壬', '子'), P('辛', '丑'), P('戊', '子')]);
    expect(d.some(n => n.quote === '寒则喜丁')).toBe(true);
  });

  it('壬：冲天奔地木泄/无木泛滥/从则相济', () => {
    const a = assessDitiansuiGanxing([P('壬', '申'), P('癸', '子'), P('壬', '辰'), P('甲', '寅')]);
    expect(a.some(n => n.quote === '通根透癸冲天奔地')).toBe(true);
    const b = assessDitiansuiGanxing([P('壬', '申'), P('癸', '子'), P('壬', '辰'), P('戊', '午')]);
    expect(b.some(n => n.quote.includes('不能止其流') && n.negative)).toBe(true);
    const c = assessDitiansuiGanxing([P('丁', '未'), P('丙', '午'), P('壬', '午'), P('己', '未')]);
    expect(c.some(n => n.quote === '从则相济')).toBe(true);
  });

  it('癸：得龙而运/合戊见火化真/金水旺地难从化', () => {
    const a = assessDitiansuiGanxing([P('甲', '辰'), P('乙', '卯'), P('癸', '丑'), P('丙', '辰')]);
    expect(a.some(n => n.quote === '得龙而运功化斯神')).toBe(true);
    const b = assessDitiansuiGanxing([P('戊', '寅'), P('丁', '卯'), P('癸', '卯'), P('丙', '辰')]);
    expect(b.some(n => n.quote === '合戊见火化象斯真')).toBe(true);
    const c = assessDitiansuiGanxing([P('戊', '子'), P('辛', '亥'), P('癸', '酉'), P('丁', '巳')]);
    expect(c.some(n => n.quote.includes('难从化') && n.negative)).toBe(true);
  });

  it('甄别面：不误报', () => {
    // 非日干对应体不注（甲日干才注甲句）
    const a = assessDitiansuiGanxing([P('丙', '寅'), P('辛', '卯'), P('庚', '子'), P('庚', '午')]);
    expect(a.length).toBe(0);
    // 癸无辰无戊合 → 空
    const b = assessDitiansuiGanxing([P('壬', '子'), P('癸', '卯'), P('癸', '巳'), P('己', '未')]);
    expect(b.length).toBe(0);
  });
});
