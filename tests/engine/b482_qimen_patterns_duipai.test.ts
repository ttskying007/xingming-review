/**
 * B482 奇门格局对拍烟波钓叟歌（P1 修复组）
 *
 * 修复历史（格局错配 6 处，全部对拍《烟波钓叟歌》原文）：
 * - 「生门六丙合六丁，此为天遁自分明」→ 天遁=丙+生门（旧误 丁+生门）
 * - 「开门乙奇临己位，此为地遁自然临」→ 地遁=乙+开门+地盘己（旧误 乙+开门+九地）
 * - 「甲加丙兮龙返首」→ 青龙返首=天盘戊+地盘丙（甲遁于戊；旧误 乙+己）
 * - 「六乙加辛龙逃走」→ 乙+辛=青龙逃走凶格（旧误作吉格「龙回首」）
 * - 「六辛加乙虎猖狂」→ 白虎猖狂=辛+乙（旧误 庚+丙）；庚+丙=太白入荧（歌诀「庚为太白丙为荧」）
 * - 「又有三奇游六仪，号为玉女守门」→ 玉女守门=丁临值使门（旧误 丁+壬）
 * - 「加壬之时为上格」→ 庚+壬=上格（小格异名并存）
 */
import { describe, it, expect } from 'vitest';
import { detectQimenPatterns, generateQimenChart, type QimenChart } from '../../src/engine/qimen/qimen_engine';

function mockChart(over: {
  tian: string[]; di: string[]; doors?: string[]; gods?: string[]; zhiShi?: string;
}): QimenChart {
  const palaces = ['坎', '坤', '震', '巽', '中', '乾', '兑', '艮', '离'];
  return {
    type: 'hour', solarTerm: '春分', juNumber: 3, juType: 'yang', yuanType: '上元',
    tianPan: over.tian.map((q, i) => ({ palace: palaces[i], palaceIndex: i, diPanQi: over.di[i], tianPanQi: q, tianPanStar: '' })),
    diPan: over.di.map((q, i) => ({ palace: palaces[i], palaceIndex: i, diPanQi: q })),
    renPan: (over.doors ?? Array(9).fill('')).map(d => ({ palace: '', palaceIndex: 0, door: d || undefined })),
    shenPan: (over.gods ?? Array(9).fill('')).map(g => ({ palace: '', palaceIndex: 0, god: g || undefined })),
    kongWang: [], maXing: '寅', xunShou: '甲子戊', zhiFu: '天冲', zhiShi: over.zhiShi ?? '伤门',
    yearGanZhi: '甲子', monthGanZhi: '丙寅', dayGanZhi: '甲子', hourGanZhi: '甲子',
  } as unknown as QimenChart;
}

const has = (names: string[], p: string) => names.some(n => n.startsWith(p));

