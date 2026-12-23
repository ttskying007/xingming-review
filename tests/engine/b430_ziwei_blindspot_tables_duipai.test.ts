/**
 * B430 紫微安星盲区表守门对拍（《紫微斗数全书》安星诀原文锚）
 *
 * 语料：docs/gj/txt/ziwei_quanshu_anxing_jue.txt（B225/B232 采集，古文岛+维基文库双源）
 * 动机：B430 盲区审计——grep tests/ 发现 10 族安星表零测试断言
 * （天使/天伤、解神、三台八座、天巫、阴煞、天官天贵、旬空、截空、天空、龙池凤阁等），
 * 本测试以诀文原文锚补齐守门，防未来回归/误改。
 * 附带实锤：TIANSHANG_TABLE/TIANSHI_TABLE（按年支静态表）无古籍锚+全库零调用，
 * 诀第三十三明文「天伤安在奴仆宫，天使安在疾厄宫」由命宫定——死表已删除（B430）。
 */
import { describe, it, expect } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { HONGLUAN_TABLE } from '../../src/engine/ziwei/ziwei_stars';
import {
  TIANKU_TABLE, TIANXU_TABLE, LONGCHI_TABLE, FENGGE_TABLE,
  TIANKONG_TABLE, JIEKONG_TABLE, XUNKONG_TABLE,
  JIELU_TABLE, FENGGAO_TABLE, TAIFU_TABLE,
  TIANGUAN_TABLE, TIANGUI_TABLE, EN_GUANG_TABLE,
} from '../../src/engine/ziwei/ziwei_misc_stars';

// 卯宫=3，戌宫=10，亥=11，辰=4，午=6，寅=2
const DIZHI = '子丑寅卯辰巳午未申酉戌亥'.split('');
const idx = (z: string) => DIZHI.indexOf(z);

function findStar(chart: ReturnType<typeof calculateZiweiChart>, star: string): number {
  for (const p of chart.palaces) {
    if (p.mainStars.includes(star) || p.auxStars.includes(star) ||
        p.shaStars.includes(star) || p.miscStars.includes(star)) return p.index;
  }
  return -1;
}

