// B3248 滴天髓阐微·反局章机判锁（君赖臣生/儿能救母/母慈灭子/夫健怕妻）
// 语料：ditiansui_chanwei_clean.txt @119170-123286（卷十七下篇·反局）。
// 探针校准 7/7（含原书语例：癸卯甲寅丁卯甲辰 母慈灭子；己亥戊辰甲寅辛未 夫健怕妻）。
import { describe, it, expect } from 'vitest';
import { assessDitiansuiFanju } from '../../src/engine/bazi/bazi_ditiansui_fanju.ts';

describe('B3248 滴天髓反局章机判锁', () => {
  it('君赖臣生：印党≥4+财透有根（构造例 壬子壬子甲子戊戌）', () => {
    const r = assessDitiansuiFanju([
      { gan: '壬', zhi: '子' }, { gan: '壬', zhi: '子' }, { gan: '甲', zhi: '子' }, { gan: '戊', zhi: '戌' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].key).toBe('junlaichensheng');
    expect(r[0].negative).toBeUndefined();
    expect(r[0].verdict).toContain('君赖臣生');
    expect(r[0].quote).toBe('君赖臣生理最微');
  });

  it('母慈灭子：语例 癸卯甲寅丁卯甲辰（印党木5+财金无气+日主无强根）', () => {
    const r = assessDitiansuiFanju([
      { gan: '癸', zhi: '卯' }, { gan: '甲', zhi: '寅' }, { gan: '丁', zhi: '卯' }, { gan: '甲', zhi: '辰' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].key).toBe('mucimiemiezi');
    expect(r[0].negative).toBe(true);
    expect(r[0].verdict).not.toMatch(/寿|夭/);
  });

  it('母慈灭子：构造例 壬子庚子甲子庚申（水印党4）', () => {
    const r = assessDitiansuiFanju([
      { gan: '壬', zhi: '子' }, { gan: '庚', zhi: '子' }, { gan: '甲', zhi: '子' }, { gan: '庚', zhi: '申' },
    ]);
    expect(r[0]?.key).toBe('mucimiemiezi');
  });

  it('儿能救母：官杀党≥3+食伤透（甲申丙申乙酉丙戌）', () => {
    const r = assessDitiansuiFanju([
      { gan: '甲', zhi: '申' }, { gan: '丙', zhi: '申' }, { gan: '乙', zhi: '酉' }, { gan: '丙', zhi: '戌' },
    ]);
    expect(r[0]?.key).toBe('ernengjiumu');
    expect(r[0].verdict).toContain('儿能救母');
  });

  it('夫健怕妻：语例 己亥戊辰甲寅辛未（坐禄+财党3+官杀透）', () => {
    const r = assessDitiansuiFanju([
      { gan: '己', zhi: '亥' }, { gan: '戊', zhi: '辰' }, { gan: '甲', zhi: '寅' }, { gan: '辛', zhi: '未' },
    ]);
    expect(r[0]?.key).toBe('fujianpaqi');
    expect(r[0].quote).toBe('夫健何为又怕妻');
  });

  it('负例：普通结构不触发任何反局判', () => {
    expect(assessDitiansuiFanju([
      { gan: '庚', zhi: '午' }, { gan: '戊', zhi: '子' }, { gan: '壬', zhi: '午' }, { gan: '丙', zhi: '午' },
    ])).toHaveLength(0);
    expect(assessDitiansuiFanju([
      { gan: '壬', zhi: '辰' }, { gan: '壬', zhi: '子' }, { gan: '甲', zhi: '寅' }, { gan: '戊', zhi: '辰' },
    ])).toHaveLength(0); // 印党3 不足（书例首造不触发——结构未满任氏判据）
  });

  it('三柱不判', () => {
    expect(assessDitiansuiFanju([{ gan: '甲', zhi: '子' }, { gan: '壬', zhi: '子' }, { gan: '戊', zhi: '戌' }])).toHaveLength(0);
  });
});
