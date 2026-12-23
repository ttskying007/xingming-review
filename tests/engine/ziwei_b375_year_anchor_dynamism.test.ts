/**
 * B375 紫微年锚规则动态性审计锁（B364 扫频的年锚补完）
 *
 * 背景：B364 扫频聚焦静态双峰（palace* trigger 家族）；B375 对 5 条 yearAnchored 规则
 * （marriage-001/marriage-005/health-002/migrate-001/diebing-001）做 22 盘×39 年年层分解。
 *
 * 机制定案（tsx 探针实测，22 标准盘）：
 * - flowSihuaInto 4 条（marriage-001/marriage-005/health-002/migrate-001）：
 *   流月命宫 12 月旋转，每年仅 1 个月使「四化星本命宫→相对宫」匹配事件宫 →
 *   每盘 39 年总命中月 ≤39（机制上界）；实测 3-16 月/盘，稀疏=机制忠实非召回缺口；
 * - diebing-001：活跃年 7-20/39 由流年干周期决定（LIUNIAN_LU×生年羊陀宫位），
 *   活跃年内 12/12 月恒真=流羊流陀全年盘踞（《全书》「流年遇羊陀为迭并」为年粒度
 *   事件，月粒度渲染机制忠实）；年层有真实区分度（4/22 盘活跃、无盘 39/39 恒真）。
 *
 * 锁定不变量（防未来 trigger 改动无声破坏动态性）：
 * 1. 年锚规则任一盘不得 39/39 年恒真（慢性化禁令）
 * 2. flowSihuaInto 规则每盘总命中月 ≤39（流月命宫旋转机制上界）
 * 3. diebing-001 活跃年内必 12/12 月（年粒度事件月渲染忠实性）
 */
import { describe, expect, it } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { ZIWEI_EVENT_RULES, evaluateRule } from '../../src/engine/ziwei/ziwei_event_rules';
import { ALL_STANDARD_CASES } from '../fixtures/standard_cases';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar';

const GAN = '甲乙丙丁戊己庚辛壬癸';
const ZHI = '子丑寅卯辰巳午未申酉戌亥';

function buildCharts(): Array<ReturnType<typeof calculateZiweiChart>> {
  const charts: Array<ReturnType<typeof calculateZiweiChart>> = [];
  for (const c of ALL_STANDARD_CASES) {
    const bd = c.birthData;
    // B1166：solarToLunarAccurate 查表 1900-2100，此前对查表外日期静默返回垃圾农历
    // （实测 1893-12-26 → {year:1900, day:-2226}），守卫修复后显式抛错——查表外标准案例
    // （pre-1900-01-31：毛/蒋/周/孙/极端日期）诚实跳过；紫微盘需农历者由 lunarDate
    // override 提供（runner 契约）
    let lunar: ReturnType<typeof solarToLunarAccurate>;
    try {
      lunar = solarToLunarAccurate(new Date(bd.year, bd.month - 1, bd.day, bd.hour, bd.minute));
    } catch {
      continue; // 查表外日期（B1166 守卫），诚实跳过
    }
    const yg = c.expected.bazi?.yearGan ?? GAN[((bd.year - 4) % 10 + 10) % 10];
    const yz = c.expected.bazi?.yearZhi ?? ZHI[((bd.year - 4) % 12 + 12) % 12];
    charts.push(calculateZiweiChart({
      lunarYear: lunar.year, lunarMonth: lunar.month, lunarDay: lunar.day, hour: Math.floor(bd.hour / 2),
      yearGan: yg, yearZhi: yz, gender: bd.gender, ziweiMode: 'sanhe',
    }));
  }
  charts.push(calculateZiweiChart({ lunarYear: 1984, lunarMonth: 11, lunarDay: 8, hour: 5, yearGan: '甲', yearZhi: '子', gender: 'male', ziweiMode: 'sanhe' }));
  charts.push(calculateZiweiChart({ lunarYear: 1991, lunarMonth: 6, lunarDay: 8, hour: 7, yearGan: '辛', yearZhi: '未', gender: 'male', ziweiMode: 'sanhe' }));
  return charts;
}

