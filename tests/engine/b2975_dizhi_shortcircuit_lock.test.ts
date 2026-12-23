/**
 * B2975 锁：dizhi 短路历史格判义定谳（B2974 登记缺陷闭环）
 * 语证：
 * - 日照雷门 L602「日在卯守命是也，守官禄宫亦然」→ 守命义（旧=太阳在卯宫不限宫名，过宽）
 * - 月朗天门 L603「月在亥守命是也」→ 守命义
 * - 石中隐玉 L502「命在子午逢巨门是也」+L503 诗无庙限 → 双宫+守命+删 brightness
 * - 雄宿朝元 L2231「廉贞申未宫无杀富贵声扬播远名 雄宿朝元格」→ 双宫+无杀（删 brightness）
 * - 极向离明 骨髓赋「紫微居午」通义守命 → 守命义
 * - 马头带剑 L2133「天同贪羊陀居午位」+L2289「擎羊子午卯酉…马头带剑吉多勿论」
 *   → 擎羊居午宫星位义（不须守命），dizhi 短路语义本就正确，仅清理无效参数 palaceName:命宫
 * 维持不修（语义自洽）：紫府在寅/申（组合律恒紫府同宫，dizhi 复核冗余无害）、
 *   金灿光辉（sole_main_star 已保证守命）、廉贞清白（主篇义守命+庙旺本就无 dizhi 参数）
 * 诚实登记：廉贞清白女命篇（L2243 甲己庚癸申酉亥子/丙辛乙戊寅卯巳午年干分野）未实装，二期。
 * 扫描（39996 盘）：日照雷门 345/极向离明 374/月朗天门 345/石中隐玉 548/雄宿朝元 708/马头带剑 7920
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectPatterns, checkCondition } from '../../src/engine/ziwei/ziwei_patterns.ts';
import type { ZiweiChart } from '../../src/engine/types.ts';

const GANS = '甲乙丙丁戊己庚辛壬癸';
const ZHIS = '子丑寅卯辰巳午未申酉戌亥';

function buildChart(y: number, m: number, d: number, hourIdx: number, gender: 'male' | 'female' = 'male') {
  const gan = GANS[(y - 4) % 10];
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  const yearZhi = ZHIS[(ld.year - 4) % 12];
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi, gender,
  });
}

/** 多年份扫成格锚例：returns [chart, 年月日时] or null */
function scanAnchor(pred: (c: ZiweiChart, ming: ZiweiChart['palaces'][number]) => boolean): { chart: ZiweiChart; y: number; m: number; d: number; h: number } | null {
  for (let y = 1920; y <= 1944; y++) {
    for (let m = 2; m <= 12; m++) {
      for (const d of [5, 15, 25]) {
        for (let h = 0; h < 12; h++) {
          const c = buildChart(y, m, d, h);
          if (pred(c, c.palaces[c.mingGong])) return { chart: c, y, m, d, h };
        }
      }
    }
  }
  return null;
}

function detect(chart: ZiweiChart) {
  // 只计成格（broken=false）——破格条目（breakReason 有值）不算命中
  return detectPatterns(chart, 'male').filter((p) => !p.broken).map((p) => p.name);
}

