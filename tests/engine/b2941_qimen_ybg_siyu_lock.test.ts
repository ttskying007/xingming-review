import { describe, it, expect } from 'vitest';
import { detectQimenPatterns, generateQimenChart, type QimenChart, type QimenCell } from '../../src/engine/qimen/qimen_engine';
import { NINE_STARS, EIGHT_DOORS } from '../../src/engine/qimen/qimen_params';
import { evaluateClassicRules } from '../../src/engine/common/classic_rule_engine';
import qimenPassages, { type ClassicPassage } from '../../src/engine/classics/qimen_passages';

const passagesById = (id: string): ClassicPassage | undefined => qimenPassages.find(p => p.id === id);

/**
 * B2941 测试锁：烟波钓叟歌四域判定补实装（星门伏吟/反吟、五不遇时、伏干格/飞干格、荧入太白）
 *
 * 语证（docs/gj/txt/xieli_bianfang.txt L6617《烟波钓叟歌》全文行，grep 电子文本直接核实）：
 * - 「就中伏吟为最凶，天蓬加着地天蓬。天蓬若到天英上，须知即是反吟宫。八门返复皆如此，生在生门死在死。
 *    纵令吉宿得奇门，万事皆凶不堪使」——伏吟=星/门归本宫；反吟=星/门落对冲宫（条文库 qm_ybg_018/019/020）
 * - 「五不遇时龙不精，号为日月损光明。时干来克日干上，甲日须知时忌庚」——时干克日干（qm_ybg_024）
 * - 「庚加日干为伏干，日干加庚飞干格」——庚加日干/日干加庚（qm_ybg_038）
 * - 「六庚加丙白入荧，六丙加庚荧入白。……荧入白兮贼须灭」——天盘丙加地盘庚（qm_ybg_035/036）
 *
 * 实装前缺口：qimen_passages 已收上述条文，detectQimenPatterns 仅 14 格局，四域判定缺失 → 证据链永不触发。
 * 实装位置：src/engine/qimen/qimen_engine.ts detectQimenPatterns（5b 荧入太白/20b 五不遇时/循环后全盘性质格）。
 */

function mockChart(over: {
  tian?: string[]; di?: string[]; stars?: string[]; doors?: string[]; gods?: string[]; zhiShi?: string;
  dayGanZhi?: string; hourGanZhi?: string;
}): QimenChart {
  const palaces = ['坎', '坤', '震', '巽', '中', '乾', '兑', '艮', '离'];
  const tian = over.tian ?? Array(9).fill('');
  const di = over.di ?? Array(9).fill('');
  return {
    type: 'hour', solarTerm: '春分', juNumber: 3, juType: 'yang', yuanType: '上元',
    tianPan: tian.map((q, i) => ({ palace: palaces[i], palaceIndex: i, diPanQi: di[i], tianPanQi: q, tianPanStar: over.stars?.[i] ?? '' })),
    diPan: di.map((q, i) => ({ palace: palaces[i], palaceIndex: i, diPanQi: q })),
    renPan: (over.doors ?? Array(9).fill('')).map(d => ({ palace: '', palaceIndex: 0, door: d || undefined })),
    shenPan: (over.gods ?? Array(9).fill('')).map(g => ({ palace: '', palaceIndex: 0, god: g || undefined })),
    kongWang: [], maXing: '寅', xunShou: '甲子戊', zhiFu: '天冲', zhiShi: over.zhiShi ?? '伤门',
    yearGanZhi: '甲子', monthGanZhi: '丙寅', dayGanZhi: over.dayGanZhi ?? '甲子', hourGanZhi: over.hourGanZhi ?? '甲子',
  } as unknown as QimenChart;
}

const names = (c: QimenChart) => detectQimenPatterns(c).map(p => p.name);
const has = (list: string[], p: string) => list.includes(p);

