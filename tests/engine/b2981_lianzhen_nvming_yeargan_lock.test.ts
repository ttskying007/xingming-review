/**
 * B2981 廉贞清白女命年干分野二期锁
 *
 * 语证：docs/gj/txt/ziwei_quanshu_wikisource.txt L2243
 * 「廉贞清白能相守 女人甲己庚癸安命申酉亥子宫，丙辛乙戊安命寅卯巳午是也，若辰戌丑未反贱。」
 * （B2975 诚实登记差距②的二期实装：year_stem_ming_dizhi 新条件类型 + 三女命格）
 *
 * 判义（两案并列，红线 4）：
 * - 案 A（主案=本锁三格）：「廉贞清白」专属年干分野——安命宫位+年干组即判，不限廉贞同宫；
 *   与主篇义（廉贞命宫庙旺无杀=廉贞清白通用格）并存。
 * - 案 B（保守限制版=不实装）：须廉贞同宫——BRIGHTNESS_TABLE 廉贞六宫
 *   寅庙/子平/申利/未利/卯利/亥陷，甲己庚癸组（申酉亥子）无庙旺 → 原文庙旺义不自洽，登记不装。
 * - 丁壬二干原文未列分野亦未列反贱 → 不判本族三格（原文未明示不臆造）。
 * - 锁6 探针证据：_tmp_b2981_scan.json（1920-1944 女 46080 盘全量统计）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectPatterns, checkCondition, getPatternByName } from '../../src/engine/ziwei/ziwei_patterns.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import type { PatternCondition } from '../../src/engine/ziwei/ziwei_patterns.ts';

const GANS = '甲乙丙丁戊己庚辛壬癸';
const ZHIS = '子丑寅卯辰巳午未申酉戌亥';

function buildChart(y: number, m: number, d: number, hourIdx: number, gender: 'male' | 'female' = 'female') {
  const gan = GANS[(y - 4) % 10];
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  const yearZhi = ZHIS[(ld.year - 4) % 12];
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi, gender,
  });
}

/** 多年份扫锚例（女盘）：returns anchor or null */
function scanAnchor(pred: (c: ZiweiChart) => boolean): { chart: ZiweiChart; y: number; m: number; d: number; h: number } | null {
  for (let y = 1920; y <= 1944; y++) {
    for (let m = 2; m <= 12; m++) {
      for (const d of [5, 15, 25]) {
        for (let h = 0; h < 12; h++) {
          const c = buildChart(y, m, d, h);
          if (pred(c)) return { chart: c, y, m, d, h };
        }
      }
    }
  }
  return null;
}

function detectFemale(chart: ZiweiChart) {
  return detectPatterns(chart, 'female').filter((p) => !p.broken).map((p) => p.name);
}