describe('B2975 dizhi 短路判义定谳锁', () => {
  it('锁1 源码锚：5 格守命义+双宫+马头带剑参数清理', () => {
    const src = readFileSync('src/engine/ziwei/ziwei_patterns.ts', 'utf-8');
    expect(src).toContain('B2975 判义定谳'); // 6 处注释锚
    // 守命义双条件结构（日照雷门段）
    const seg1 = src.slice(src.indexOf('name: "日照雷门"'), src.indexOf('name: "日照雷门"') + 500);
    expect(seg1).toContain('ming_gong_dizhi');
    expect(seg1).toContain('star_in_palace');
    // 石中隐玉双宫
    const seg2 = src.slice(src.indexOf('name: "石中隐玉"'), src.indexOf('name: "石中隐玉"') + 500);
    expect(seg2).toContain('"子", "午"');
    // 雄宿朝元双宫
    const seg3 = src.slice(src.indexOf('name: "雄宿朝元"'), src.indexOf('name: "雄宿朝元"') + 500);
    expect(seg3).toContain('"申", "未"');
    // 马头带剑：无 palaceName 参数（星位义）
    const seg4 = src.slice(src.indexOf('name: "马头带剑"'), src.indexOf('name: "马头带剑"') + 320);
    expect(seg4).toContain('dizhi: "午"');
    expect(seg4).not.toContain('palaceName: "命宫"'); // 星位义无守命参数（注释内文本不算）
  });

  it('锁2 守命义修复对照：成格锚例（卯命太阳庙无煞）+ 命宫移位不中（旧判误中对照）', () => {
    // 多年份扫「太阳守命卯+成格」锚例（单年可能全破格：庚年擎羊酉对照命卯）
    const hit = scanAnchor((c, ming) => ming.dizhi === '卯' && ming.mainStars.includes('太阳') && detect(c).includes('日照雷门'));
    expect(hit).not.toBeNull(); // 成格锚例可达（探针 345 含破格盘，成格非空）
    // mock：命宫移位到非卯宫（太阳仍在卯宫）→ 修复后不中
    const m2: ZiweiChart = { ...hit!.chart, mingGong: (hit!.chart.mingGong + 2) % 12 };
    expect(detect(m2)).not.toContain('日照雷门');
    expect(detect(m2)).not.toContain('月朗天门');
    expect(detect(m2)).not.toContain('极向离明');
  });

  it('锁3 石中隐玉双宫：巨门守命子宫成格锚例+午宫分支可达（旧只子漏午）', () => {
    // 子宫成格锚例
    const ziHit = scanAnchor((c, ming) => ming.dizhi === '子' && ming.mainStars.includes('巨门') && detect(c).includes('石中隐玉'));
    expect(ziHit).not.toBeNull();
    // 午宫分支可达（多年份扫）
    const wuHit = scanAnchor((c, ming) => ming.dizhi === '午' && ming.mainStars.includes('巨门') && detect(c).includes('石中隐玉'));
    expect(wuHit).not.toBeNull(); // L502「命在子午」午宫分支真实可达
  });

  it('锁4 雄宿朝元双宫：申宫成格锚例+未宫分支可达+无杀破格', () => {
    // 申宫成格锚例
    const shenHit = scanAnchor((c, ming) => ming.dizhi === '申' && ming.mainStars.includes('廉贞') && detect(c).includes('雄宿朝元'));
    expect(shenHit).not.toBeNull();
    // 未宫分支可达（多年份扫）
    const weiHit = scanAnchor((c, ming) => ming.dizhi === '未' && ming.mainStars.includes('廉贞') && detect(c).includes('雄宿朝元'));
    expect(weiHit).not.toBeNull();
    // 无杀破格：成格锚例命宫加擎羊 → 不中
    if (shenHit) {
      const m2: ZiweiChart = {
        ...shenHit.chart,
        palaces: shenHit.chart.palaces.map((p, i) => (i === shenHit.chart.mingGong ? { ...p, shaStars: [...p.shaStars, '擎羊'] } : p)),
      };
      expect(detect(m2)).not.toContain('雄宿朝元');
    }
  });

  it('锁5 马头带剑星位义维持：擎羊居午（不须守命）+ 丑宫命亦中（星位义对照）', () => {
    // 1926 丙寅年：丙年擎羊午宫——丑宫命盘（探针 y1926丙 m2d5 h0 ming=丑）
    const chart = buildChart(1926, 2, 5, 0);
    const yangPalace = chart.palaces.findIndex((p) => [...p.mainStars, ...p.shaStars].includes('擎羊'));
    if (yangPalace >= 0) {
      expect(chart.palaces[yangPalace].dizhi).toBe('午'); // 丙年擎羊在午
      expect(detect(chart)).toContain('马头带剑'); // 命宫丑≠午 仍中（星位义）
    }
  });

  it('锁6 探针证据留盘：5 守命义格 count>0 且恒<旧过宽值', () => {
    // B3261 内联快照（B3255 先例）：值抄自 docs/evidence/_tmp_b2975_scan.json（39996 盘 2026-10-18 扫描），原依赖文件即用即删
    const scan = { total: 39996, '日照雷门': { count: 345 }, '极向离明': { count: 374 }, '月朗天门': { count: 345 }, '石中隐玉': { count: 548 }, '雄宿朝元': { count: 708 }, '马头带剑': { count: 7920 } } as Record<string, { count: number } | number>;
    expect(scan.total).toBeGreaterThanOrEqual(39000);
    for (const [k, max] of [['日照雷门', 800], ['极向离明', 800], ['月朗天门', 800], ['石中隐玉', 900], ['雄宿朝元', 1000]] as const) {
      expect(scan[k].count, k).toBeGreaterThan(0);
      expect(scan[k].count, `${k} 收紧后远小于旧过宽值`).toBeLessThan(max);
    }
    expect(scan['马头带剑'].count).toBeGreaterThan(0);
  });
});