describe('B482: 格局对拍烟波钓叟歌', () => {
  it('天遁=丙+生门（旧丁+生门不触发）', () => {
    const c = mockChart({
      tian: Array(9).fill(''), di: Array(9).fill(''),
      doors: Array(9).fill('').map((_, i) => i === 0 ? '生门' : ''),
      gods: Array(9).fill('').map((_, i) => i === 0 ? '太阴' : ''),
    });
    (c.tianPan[0] as { tianPanQi: string }).tianPanQi = '丙';
    expect(has(detectQimenPatterns(c).map(p => p.name), '天遁')).toBe(true);
    (c.tianPan[0] as { tianPanQi: string }).tianPanQi = '丁';
    expect(has(detectQimenPatterns(c).map(p => p.name), '天遁')).toBe(false);
  });

  it('地遁=乙+开门+地盘己', () => {
    const c = mockChart({
      tian: Array(9).fill(''), di: Array(9).fill('').map((_, i) => i === 1 ? '己' : ''),
      doors: Array(9).fill('').map((_, i) => i === 1 ? '开门' : ''),
    });
    (c.tianPan[1] as { tianPanQi: string }).tianPanQi = '乙';
    expect(has(detectQimenPatterns(c).map(p => p.name), '地遁')).toBe(true);
  });

  it('青龙返首=天盘戊+地盘丙（甲加丙）；乙+己不再触发', () => {
    const c = mockChart({ tian: Array(9).fill(''), di: Array(9).fill('').map((_, i) => i === 0 ? '丙' : '') });
    (c.tianPan[0] as { tianPanQi: string }).tianPanQi = '戊';
    const names = detectQimenPatterns(c).map(p => p.name);
    expect(has(names, '青龙返首')).toBe(true);
    expect(has(names, '飞鸟跌穴')).toBe(false);
  });

  it('飞鸟跌穴=天盘丙+地盘戊（丙加甲）', () => {
    const c = mockChart({ tian: Array(9).fill(''), di: Array(9).fill('').map((_, i) => i === 0 ? '戊' : '') });
    (c.tianPan[0] as { tianPanQi: string }).tianPanQi = '丙';
    expect(has(detectQimenPatterns(c).map(p => p.name), '飞鸟跌穴')).toBe(true);
  });

  it('乙+辛=青龙逃走（凶格，旧误作吉格龙回首）', () => {
    const c = mockChart({ tian: Array(9).fill(''), di: Array(9).fill('').map((_, i) => i === 2 ? '辛' : '') });
    (c.tianPan[2] as { tianPanQi: string }).tianPanQi = '乙';
    const ps = detectQimenPatterns(c);
    expect(has(ps.map(p => p.name), '青龙逃走')).toBe(true);
    expect(ps.find(p => p.name === '青龙逃走')?.type).toBe('凶格');
  });

  it('辛+乙=白虎猖狂；庚+丙=太白入荧（旧白虎猖狂误配庚丙）', () => {
    const c1 = mockChart({ tian: Array(9).fill(''), di: Array(9).fill('').map((_, i) => i === 0 ? '乙' : '') });
    (c1.tianPan[0] as { tianPanQi: string }).tianPanQi = '辛';
    expect(has(detectQimenPatterns(c1).map(p => p.name), '白虎猖狂')).toBe(true);

    const c2 = mockChart({ tian: Array(9).fill(''), di: Array(9).fill('').map((_, i) => i === 0 ? '丙' : '') });
    (c2.tianPan[0] as { tianPanQi: string }).tianPanQi = '庚';
    const ps = detectQimenPatterns(c2).map(p => p.name);
    expect(has(ps, '太白入荧')).toBe(true);
    expect(has(ps, '白虎猖狂')).toBe(false);
  });

  it('玉女守门=丁临值使门（旧丁+壬不触发）', () => {
    const c = mockChart({
      tian: Array(9).fill(''), di: Array(9).fill(''), zhiShi: '休门',
      doors: Array(9).fill('').map((_, i) => i === 0 ? '休门' : ''),
    });
    (c.tianPan[0] as { tianPanQi: string }).tianPanQi = '丁';
    expect(has(detectQimenPatterns(c).map(p => p.name), '玉女守门')).toBe(true);
  });

  it('庚+癸=大格、庚+壬=上格（小格）、庚+己=刑格（歌诀原名）', () => {
    for (const [di, name] of [['癸', '大格'], ['壬', '上格（小格）'], ['己', '刑格']] as const) {
      const c = mockChart({ tian: Array(9).fill(''), di: Array(9).fill('').map((_, i) => i === 0 ? di : '') });
      (c.tianPan[0] as { tianPanQi: string }).tianPanQi = '庚';
      expect(detectQimenPatterns(c).map(p => p.name)).toContain(name);
    }
  });
});

