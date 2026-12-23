/**
 * B2281 锁：星平会海卷五·诸凶星类（埋儿/指背/冲夫/妨害/天雄地雌）
 * 语料：docs/gj/txt/xingping_huihai_j5_xiongxing.txt
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXiongXingHuihai } from '../../src/engine/bazi/bazi_xiongxing_huihai';

describe('B2281 诸凶星类', () => {
  it('r1 埋儿煞：子年生人见丑时', () => {
    const ns = assessXiongXingHuihai([
      { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' },
      { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '丑' },
    ]);
    const hit = ns.find((n) => n.sha === '埋儿煞');
    expect(hit?.negative).toBe(true);
    expect(hit?.quote).toBe('人命生时犯之主克嗣');
  });
  it('r2 指背煞：申子辰生逢申', () => {
    const ns = assessXiongXingHuihai([
      { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '申' },
      { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '午' },
    ]);
    const hit = ns.find((n) => n.sha === '指背煞');
    expect(hit?.quote).toBe('犯此主招点嫉妒为人无功也');
  });
  it('r3 冲夫煞：年支冲月支', () => {
    const ns = assessXiongXingHuihai([
      { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '午' },
      { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '申' },
    ]);
    const hit = ns.find((n) => n.sha === '冲夫煞（五行冲天煞）');
    expect(hit?.negative).toBe(true);
    expect(hit?.quote).toBe('生年对月人短命生日对时寿不长');
  });
  it('r4 妨害煞：水命逢牛鼠', () => {
    const ns = assessXiongXingHuihai([
      { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' },
      { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '午' },
    ], '水');
    const hit = ns.find((n) => n.sha === '妨害煞（五鬼狼藉）');
    expect(hit?.quote).toBe('命中如值此终是守空房');
  });
  it('r5 天雄地雌：子年起天雄在申', () => {
    const ns = assessXiongXingHuihai([
      { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' },
      { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '申' },
    ]);
    const hit = ns.find((n) => n.sha === '天雄地雌');
    expect(hit?.quote).toBe('此杀若教逢旺地福神同贵必封侯');
  });
  it('r6 接线+前批引擎存续', () => {
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain('assessXiongXingHuihai');
    expect(readFileSync('src/engine/bazi/bazi_lunsha_guiguan.ts', 'utf-8')).toContain('assessLunShaGuiGuan');
  });
  it('r7 语料逐字（OCR 错讹保留）', () => {
    const corpus = readFileSync('docs/gj/txt/xingping_huihai_j5_xiongxing.txt', 'utf-8');
    expect(corpus).toContain('埋儿煞');
    expect(corpus).toContain('指背煞');
  });
  it('r8 台账 B2281（八百三十六）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2281（八百三十六');
  });
});