describe('B2941: 烟波钓叟歌四域判定补实装', () => {
  it('星门伏吟：天盘星/八门归本宫触发（坎宫天蓬/休门）', () => {
    const stars = Array(9).fill(''); stars[0] = '天蓬';
    const doors = Array(9).fill(''); doors[0] = '休门';
    const c = mockChart({ stars, doors });
    expect(has(names(c), '星门伏吟')).toBe(true);
    // 反证：星/门均不归位不触发
    const stars2 = Array(9).fill(''); stars2[0] = '天英';
    const doors2 = Array(9).fill(''); doors2[0] = '景门';
    expect(has(names(mockChart({ stars: stars2, doors: doors2 })), '星门伏吟')).toBe(false);
  });

  it('星门伏吟不误报：天禽寄坤二宫不计（中五宫跳过）', () => {
    // 坤二宫天盘星=天禽（NINE_STARS[4]）——若不跳过寄宫会误判「天禽归中五本宫」
    const stars = Array(9).fill(''); stars[1] = '天禽';
    const c = mockChart({ stars });
    expect(has(names(c), '星门伏吟')).toBe(false);
  });

  it('星门反吟：天蓬到离九（天英位）/休门到景门位触发', () => {
    const stars = Array(9).fill(''); stars[8] = '天蓬'; // 离9 落天蓬（坎1 之星）=对冲
    const c = mockChart({ stars });
    expect(has(names(c), '星门反吟')).toBe(true);
    const doors = Array(9).fill(''); doors[8] = '休门'; // 休门落离9=对冲
    expect(has(names(mockChart({ doors })), '星门反吟')).toBe(true);
  });

  it('五不遇时：甲日庚午时（时干庚克日干甲）触发；非克序/异性克不触发', () => {
    const c = mockChart({ dayGanZhi: '甲子', hourGanZhi: '庚午' });
    expect(has(names(c), '五不遇时')).toBe(true);
    // 非克序：乙日戊寅（戊非乙所忌之辛）不触发
    const c2 = mockChart({ dayGanZhi: '乙丑', hourGanZhi: '戊寅' });
    expect(has(names(c2), '五不遇时')).toBe(false);
    // 异性克不算：甲日己巳（己克甲但异性）不触发——同性紧邻相克口径
    const c3 = mockChart({ dayGanZhi: '甲子', hourGanZhi: '己巳' });
    expect(has(names(c3), '五不遇时')).toBe(false);
  });

  it('伏干格：天盘庚加地盘日干（甲遁于戊）触发；飞干格：天盘日干加地盘庚触发', () => {
    const tian = Array(9).fill(''); tian[0] = '庚';
    const di = Array(9).fill(''); di[0] = '戊'; // 甲日干遁于戊
    const c = mockChart({ tian, di, dayGanZhi: '甲子' });
    const n = names(c);
    expect(has(n, '伏干格')).toBe(true);
    expect(has(n, '飞干格')).toBe(false);
    // 反向：天盘戊（日干甲之遁仪）加地盘庚 = 飞干格
    const tian2 = Array(9).fill(''); tian2[0] = '戊';
    const di2 = Array(9).fill(''); di2[0] = '庚';
    const c2 = mockChart({ tian: tian2, di: di2, dayGanZhi: '甲子' });
    const n2 = names(c2);
    expect(has(n2, '飞干格')).toBe(true);
    expect(has(n2, '伏干格')).toBe(false);
  });

  it('荧入太白：天盘丙加地盘庚触发（与太白入荧方向互反）', () => {
    const tian = Array(9).fill(''); tian[0] = '丙';
    const di = Array(9).fill(''); di[0] = '庚';
    const n = names(mockChart({ tian, di }));
    expect(has(n, '荧入太白')).toBe(true);
    expect(has(n, '太白入荧')).toBe(false);
    // 反向：天盘庚加地盘丙 = 太白入荧（既有判定维持）
    const tian2 = Array(9).fill(''); tian2[0] = '庚';
    const di2 = Array(9).fill(''); di2[0] = '丙';
    const n2 = names(mockChart({ tian: tian2, di: di2 }));
    expect(has(n2, '太白入荧')).toBe(true);
    expect(has(n2, '荧入太白')).toBe(false);
  });

  it('真实盘扫描：四域格局均有实锚命中（2020-2025 全月扫描）', () => {
    const wanted = ['星门伏吟', '星门反吟', '五不遇时', '伏干格', '飞干格', '荧入太白'];
    const seen = new Set<string>();
    for (let y = 2020; y <= 2025; y++) {
      for (let m = 1; m <= 12 && seen.size < wanted.length; m++) {
        for (let d = 1; d <= 28 && seen.size < wanted.length; d += 3) {
          for (let h = 0; h < 24 && seen.size < wanted.length; h++) {
            const c = generateQimenChart({ year: y, month: m, day: d, hour: h });
            for (const p of detectQimenPatterns(c)) if (wanted.includes(p.name)) seen.add(p.name);
          }
        }
      }
    }
    for (const w of wanted) expect(seen.has(w)).toBe(true);
  });

  it('真实盘实证锚（_tmp_b2941_scan.json 新表扫描）：伏吟/反吟/五不遇时(13时)/飞干(15时)/伏干(17时)/荧入太白', () => {
    const c0 = generateQimenChart({ year: 2020, month: 1, day: 1, hour: 1 });
    expect(has(names(c0), '星门伏吟')).toBe(true);
    const c13 = generateQimenChart({ year: 2020, month: 1, day: 1, hour: 13 });
    // 癸卯日/己未时——统宗谱锚例「癸日己未」逐字命中
    expect(c13.dayGanZhi?.[0]).toBe('癸');
    expect(c13.hourGanZhi).toBe('己未');
    expect(has(names(c13), '五不遇时')).toBe(true);
    const c15 = generateQimenChart({ year: 2020, month: 1, day: 1, hour: 15 });
    expect(has(names(c15), '飞干格')).toBe(true);
    const c17 = generateQimenChart({ year: 2020, month: 1, day: 1, hour: 17 });
    expect(has(names(c17), '伏干格')).toBe(true);
    const c11 = generateQimenChart({ year: 2020, month: 1, day: 1, hour: 11 });
    expect(has(names(c11), '星门反吟')).toBe(true);
    const c47 = generateQimenChart({ year: 2020, month: 1, day: 4, hour: 7 });
    // 丙午日/壬辰时——统宗谱锚例「丙日壬辰」逐字命中；同盘另宫荧入太白
    expect(c47.dayGanZhi?.[0]).toBe('丙');
    expect(c47.hourGanZhi).toBe('壬辰');
    expect(has(names(c47), '荧入太白')).toBe(true);
  });

  it('九星/八门索引常量对齐（NINE_STARS/EIGHT_DOORS 宫序=洛书序）', () => {
    expect(NINE_STARS[0]).toBe('天蓬');
    expect(NINE_STARS[8]).toBe('天英');
    expect(EIGHT_DOORS[0]).toBe('休门');
    expect(EIGHT_DOORS[8]).toBe('景门');
  });

  it('条文挂载：qm_ybg_018/024/035/036/038 rule 与文本对齐（B2941 补挂载+修正 035/036 错位）', () => {
    expect(passagesById('qm_ybg_018')?.rule?.triggers).toEqual(['星门伏吟', '星门反吟']);
    expect(passagesById('qm_ybg_024')?.rule?.triggers).toEqual(['五不遇时']);
    expect(passagesById('qm_ybg_038')?.rule?.triggers).toEqual(['伏干格', '飞干格']);
    // 035 文本=「六庚加丙白入荧」句 → trigger 只能是太白入荧（原误挂白虎猖狂/青龙逃走）
    expect(passagesById('qm_ybg_035')?.rule?.triggers).toEqual(['太白入荧']);
    expect(passagesById('qm_ybg_035')?.text).toContain('白入荧');
    // 036 文本=「荧入白兮贼须灭」句 → trigger 只能是荧入太白（原误挂上格）
    expect(passagesById('qm_ybg_036')?.rule?.triggers).toEqual(['荧入太白']);
    expect(passagesById('qm_ybg_036')?.text).toContain('贼须灭');
    // 「上格」原文在 qm_ybg_039，其挂载维持不变（上格（小格）特征经 includes 语义命中「小格」trigger）
    expect(passagesById('qm_ybg_039')?.rule?.triggers).toContain('小格');
  });

  it('证据链端到端：星门伏吟/五不遇时特征 → evaluateClassicRules 真计分（此前永不触发缺口闭环）', () => {
    const ev1 = evaluateClassicRules(qimenPassages, ['星门伏吟']);
    const e18 = ev1.find(e => e.passageId === 'qm_ybg_018');
    expect(e18).toBeDefined();
    expect(e18!.scoreDelta).toBeLessThan(0);
    const ev2 = evaluateClassicRules(qimenPassages, ['五不遇时']);
    const e24 = ev2.find(e => e.passageId === 'qm_ybg_024');
    expect(e24).toBeDefined();
    expect(e24!.scoreDelta).toBeLessThan(0);
    // 荧入太白：qm_ybg_036 计分（负值小口）+ qm_ybg_035 纯引文/规则不误触发
    const ev3 = evaluateClassicRules(qimenPassages, ['荧入太白']);
    expect(ev3.find(e => e.passageId === 'qm_ybg_036')).toBeDefined();
    expect(ev3.find(e => e.passageId === 'qm_ybg_035')).toBeUndefined();
  });
});