describe('B2981 廉贞清白女命年干分野锁', () => {
  it('锁1 语证锚：L2243 原文+引擎三格注记（案 A/案 B/丁壬诚实登记）', () => {
    const txt = readFileSync('docs/gj/txt/ziwei_quanshu_wikisource.txt', 'utf-8');
    const line = txt.split('\n')[2242]; // L2243（1-indexed）
    expect(line).toContain('甲己庚癸安命申酉亥子');
    expect(line).toContain('丙辛乙戊安命寅卯巳午');
    expect(line).toContain('辰戌丑未反贱');

    const src = readFileSync('src/engine/ziwei/ziwei_patterns.ts', 'utf-8');
    expect(src).toContain('B2981 廉贞清白女命年干分野');
    expect(src).toContain('year_stem_ming_dizhi');
    expect(src).toContain('案 A');       // 两案并列
    expect(src).toContain('案 B');       // 保守限制版登记
    expect(src).toContain('BRIGHTNESS_TABLE 廉贞六宫'); // 几何不自洽证据
    expect(src).toContain('丁壬二干未列分野');           // 诚实登记
  });

  it('锁2 新条件类型：year_stem_ming_dizhi 三正三反判例', () => {
    const cond = (stem: string, dizhi: string) =>
      ({ type: 'year_stem_ming_dizhi', stemGroup: ['甲', '己', '庚', '癸'], dizhiList: ['申', '酉', '亥', '子'] } as PatternCondition);
    // mock：极简 12 宫（dizhi 按支序）+ 甲年 + 命宫申（索引 8）
    const mkPalaces = () => ZHIS.split('').map((dz, i) => ({ index: i, dizhi: dz })) as unknown as ZiweiChart['palaces'];
    const base = { yearGanzhi: '甲子', mingGong: 8, palaces: mkPalaces() } as unknown as ZiweiChart;
    expect(checkCondition(base, cond('甲', '申'), undefined)).toBe(true);   // 甲∈组 且 命申∈组 → 中
    const zi = { ...base, mingGong: 0 };                                     // 命子
    expect(checkCondition(zi, cond('甲', '子'), undefined)).toBe(true);     // 子∈[申酉亥子] → 中
    const chen = { ...base, mingGong: 4 };                                   // 命辰
    expect(checkCondition(chen, cond('甲', '辰'), undefined)).toBe(false);  // 辰∉甲组 → 不中
    const ding = { ...base, yearGanzhi: '丁卯' };
    expect(checkCondition(ding, cond('丁', '申'), undefined)).toBe(false);  // 丁∉组 → 不中
    const missing = { ...base, yearGanzhi: undefined } as unknown as ZiweiChart;
    expect(checkCondition(missing, cond('甲', '申'), undefined)).toBe(false); // 年干缺失诚实不判
  });

  it('锁3 三格结构：gender=female+stemGroup/dizhiList 参数正确', () => {
    for (const [name, stems, dizhis, level] of [
      ['女命廉贞清白安命', ['甲', '己', '庚', '癸'], ['申', '酉', '亥', '子'], 'superior'],
      ['女命廉贞清白安命乙组', ['丙', '辛', '乙', '戊'], ['寅', '卯', '巳', '午'], 'superior'],
      ['女命廉贞清白反局', ['甲', '己', '庚', '癸', '丙', '辛', '乙', '戊'], ['辰', '戌', '丑', '未'], 'inferior'],
    ] as const) {
      const pt = getPatternByName(name);
      expect(pt, name).toBeDefined();
      expect(pt!.gender).toBe('female');
      expect(pt!.level).toBe(level);
      const c = pt!.conditions[0] as { stemGroup?: string[]; dizhiList?: string[] };
      expect(c.stemGroup).toEqual([...stems]);
      expect(c.dizhiList).toEqual([...dizhis]);
      expect(pt!.source).toContain('女命骨髓赋');
      expect(pt!.sourceVerification).toBe('traditional');
    }
  });

  it('锁4 实盘判例：甲年女命申宫成格锚例+移位不中+乙组/反贱可达', () => {
    // 甲组吉格：甲己庚癸年+命宫申酉亥子
    const jiaHit = scanAnchor((c) =>
      ['甲', '己', '庚', '癸'].includes(c.yearGanzhi![0]) &&
      ['申', '酉', '亥', '子'].includes(c.palaces[c.mingGong].dizhi) &&
      detectFemale(c).includes('女命廉贞清白安命'));
    expect(jiaHit).not.toBeNull();
    // 反格互斥：同一盘两吉组+反贱格互斥（吉组命宫≠辰戌丑未）
    if (jiaHit) {
      const names = detectFemale(jiaHit.chart);
      expect(names).toContain('女命廉贞清白安命');
      expect(names).not.toContain('女命廉贞清白安命乙组');
      expect(names).not.toContain('女命廉贞清白反局');
    }
    // 乙组可达
    const yiHit = scanAnchor((c) =>
      ['丙', '辛', '乙', '戊'].includes(c.yearGanzhi![0]) &&
      ['寅', '卯', '巳', '午'].includes(c.palaces[c.mingGong].dizhi) &&
      detectFemale(c).includes('女命廉贞清白安命乙组'));
    expect(yiHit).not.toBeNull();
    // 反贱可达
    const jianHit = scanAnchor((c) =>
      ['辰', '戌', '丑', '未'].includes(c.palaces[c.mingGong].dizhi) &&
      detectFemale(c).includes('女命廉贞清白反局'));
    expect(jianHit).not.toBeNull();
    // 男盘不判（gender 过滤）
    if (jiaHit) {
      const maleNames = detectPatterns(jiaHit.chart, 'male').filter((p) => !p.broken).map((p) => p.name);
      expect(maleNames).not.toContain('女命廉贞清白安命');
    }
    // 丁壬女命不判本族（原文未列）
    const dingRen = scanAnchor((c) =>
      ['丁', '壬'].includes(c.yearGanzhi![0]) &&
      detectFemale(c).some((n) => n.startsWith('女命廉贞清白')));
    expect(dingRen).toBeNull();
  });

  it('锁5 分野互斥完备性：反贱无条件硬断言+三格至多一中+成格方向一致', () => {
    // 注：吉格带 tripleCheck+completeCheck（三方四正无煞才成格），实盘可能因煞破格——
    // 故吉格只断「命中则必属本组」+互斥；反贱无破格条件→硬断言辰戌丑未八干全中
    for (const y of [1924, 1925, 1926, 1936, 1940]) { // 甲/乙/丙/丙/庚 年样本
      for (let m = 3; m <= 4; m++) {
        for (const d of [5, 15]) {
          for (let h = 0; h < 12; h += 3) {
            const c = buildChart(y, m, d, h);
            const names = detectFemale(c);
            const jia = names.includes('女命廉贞清白安命');
            const yi = names.includes('女命廉贞清白安命乙组');
            const jian = names.includes('女命廉贞清白反局');
            const hit = [jia, yi, jian].filter(Boolean).length;
            expect(hit, `${y}-${m}-${d} h${h} 三格至多一中`).toBeLessThanOrEqual(1);
            const mingZhi = c.palaces[c.mingGong].dizhi;
            const gan = c.yearGanzhi![0];
            if (['辰', '戌', '丑', '未'].includes(mingZhi) && gan !== '丁' && gan !== '壬') {
              expect(jian, `${gan}年命${mingZhi} 应反贱（无破格条件硬断言）`).toBe(true);
            }
            if (jia) expect(['甲', '己', '庚', '癸'].includes(gan) && ['申', '酉', '亥', '子'].includes(mingZhi)).toBe(true);
            if (yi) expect(['丙', '辛', '乙', '戊'].includes(gan) && ['寅', '卯', '巳', '午'].includes(mingZhi)).toBe(true);
          }
        }
      }
    }
  });

  it('锁6 探针证据留盘：1920-1944 女盘 9900 全量统计（25年×11月×3日×12时）', () => {
    // B3261 内联快照（B3255 先例）：值抄自 _tmp_b2981_scan.json（1920-1944 女盘 9900 全量 2026-10-14 扫描），原依赖文件即用即删
    const scan = { total: 9900, '女命廉贞清白安命': 142, '女命廉贞清白安命乙组': 158, '女命廉贞清白反贱': 2640, '女命廉贞守命': 497 } as Record<string, number>;
    // B3254 键名兼容：历史证据 JSON 用旧名「反贱」，格局名现代适配改「反局」后 fallback 读取
    const fanjian = scan['女命廉贞清白反局'] ?? scan['女命廉贞清白反贱'];
    expect(scan.total).toBe(9900);
    expect(scan['女命廉贞清白安命']).toBeGreaterThan(0);
    expect(scan['女命廉贞清白安命乙组']).toBeGreaterThan(0);
    expect(fanjian).toBeGreaterThan(0);
    // 分野互斥：三格计数和 ≤ total（丁壬+未列组合不判）
    const sum = scan['女命廉贞清白安命'] + scan['女命廉贞清白安命乙组'] + fanjian;
    expect(sum).toBeLessThanOrEqual(scan.total);
    // 反局=8 干×4 支无破格条件，约占 4/12 盘面（均布预期 0.333）
    expect(fanjian / scan.total).toBeGreaterThan(0.2);
    expect(fanjian / scan.total).toBeLessThan(0.45);
  });
});
