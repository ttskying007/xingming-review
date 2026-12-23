// B3241 滴天髓性情章机判锁（ditiansui_chanwei_clean.txt @130373-138511）
import { describe, it, expect } from 'vitest';
import { assessDitiansuiXingqing } from '../../src/engine/bazi/bazi_ditiansui_xingqing.ts';

const P = (g: string, z: string) => ({ gan: g, zhi: z });

describe('B3241 滴天髓性情章', () => {
  it('火烈得湿土（语例 丙戌甲午丙午己丑——丑湿土化德）', () => {
    const a = assessDitiansuiXingqing([P('丙', '戌'), P('甲', '午'), P('丙', '午'), P('己', '丑')]);
    const h = a.find(n => n.key === '火烈湿土');
    expect(h).toBeTruthy();
    expect(h!.negative).toBeUndefined();
  });

  it('火烈遇金水之激无湿土 → 负注（语例 辛巳甲午丙子甲午）', () => {
    const a = assessDitiansuiXingqing([P('辛', '巳'), P('甲', '午'), P('丙', '子'), P('甲', '午')]);
    const h = a.find(n => n.key === '火烈遇金水激');
    expect(h).toBeTruthy();
    expect(h!.negative).toBe(true); // 无丑辰
  });

  it('水奔得金木 → 性柔（语例 癸亥甲子壬申庚子）', () => {
    const a = assessDitiansuiXingqing([P('癸', '亥'), P('甲', '子'), P('壬', '申'), P('庚', '子')]);
    const h = a.find(n => n.key === '水奔金木');
    expect(h).toBeTruthy();
  });

  it('水奔土激 → 负注（语例 癸未癸亥壬子戊申）', () => {
    const a = assessDitiansuiXingqing([P('癸', '未'), P('癸', '亥'), P('壬', '子'), P('戊', '申')]);
    const h = a.find(n => n.key === '水奔土激');
    expect(h).toBeTruthy();
    expect(h!.negative).toBe(true);
    // 申金在柱但戊透干仍判激（任注「未戊两字激水之性」）
  });

  it('木奔南得水济辰晦（语例 庚辰壬午甲午丙寅）', () => {
    const a = assessDitiansuiXingqing([P('庚', '辰'), P('壬', '午'), P('甲', '午'), P('丙', '寅')]);
    const h = a.find(n => n.key === '木奔南');
    expect(h).toBeTruthy();
    expect(h!.negative).toBe(false);
  });

  it('金旺遇水流通（语例 甲申癸酉庚子乙酉）', () => {
    const a = assessDitiansuiXingqing([P('甲', '申'), P('癸', '酉'), P('庚', '子'), P('乙', '酉')]);
    const h = a.find(n => n.key === '金旺遇水');
    expect(h).toBeTruthy();
  });

  it('金衰水旺 → 负注（语例 壬申壬子庚辰丙子）', () => {
    const a = assessDitiansuiXingqing([P('壬', '申'), P('壬', '子'), P('庚', '辰'), P('丙', '子')]);
    const h = a.find(n => n.key === '金衰水旺');
    expect(h).toBeTruthy();
    expect(h!.negative).toBe(true);
  });

  it('西水还南有木纳 → 顺（通则合成例）', () => {
    const a = assessDitiansuiXingqing([P('癸', '亥'), P('庚', '申'), P('壬', '子'), P('甲', '午')]);
    const h = a.find(n => n.key === '西水还南');
    expect(h).toBeTruthy();
    expect(h!.negative).toBe(false); // 甲木纳水
  });

  it('西水还南无木 → 负注（语例 癸亥庚申壬子丙午 强拗）', () => {
    const a = assessDitiansuiXingqing([P('癸', '亥'), P('庚', '申'), P('壬', '子'), P('丙', '午')]);
    const h = a.find(n => n.key === '西水还南');
    expect(h).toBeTruthy();
    expect(h!.negative).toBe(true);
  });

  it('东火转北无湿土 → 负注（通则合成例：木火党+壬子）', () => {
    const a = assessDitiansuiXingqing([P('丙', '寅'), P('甲', '午'), P('丙', '午'), P('壬', '子')]);
    const h = a.find(n => n.key === '东火转北');
    expect(h).toBeTruthy();
    expect(h!.negative).toBe(true);
  });

  it('东火得湿土 → 正注（通则合成例）', () => {
    const a = assessDitiansuiXingqing([P('丙', '寅'), P('甲', '午'), P('丙', '午'), P('癸', '丑')]);
    const h = a.find(n => n.key === '东火转北');
    expect(h).toBeTruthy();
    expect(h!.negative).toBe(false); // 癸丑=湿土收火（与火烈激注并存不同角度）
  });

  it('阳明遇金（语例 乙丑丙戌丙午庚寅）', () => {
    const a = assessDitiansuiXingqing([P('乙', '丑'), P('丙', '戌'), P('丙', '午'), P('庚', '寅')]);
    const h = a.find(n => n.key === '阳明遇金');
    expect(h).toBeTruthy();
    expect(h!.negative).toBe(true);
  });

  it('阳浊藏火（语例 癸亥辛酉癸丑壬戌）', () => {
    const a = assessDitiansuiXingqing([P('癸', '亥'), P('辛', '酉'), P('癸', '丑'), P('壬', '戌')]);
    const h = a.find(n => n.key === '阳浊藏火');
    expect(h).toBeTruthy();
    expect(h!.negative).toBe(true);
  });

  it('非激化结构不注', () => {
    const a = assessDitiansuiXingqing([P('甲', '子'), P('丙', '寅'), P('戊', '辰'), P('庚', '申')]);
    expect(a.length).toBe(0);
  });
});
