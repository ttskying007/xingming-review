/**
 * B3048 巫咸撮要前段回扫锁（B3045 后 C 段收官，回扫天元神趣经首段 3 判）
 * ⑳ 季旺遇鬼无害：日干月令临官/帝旺（土日+四库）+干见克我→「遇鬼其伤无害」
 * ㉑ 阴生四正：阴日干+时支=长生位（乙午/丁酉/己酉/辛子/癸卯）→「身贵家荣」
 * ㉒ 鬼身皆衰：主方≤2 且鬼方干≤1（与③①③②三分互斥）→「男必飘蓬女作师尼」
 * 诚实登记：五行绝位句群（⑩泛化重叠）/时日空亡口径/孤鸾煞域查/禄马交驰八字侧/
 * 印临天乙细法——均另批（头注 B3048 段）。
 */
import { describe, it, expect } from 'vitest';
import { assessWuXianCuoyao } from '../../src/engine/bazi/bazi_wuxian_cuoyao.ts';
import type { PillarLite } from '../../src/engine/bazi/bazi_wuxian_cuoyao.ts';

const P = (gan: string, zhi: string): PillarLite => ({ gan, zhi });

describe('B3048 巫咸前段回扫三判', () => {
  it('⑳ 季旺遇鬼无害：甲日寅月+干见庚（克我）→命中', () => {
    // 甲寅月=甲临官；庚=克木之鬼
    const hits = assessWuXianCuoyao(
      [P('癸', '亥'), P('甲', '寅'), P('庚', '午'), P('丙', '子')], '甲');
    const h = hits.find((x) => x.grid === '季旺遇鬼无害');
    expect(h).toBeDefined();
    expect(h!.verdict).toContain('春生甲乙居寅卯岂怕庚辛');
    expect(h!.verdict).toContain('遇鬼其伤无害');
  });

  it('⑳ 土日四季月+木鬼：戊日未月+柱见甲 →命中', () => {
    const hits = assessWuXianCuoyao(
      [P('壬', '戌'), P('戊', '未'), P('甲', '子'), P('癸', '亥')], '戊');
    const h = hits.find((x) => x.grid === '季旺遇鬼无害');
    expect(h).toBeDefined();
    expect(h!.verdict).toContain('土生四季得时而遇鬼其伤无害');
  });

  it('⑳ 负例：甲日申月（绝地）+庚干 →不命中（失地逢克非旺而遇鬼）', () => {
    const hits = assessWuXianCuoyao(
      [P('癸', '亥'), P('庚', '申'), P('甲', '午'), P('丙', '子')], '甲');
    expect(hits.find((x) => x.grid === '季旺遇鬼无害')).toBeUndefined();
  });

  it('㉑ 阴生四正：癸日卯时（癸长生在卯）→命中身贵家荣', () => {
    const hits = assessWuXianCuoyao(
      [P('壬', '戌'), P('壬', '子'), P('癸', '未'), P('乙', '卯')], '癸');
    const h = hits.find((x) => x.grid === '阴生四正');
    expect(h).toBeDefined();
    expect(h!.verdict).toContain('阴生四正时旺者身贵家荣');
    expect(h!.verdict).toContain('卯');
  });

  it('㉑ 负例：甲日（阳干）亥时长生 →不命中（阴干限定）', () => {
    const hits = assessWuXianCuoyao(
      [P('壬', '戌'), P('甲', '子'), P('甲', '子'), P('乙', '亥')], '甲');
    expect(hits.find((x) => x.grid === '阴生四正')).toBeUndefined();
  });

  it('㉒ 鬼身皆衰：主方党数≤2 且鬼方干≤1 →命中飘蓬师尼', () => {
    // 丁日：主=丙+丁干=2；支=戌戌丑丑（食伤土不计主鬼）；鬼干=0 → zhu=2 gui=0 命中
    const hits = assessWuXianCuoyao(
      [P('庚', '戌'), P('丙', '戌'), P('丁', '丑'), P('辛', '丑')], '丁');
    const h = hits.find((x) => x.grid === '鬼身皆衰');
    expect(h).toBeDefined();
    expect(h!.verdict).toContain('男必飘蓬女作师尼');
  });

  it('㉒ 互斥三分负例：主本有力（主≥4）→③①命中而㉒不命中', () => {
    // 庚日：主=庚庚辛庚+戊(印)？主=比和金+印土：庚辛庚戊=4；鬼=丙丁火=2 →③①
    const hits = assessWuXianCuoyao(
      [P('戊', '申'), P('庚', '申'), P('庚', '辰'), P('辛', '巳')], '庚');
    // 巳中丙火藏干不算干党——guiCount 按天干：无丙丁 →gui=0；zhu=4 →③①分支
    expect(hits.find((x) => x.grid === '主本有力')).toBeDefined();
    expect(hits.find((x) => x.grid === '鬼身皆衰')).toBeUndefined();
  });

  it('并列注记：㉑与⑪丁火生养 C 段专句并列双出（语境不同）', () => {
    // 丁日酉时：⑪（丁+酉长生）与㉑（阴干+时长生）同柱位双出
    const hits = assessWuXianCuoyao(
      [P('壬', '戌'), P('丁', '未'), P('丁', '丑'), P('己', '酉')], '丁');
    expect(hits.find((x) => x.grid === '阴火生养')).toBeDefined();
    expect(hits.find((x) => x.grid === '阴生四正')).toBeDefined();
  });
});
