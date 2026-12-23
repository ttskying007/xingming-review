import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { assessGukeZabo } from '../../src/engine/ziwei/ziwei_guke_zabo.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

/**
 * B2999 — 孤克三看判定法 + 寿夭淫荡三诗 + 残疾破相二诗实装（卷三定命章余段 A 方向）
 * 语证锚（docs/gj/txt/ziwei_doushu_quanshu.txt L5626-5647）：
 *   孤克章（散文三看，无诗）：
 *     「第一看父母在庙旺地有无吉凶星辰。如在陷加煞化忌必主刑克，
 *      第二又看妻妾宫，三看子女宫，庙陷之地有无吉凶星辰。
 *      如在陷地加煞化忌，必鳏寡孤克论断可也」
 *   寿夭①「贪狼入庙最高强，南极天同寿命长。北斗帝星无恶殺，绵绵老耄衍祯祥」
 *   寿夭②「七杀临身终是夭，贪狼入庙定位娼。若于三合相临照，也学韩君去窃香」
 *   寿夭③「身命两宫俱有殺，贪花恋酒祸犹深。平生二限来符会，得意之中却又沉」
 *   残疾「先看命宫星落陷，加羊陀火铃劫空忌宿，又看疾厄宫星庙陷吉凶而断可也」
 *        +「命中羊陀殺守身，火铃坐照祸非轻。平生若不常年卧，也作陀腰曲背人」
 *   破相「相貌之中逢殺曜，更加三合又逢刑。疾厄擎羊冲耗使，折伤肢体不和平」
 * 关键安星发现（B2999 实测登记）：贪狼与天同永不同宫（1940-1950 扫描 0/3236 盘）——
 *   「南极天同寿命长」为异文歧义句（通行本作「南极星同」），天同不作判定条件只作原文收录。
 * 实测修正：破相「三合又逢刑」的擎羊存 shaStars/miscStars 不在 main/aux（首版扫描 0 命中发现）。
 * 去重说明：「七杀临身终是夭」单句已在 ziwei_readings.ts L429 / ziwei_gusui_readings.ts L57
 *   （女命线引用）；本处为诗面四句全文+三合贪狼条件，互证不重复。
 * 纯注记级输出（category/verdict/quote），与 ziwei_patterns 格级不重复、无评分。
 */

function buildChart(y: number, m: number, d: number, hourIdx: number): ZiweiChart {
  const GANS = '甲乙丙丁戊己庚辛壬癸';
  const ZHI = '子丑寅卯辰巳午未申酉戌亥';
  const gan = GANS[(y - 4) % 10];
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: ZHI[ld.year % 12], gender: 'male',
  });
}

const QUANSHU = join(__dirname, '../../docs/gj/txt/ziwei_doushu_quanshu.txt');

