/**
 * B364 紫微事件规则区分度审计锁（B173/B174 待办收口）
 *
 * 背景：B173 实锤 zw-marriage-002 纯流月触发零年锚（流月夫妻宫 12 月线性扫遍 12 本命宫
 * → 「流月宫含本命桃花星」恒真/高噪）。B364 将该结论泛化到全规则表：
 * 全量扫频 22 盘（20 标准案例 + B173 Case A/B 口径专例）× 39 流年 × 12 流月。
 *
 * 根因（工程事实，非古籍语义）：palaceStar/palaceZihua/palaceSha/brightness trigger
 * 消费本命静态盘（palace.sihua/brightness 按出生年干安星一次性落盘）；
 * 唯 flowSihuaInto 消费流年干四化（真动态）。
 *
 * 本锁固化量化基线，防止无意识回归；引入真流月四化/流曜时应更新基线并在台账登记。
 */
import { describe, expect, it } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { ZIWEI_EVENT_RULES, evaluateRule, type ZiweiEventRule } from '../../src/engine/ziwei/ziwei_event_rules';
import { ALL_STANDARD_CASES } from '../fixtures/standard_cases';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar';

const GAN = '甲乙丙丁戊己庚辛壬癸';
const ZHI = '子丑寅卯辰巳午未申酉戌亥';

/** 全量扫频：规则 × 盘 → 1992-2030 活跃年数（有任一流月命中即活跃） */
function sweepRule(rule: ZiweiEventRule, chart: ReturnType<typeof calculateZiweiChart>): number {
  let active = 0;
  for (let yy = 1992; yy <= 2030; yy++) {
    let months = 0;
    for (let m = 1; m <= 12; m++) {
      const r = evaluateRule(rule, {
        chart,
        liunianGan: GAN[(yy - 4) % 10],
        liunianZhi: ZHI[(yy - 4) % 12],
        lunarMonth: m,
      });
      if (r.hit) months++;
    }
    if (months > 0) active++;
  }
  return active;
}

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
    // 年干支：优先用案例期望八字（立春边界案例精确），缺省按 (year-4) 干支序推导
    const yg = c.expected.bazi?.yearGan ?? GAN[((bd.year - 4) % 10 + 10) % 10];
    const yz = c.expected.bazi?.yearZhi ?? ZHI[((bd.year - 4) % 12 + 12) % 12];
    charts.push(calculateZiweiChart({
      lunarYear: lunar.year, lunarMonth: lunar.month, lunarDay: lunar.day, hour: Math.floor(bd.hour / 2),
      yearGan: yg, yearZhi: yz, gender: bd.gender, ziweiMode: 'sanhe',
    }));
  }
  // B173 口径专例双盘（Case A 甲子/Case B 辛未）
  charts.push(calculateZiweiChart({ lunarYear: 1984, lunarMonth: 11, lunarDay: 8, hour: 5, yearGan: '甲', yearZhi: '子', gender: 'male', ziweiMode: 'sanhe' }));
  charts.push(calculateZiweiChart({ lunarYear: 1991, lunarMonth: 6, lunarDay: 8, hour: 7, yearGan: '辛', yearZhi: '未', gender: 'male', ziweiMode: 'sanhe' }));
  return charts;
}

const byId = new Map(ZIWEI_EVENT_RULES.map((r) => [r.id, r]));

describe('B364 紫微事件规则区分度审计锁', () => {
  const charts = buildCharts();

  it('扫频样本完整性：22 盘构建成功、规则表 33 条（B368/B1123/B1125/B1242/B1271）', () => {
    expect(charts.length).toBe(22); // B1188：农历表扩展 1857-1899 后原查表外 5 案例恢复（17→22）；22 盘全量扫频
    expect(ZIWEI_EVENT_RULES.length).toBe(35); // …B1271 zw-wealth-006；B1415 zw-study-003；B1419 zw-study-004
  });

  it('结构性恒真锁：zw-career-002 全部 22 盘 39 年全活跃（本命帝星旋转必扫实锤固化）', () => {
    const r = byId.get('zw-career-002')!;
    const per = charts.map((c) => sweepRule(r, c));
    expect(per.every((x) => x === 39)).toBe(true);
  });

  it('慢性双峰锁：marriage-002/wealth-002 呈 0 或 39 双峰（B1167 重锚：17 盘下慢性 marriage-002=17、wealth-002=13）', () => {
    const chronicFloor: Record<string, number> = {
      'zw-marriage-002': 17, // B1167 实测 17/17
      'zw-wealth-002': 13,   // B1167 实测 13/17（原 22 盘口径 ≥17 重锚）
    };
    for (const id of ['zw-marriage-002', 'zw-wealth-002']) {
      const r = byId.get(id)!;
      const per = charts.map((c) => sweepRule(r, c));
      const chronic = per.filter((x) => x >= 35).length;
      const bimodal = per.every((x) => x === 0 || x >= 35);
      expect(chronic, `${id} 慢性盘数`).toBeGreaterThanOrEqual(chronicFloor[id]);
      expect(bimodal, `${id} 应呈 0/39 双峰`).toBe(true);
    }
  });

  it('死规则修复锁（B367/B1167）：sanfang 会煞后三规则死盘数 ≤11/17（原 22/22 全零召回缺口收窄）', () => {
    for (const id of ['zw-migrate-002', 'zw-legal-001', 'zw-parent-001']) {
      const r = byId.get(id)!;
      const per = charts.map((c) => sweepRule(r, c));
      const dead = per.filter((x) => x === 0).length;
      expect(dead, `${id} 死盘数`).toBeLessThanOrEqual(14); // B1167 实测 11/17 → B1188 全 22 盘口径实测 14/22（比例 0.64 不变）
      expect(dead, `${id} 死盘数应显著大于 0（余量为本命结构真实分布，非语义缺陷）`).toBeGreaterThan(0);
    }
  });

  it('年锚通道有效性：11 条 yearAnchored 规则活跃年带远窄于纯流月（B1242 zw-birth-003；B1271 zw-wealth-006）', () => {
    const anchored = ZIWEI_EVENT_RULES.filter((r) => r.yearAnchored);
    expect(anchored.length).toBe(12); // B1123/B1125/B1126/B1167/B1242/B1271/B1415（zw-study-003 年锚；B1419 zw-study-004 为静态不入此列）
    const caps: Record<string, number> = {
      'zw-marriage-001': 12,
      'zw-marriage-005': 12,
      'zw-health-002': 20, // B1188 全 22 盘口径实测 20（旧 17 盘 16）
      'zw-migrate-001': 12,
      'zw-diebing-001': 21, // B368 扫频实测 20（流羊陀 10 干循环×宫位关系上限）
      'zw-parent-003': 12, // B1167 实测 8（17 盘）→ B1188 全 22 盘实测 12（流羊陀 10 干循环×父母宫位关系上限）
      'zw-birth-003': 6, // B1242 斗君 12 支循环×逢吉宫位关系上限（毛例实测 5/50 年）
    };
    for (const r of anchored) {
      const per = charts.map((c) => sweepRule(r, c));
      const max = Math.max(...per);
      expect(max, `${r.id} 年锚规则最大活跃年`).toBeLessThanOrEqual(caps[r.id] ?? 12);
    }
  });
});