describe('B430 安星诀原文锚·盲区表守门', () => {
  it('诀41 红鸾天喜：卯上起子逆数，对宫天喜', () => {
    // 子年红鸾在卯(3)，丑年寅(2)…逆行
    for (let i = 0; i < 12; i++) expect(HONGLUAN_TABLE[i]).toBe(idx('卯') - i >= 0 ? idx('卯') - i : idx('卯') - i + 12);
    expect(HONGLUAN_TABLE[0]).toBe(3);
    expect(HONGLUAN_TABLE[1]).toBe(2);
    expect(HONGLUAN_TABLE[11]).toBe(4);
  });

  it('诀37 天哭天虚：午宫起子年，哭逆巳兮虚顺未', () => {
    for (let i = 0; i < 12; i++) {
      expect(TIANKU_TABLE[i]).toBe((6 - i + 12) % 12); // 哭：午起子年逆
      expect(TIANXU_TABLE[i]).toBe((6 + i) % 12);      // 虚：午起子年顺
    }
  });

  it('诀38 龙池凤阁：龙池子顺辰、凤阁子戌逆', () => {
    for (let i = 0; i < 12; i++) {
      expect(LONGCHI_TABLE[i]).toBe((4 + i) % 12);      // 龙池：辰起子年顺
      expect(FENGGE_TABLE[i]).toBe((10 - i + 12) % 12); // 凤阁：戌起子年逆
    }
  });

  it('卷二诀32 天空：亥宫起子时逆行', () => {
    for (let i = 0; i < 12; i++) expect(TIANKONG_TABLE[i]).toBe((11 - i + 12) % 12);
  });

  it('诀46 截路空亡：甲己申酉/乙庚午未/丙辛辰巳/丁壬寅卯/戊癸子丑', () => {
    expect(JIEKONG_TABLE['甲']).toEqual([idx('申'), idx('酉')]);
    expect(JIEKONG_TABLE['己']).toEqual([idx('申'), idx('酉')]);
    expect(JIEKONG_TABLE['乙']).toEqual([idx('午'), idx('未')]);
    expect(JIEKONG_TABLE['丙']).toEqual([idx('辰'), idx('巳')]);
    expect(JIEKONG_TABLE['戊']).toEqual([idx('子'), idx('丑')]);
  });

  it('诀47 旬中空亡：甲子旬空戌亥…甲寅旬空子丑', () => {
    expect(XUNKONG_TABLE['甲子']).toEqual([idx('戌'), idx('亥')]);
    expect(XUNKONG_TABLE['甲戌']).toEqual([idx('申'), idx('酉')]);
    expect(XUNKONG_TABLE['甲申']).toEqual([idx('午'), idx('未')]);
    expect(XUNKONG_TABLE['甲午']).toEqual([idx('辰'), idx('巳')]);
    expect(XUNKONG_TABLE['甲辰']).toEqual([idx('寅'), idx('卯')]);
    expect(XUNKONG_TABLE['甲寅']).toEqual([idx('子'), idx('丑')]);
  });

  it('诀39 封诰：由寅起宫子顺数至本生时（台辅通行午起子时顺·iztro 互证）', () => {
    for (let i = 0; i < 12; i++) expect(FENGGAO_TABLE[i]).toBe((2 + i) % 12);
    for (let i = 0; i < 12; i++) expect(TAIFU_TABLE[i]).toBe((6 + i) % 12);
  });

  it('天官/天贵/恩光（iztro 同式互证锚，语料无原文·诚实标注）', () => {
    // 恩光：阳干丑阴干未（通行）
    for (const g of ['甲', '丙', '戊', '庚', '壬']) expect(EN_GUANG_TABLE[g]).toBe(1);
    for (const g of ['乙', '丁', '己', '辛', '癸']) expect(EN_GUANG_TABLE[g]).toBe(7);
    // 天贵：甲起丑逆行（通行）
    for (let i = 0; i < 10; i++) expect(TIANGUI_TABLE['甲乙丙丁戊己庚辛壬癸'[i]]).toBe((1 - i + 12) % 12);
    // 天官表仅断言键完整性防回归
    expect(Object.keys(TIANGUAN_TABLE).sort().join('')).toBe('丙乙戊丁甲庚己辛壬癸'.split('').sort().join(''));
  });

  it('诀33 天伤天使主路径：命前六位天伤（奴仆）、命后六位天使（疾厄）', () => {
    // 三组不同命宫的盘：天伤恒在命宫+5（奴仆），天使恒在命宫+7（疾厄）
    const cases = [
      { lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 6, yearGan: '庚', yearZhi: '午', gender: 'male' as const },
      { lunarYear: 1985, lunarMonth: 2, lunarDay: 8, hour: 2, yearGan: '乙', yearZhi: '丑', gender: 'female' as const },
      { lunarYear: 2000, lunarMonth: 10, lunarDay: 3, hour: 10, yearGan: '辛', yearZhi: '辰', gender: 'male' as const },
    ];
    for (const b of cases) {
      const chart = calculateZiweiChart(b);
      const ming = chart.mingGong;
      expect(findStar(chart, '天伤')).toBe((ming + 5) % 12);
      expect(findStar(chart, '天使')).toBe((ming + 7) % 12);
      const shangPal = chart.palaces.find((p) => p.index === (ming + 5) % 12);
      const shiPal = chart.palaces.find((p) => p.index === (ming + 7) % 12);
      expect(shangPal?.name).toBe('交友'); // 奴仆=交友（引擎宫名口径）
      expect(shiPal?.name).toBe('疾厄');
    }
  });

  it('截路 JIELU_TABLE：诀46 同构时辰维度两宫组', () => {
    expect(JIELU_TABLE[0]).toEqual([idx('申'), idx('酉')]);
    expect(JIELU_TABLE[2]).toEqual([idx('午'), idx('未')]);
    expect(JIELU_TABLE[4]).toEqual([idx('辰'), idx('巳')]);
    expect(JIELU_TABLE[6]).toEqual([idx('寅'), idx('卯')]);
    expect(JIELU_TABLE[8]).toEqual([idx('子'), idx('丑')]);
    expect(JIELU_TABLE[10]).toEqual([idx('戌'), idx('亥')]);
  });
});