describe('B2999 孤克三看+寿夭/残疾/破相杂断', () => {
  it('锁1: 源码锚——ziwei_guke_zabo.ts 判定块与引文逐字收录', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_guke_zabo.ts'), 'utf-8');
    // 结构锚：三看判定法
    expect(src).toContain("name: '父母', idx: palaceByName(chart, '父母'), label: '父母（第一看）'");
    expect(src).toContain("name: '夫妻', idx: palaceByName(chart, '夫妻'), label: '妻妾（第二看）'");
    expect(src).toContain("name: '子女', idx: palaceByName(chart, '子女'), label: '子女（第三看）'");
    expect(src).toContain('必鳏寡孤克论断（总断面');
    // 引文锚：孤克散文三看（逐字）
    expect(src).toContain('第一看父母在庙旺地有无吉凶星辰。如在陷加煞化忌必主刑克，第二又看妻妾宫，三看子女宫，庙陷之地有无吉凶星辰。如在陷地加煞化忌，必鳏寡孤克论断可也');
    // 引文锚：寿夭三诗
    expect(src).toContain('贪狼入庙最高强，南极天同寿命长。北斗帝星无恶殺，绵绵老耄衍祯祥');
    expect(src).toContain('七杀临身终是夭，贪狼入庙定位娼。若于三合相临照，也学韩君去窃香');
    expect(src).toContain('身命两宫俱有殺，贪花恋酒祸犹深。平生二限来符会，得意之中却又沉');
    // 引文锚：残疾散文+诗
    expect(src).toContain('先看命宫星落陷，加羊陀火铃劫空忌宿，又看疾厄宫星庙陷吉凶而断可也');
    expect(src).toContain('命中羊陀殺守身，火铃坐照祸非轻。平生若不常年卧，也作陀腰曲背人');
    // 引文锚：破相诗
    expect(src).toContain('相貌之中逢殺曜，更加三合又逢刑。疾厄擎羊冲耗使，折伤肢体不和平');
    // 安星发现锚：天同不作判定条件（贪狼天同永不同宫实测登记）
    expect(src).toContain('贪狼天同永不同宫实测登记');
    // 实测修正锚：三合擎羊走煞星层
    expect(src).toContain('sfShaStars.has');
  });

  it('锁2: 语料锚——quanshu L5626-5647 原文在库', () => {
    const txt = readFileSync(QUANSHU, 'utf-8');
    expect(txt).toContain('第一看父母在庙旺地有无吉凶星辰');
    expect(txt).toContain('如在陷地加煞化忌，必鳏寡孤克论断可也');
    expect(txt).toContain('贪狼入庙最高强，南极天同寿命长');
    expect(txt).toContain('七杀临身终是夭，贪狼入庙定位娼');
    expect(txt).toContain('身命两宫俱有殺，贪花恋酒祸犹深');
    expect(txt).toContain('先看命宫星落陷，加羊陀火铃劫空忌宿');
    expect(txt).toContain('也作陀腰曲背人');
    expect(txt).toContain('相貌之中逢殺曜，更加三合又逢刑');
  });

  it('锁3: 真锚——1940-1-9 h8 父母宫孤克（主星陷+煞+化忌）', () => {
    const chart = buildChart(1940, 1, 9, 8);
    const notes = assessGukeZabo(chart);
    expect(notes.some((n) => n.category === '孤克' && n.verdict.includes('父母（第一看）') && n.verdict.includes('必主刑克'))).toBe(true);
    // 语料引用完整
    const hit = notes.find((n) => n.verdict.includes('父母（第一看）'));
    expect(hit?.quote).toContain('第一看父母在庙旺地有无吉凶星辰');
  });

  it('锁4: 真锚——1940-1-9 h10 妻妾宫孤克（第二看）', () => {
    const chart = buildChart(1940, 1, 9, 10);
    const notes = assessGukeZabo(chart);
    expect(notes.some((n) => n.category === '孤克' && n.verdict.includes('妻妾（第二看）'))).toBe(true);
  });

  it('锁5: 真锚——1940-5-27 h8 子女宫孤克（第三看）', () => {
    const chart = buildChart(1940, 5, 27, 8);
    const notes = assessGukeZabo(chart);
    expect(notes.some((n) => n.category === '孤克' && n.verdict.includes('子女（第三看）'))).toBe(true);
  });

  it('锁6: 真锚——1940-1-21 h6 残疾陀腰曲背面', () => {
    const chart = buildChart(1940, 1, 21, 6);
    const notes = assessGukeZabo(chart);
    const hit = notes.find((n) => n.category === '残疾');
    expect(hit).toBeTruthy();
    expect(hit?.verdict).toContain('陀腰曲背');
    expect(hit?.verdict).toContain('疾厄');
  });

  it('锁7: 真锚——1940-1-3 h7 身命两宫俱有殺', () => {
    const chart = buildChart(1940, 1, 3, 7);
    const notes = assessGukeZabo(chart);
    const hit = notes.find((n) => n.category === '寿夭' && n.verdict.includes('身命两宫俱有殺'));
    expect(hit).toBeTruthy();
    expect(hit?.verdict).toContain('贪花恋酒');
    expect(hit?.quote).toContain('平生二限来符会');
  });

  it('锁8: 真锚——1940-1-27 h8 七杀临身+贪狼入庙三合', () => {
    const chart = buildChart(1940, 1, 27, 8);
    const notes = assessGukeZabo(chart);
    const hit = notes.find((n) => n.category === '寿夭' && n.verdict.includes('七杀临身命'));
    expect(hit).toBeTruthy();
    expect(hit?.verdict).toContain('韩君去窃香');
  });

  it('锁9: 真锚——1940-1-3 h7 破相折伤肢体面（相貌+三合刑+疾厄耗使）', () => {
    const chart = buildChart(1940, 1, 3, 7);
    const notes = assessGukeZabo(chart);
    const hit = notes.find((n) => n.category === '破相');
    expect(hit).toBeTruthy();
    expect(hit?.verdict).toContain('相貌宫');
    expect(hit?.verdict).toContain('折伤肢体');
  });

  it('锁10: 安星发现——贪狼与天同永不同宫（3236 盘抽查 0 同宫）+寿①条件不含天同', () => {
    let tongTan = 0;
    for (let y = 1940; y <= 1950; y++) {
      for (let m = 1; m <= 12; m++) {
        for (let d = 5; d <= 25; d += 4) {
          for (let h = 0; h < 12; h++) {
            const c = buildChart(y, m, d, h);
            for (const p of c.palaces) {
              if (p.mainStars.includes('贪狼') && p.mainStars.includes('天同')) tongTan++;
            }
          }
        }
      }
    }
    expect(tongTan).toBe(0);
    // 贪狼入庙坐命无煞→寿①触发（条件不含天同）
    let tanMiaoShou = 0;
    for (let y = 1940; y <= 1942; y++) {
      for (let m = 1; m <= 12; m++) {
        for (let d = 5; d <= 25; d += 4) {
          for (let h = 0; h < 12; h++) {
            const c = buildChart(y, m, d, h);
            if (assessGukeZabo(c).some((n) => n.verdict.includes('绵绵老耄衍祯祥'))) tanMiaoShou++;
          }
        }
      }
    }
    expect(tanMiaoShou).toBeGreaterThan(0);
  });

  it('锁12: B3000 语料锚——聪明/富足/贫贱/盗贼/驳杂 5 诗原文在库且源码收录', () => {
    const txt = readFileSync(QUANSHU, 'utf-8');
    expect(txt).toContain('文曲天相破军星，计策偏多性更灵');
    expect(txt).toContain('太阴入庙有光辉，财入财乡分外奇');
    expect(txt).toContain('命中吉曜不来临，火忌羊陀四正侵');
    expect(txt).toContain('命逢破耗与贪贞，七杀三方照及身');
    expect(txt).toContain('吉曜相扶凶曜临，百般巧艺不通亨');
    expect(txt).toContain('只做屠牛宰马人');
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_guke_zabo.ts'), 'utf-8');
    expect(src).toContain('一生巧艺有声名');
    expect(src).toContain('堆金积玉富豪儿');
    expect(src).toContain('一生暴怒又身贫');
    expect(src).toContain('一生面背刺痕新');
    expect(src).toContain('只做屠牛宰马人');
  });

  it('锁13: B3000 真锚——聪明（1941-11-15 h3 天相破军+昌曲会）', () => {
    const notes = assessGukeZabo(buildChart(1941, 11, 15, 3));
    const hit = notes.find((n) => n.category === '聪明');
    expect(hit).toBeTruthy();
    expect(hit?.verdict).toContain('计策偏多性更灵');
  });

  it('锁14: B3000 真锚——富足两面（太阴入庙 1940-1-9 h2 / 财入财乡 1940-1-9 h10）', () => {
    const h2 = assessGukeZabo(buildChart(1940, 1, 9, 2));
    const m = h2.find((n) => n.category === '富足');
    expect(m).toBeTruthy();
    expect(m?.verdict).toContain('太阴入庙坐命');
    const h10 = assessGukeZabo(buildChart(1940, 1, 9, 10));
    const c = h10.find((n) => n.category === '富足');
    expect(c).toBeTruthy();
    expect(c?.verdict).toContain('财入财乡');
  });

  it('锁15: B3000 真锚——贫贱（1940-1-9 h11 三条件齐备严口径）', () => {
    const notes = assessGukeZabo(buildChart(1940, 1, 9, 11));
    const hit = notes.find((n) => n.category === '贫贱');
    expect(hit).toBeTruthy();
    expect(hit?.verdict).toContain('火忌羊陀四正侵');
    expect(hit?.verdict).toContain('武曲廉贞巨破会');
  });

  it('锁16: B3000 真锚——盗贼（1940-1-15 h9 破耗贪贞+七杀三方+武曲迁移）', () => {
    const notes = assessGukeZabo(buildChart(1940, 1, 15, 9));
    const hit = notes.find((n) => n.category === '盗贼');
    expect(hit).toBeTruthy();
    expect(hit?.verdict).toContain('面背刺痕');
  });

  it('锁17: B3000 真锚——驳杂两面（归纳 1940-1-3 h1 / 严注屠牛宰马 1940-3-3 h7）', () => {
    const h1 = assessGukeZabo(buildChart(1940, 1, 3, 1));
    const g = h1.find((n) => n.category === '驳杂');
    expect(g).toBeTruthy();
    expect(g?.verdict).toContain('百般巧艺不通亨');
    const h7 = assessGukeZabo(buildChart(1940, 3, 3, 7));
    const y = h7.find((n) => n.category === '驳杂');
    expect(y).toBeTruthy();
    expect(y?.verdict).toContain('屠牛宰马');
  });

  it('锁11: 兼容——some(t => t.includes(...)) 断言风格全锁过', () => {
    // 汇总冒烟：扫描窗内至少覆盖 3 类注记且全数带语料 quote
    const cats = new Set<string>();
    for (let y = 1940; y <= 1943; y++) {
      for (let m = 1; m <= 12; m += 2) {
        for (let d = 3; d <= 27; d += 6) {
          for (let h = 0; h < 12; h++) {
            for (const n of assessGukeZabo(buildChart(y, m, d, h))) {
              cats.add(n.category);
              expect(n.quote.length).toBeGreaterThan(10);
              expect(n.verdict.length).toBeGreaterThan(6);
            }
          }
        }
      }
    }
    expect(cats.has('孤克')).toBe(true);
    expect(cats.has('寿夭')).toBe(true);
    expect(cats.has('残疾')).toBe(true);
    expect(cats.has('破相')).toBe(true);
  });
});