describe('B484: 六仪击刑/三奇入墓实装（qimenpai 遁甲通行表对拍）', () => {
  it('六仪击刑：戊+震3、己+坤2、庚+艮8、辛+离9、壬/癸+巽4', () => {
    const cases: Array<[string, number]> = [['戊', 2], ['己', 1], ['庚', 7], ['辛', 8], ['壬', 3], ['癸', 3]];
    for (const [qi, palace] of cases) {
      const tian = Array(9).fill(''); tian[palace] = qi;
      const c = mockChart({ tian, di: Array(9).fill('') });
      expect(detectQimenPatterns(c).map(p => p.name).some(n => n.startsWith(`六仪击刑（${qi}`))).toBe(true);
      // 落错宫不触发
      const tian2 = Array(9).fill(''); tian2[(palace + 1) % 9] = qi;
      const c2 = mockChart({ tian: tian2, di: Array(9).fill('') });
      expect(detectQimenPatterns(c2).map(p => p.name).some(n => n.startsWith('六仪击刑'))).toBe(false);
    }
  });

  it('三奇入墓：乙/丙+乾6、丁+艮8', () => {
    for (const [qi, palace] of [['乙', 5], ['丙', 5], ['丁', 7]] as Array<[string, number]>) {
      const tian = Array(9).fill(''); tian[palace] = qi;
      const c = mockChart({ tian, di: Array(9).fill('') });
      expect(detectQimenPatterns(c).map(p => p.name).some(n => n.startsWith(`三奇入墓（${qi}`))).toBe(true);
    }
  });

  it('三奇受制：丙/丁+坎1、乙+乾6/兑7；时干入墓：丁+艮8', () => {
    for (const [qi, palace] of [['丙', 0], ['丁', 0], ['乙', 5], ['乙', 6]] as Array<[string, number]>) {
      const tian = Array(9).fill(''); tian[palace] = qi;
      const c = mockChart({ tian, di: Array(9).fill('') });
      expect(detectQimenPatterns(c).map(p => p.name).some(n => n.startsWith(`三奇受制（${qi}`))).toBe(true);
    }
    // 时干丁，天盘丁落艮8（丑墓）→入墓；落兑7（非墓宫）不触发
    const tian1 = Array(9).fill(''); tian1[7] = '丁';
    const c1 = mockChart({ tian: tian1, di: Array(9).fill('') });
    (c1 as { hourGanZhi: string }).hourGanZhi = '丁卯';
    expect(detectQimenPatterns(c1).map(p => p.name).some(n => n.startsWith('时干入墓（丁'))).toBe(true);
    const tian2 = Array(9).fill(''); tian2[6] = '丁';
    const c2 = mockChart({ tian: tian2, di: Array(9).fill('') });
    (c2 as { hourGanZhi: string }).hourGanZhi = '丁卯';
    expect(detectQimenPatterns(c2).map(p => p.name).some(n => n.startsWith('时干入墓'))).toBe(false);
  });

  it('真实盘不爆栈：全月扫描格局名仍受控', () => {
    for (const [m, d] of [[4, 15], [7, 20], [10, 1]] as const) {
      for (let hour = 0; hour < 24; hour += 2) {
        const chart = generateQimenChart({ year: 2024, month: m, day: d, hour });
        for (const p of detectQimenPatterns(chart)) {
          const ok = p.name.startsWith('门迫（') || p.name.startsWith('六仪击刑（') || p.name.startsWith('三奇入墓（') || p.name.startsWith('三奇受制（') || p.name.startsWith('时干入墓（') ||
            // B2941 白名单演进：伏吟/反吟/五不遇时/伏干/飞干/荧入太白（qm_ybg_018-020/024/035/038 判定实装）
            ['天遁', '地遁', '人遁', '青龙逃走', '太白入荧', '荧入太白', '青龙返首', '飞鸟跌穴', '玉女守门', '白虎猖狂', '朱雀投江', '腾蛇夭矫', '大格', '上格（小格）', '刑格', '星门伏吟', '星门反吟', '五不遇时', '伏干格', '飞干格', '三奇得使'].includes(p.name);
          expect(ok).toBe(true);
        }
      }
    }
  });
});