/** 年锚规则集（B175 定义：triggers 含 flowSihuaInto 或 diebing 流羊陀） */
const ANCHORED_RULES = ZIWEI_EVENT_RULES.filter(r => r.yearAnchored);

describe('B375 年锚规则动态性锁', () => {
  const charts = buildCharts();

  it('年锚规则 12 条存在（B175/B368/B1167/B1242/B1271/B1415 基线）', () => {
    expect(ANCHORED_RULES.map(r => r.id).sort()).toEqual(
      ['zw-birth-002', 'zw-birth-003', 'zw-diebing-001', 'zw-health-002', 'zw-migrate-001', 'zw-migrate-003', 'zw-marriage-001', 'zw-marriage-005', 'zw-parent-002', 'zw-parent-003', 'zw-study-003', 'zw-wealth-006'].sort(), // B1123+B1125+B1126+B1167+B1242+B1271+B1415（zw-study-003 年锚）
    );
  });

  it('禁令：任一年锚规则在任一盘不得 39/39 年恒真（慢性化禁令）', () => {
    for (const rule of ANCHORED_RULES) {
      charts.forEach((chart, ci) => {
        let activeYears = 0;
        for (let yy = 1992; yy <= 2030; yy++) {
          let hit = false;
          for (let m = 1; m <= 12 && !hit; m++) {
            hit = evaluateRule(rule, { chart, liunianGan: GAN[(yy - 4) % 10], liunianZhi: ZHI[(yy - 4) % 12], lunarMonth: m }).hit;
          }
          if (hit) activeYears++;
        }
        expect(activeYears, `${rule.id} #c${ci} 活跃年 ${activeYears}/39（=39 即慢性化，违反 B375 禁令）`).toBeLessThan(39);
      });
    }
  });

  it('flowSihuaInto 机制上界：每盘总命中月 ≤39（流月命宫旋转每年至多 1 匹配月）', () => {
    const sihuaRules = ANCHORED_RULES.filter(r => r.triggers.some(t => t.type === 'flowSihuaInto'));
    expect(sihuaRules.length).toBe(4);
    for (const rule of sihuaRules) {
      charts.forEach((chart, ci) => {
        let hitMonths = 0;
        for (let yy = 1992; yy <= 2030; yy++) {
          for (let m = 1; m <= 12; m++) {
            if (evaluateRule(rule, { chart, liunianGan: GAN[(yy - 4) % 10], liunianZhi: ZHI[(yy - 4) % 12], lunarMonth: m }).hit) hitMonths++;
          }
        }
        expect(hitMonths, `${rule.id} #c${ci} 命中月 ${hitMonths} 超 39 机制上界（流月旋转破坏）`).toBeLessThanOrEqual(39);
      });
    }
  });

  it('diebing-001 年粒度忠实性：活跃年内必 12/12 月命中（流羊陀全年盘踞）', () => {
    const rule = ZIWEI_EVENT_RULES.find(r => r.id === 'zw-diebing-001')!;
    for (const chart of charts) {
      for (let yy = 1992; yy <= 2030; yy++) {
        let hitMonths = 0;
        for (let m = 1; m <= 12; m++) {
          if (evaluateRule(rule, { chart, liunianGan: GAN[(yy - 4) % 10], liunianZhi: ZHI[(yy - 4) % 12], lunarMonth: m }).hit) hitMonths++;
        }
        // 要么 0 月（年不迭并）要么 12 月（年层迭并全年成立），不存在部分月
        expect([0, 12], `diebing-001 ${yy} 年命中 ${hitMonths} 月（年粒度事件应全月成立或全年不成立）`).toContain(hitMonths);
      }
    }
  });
});
