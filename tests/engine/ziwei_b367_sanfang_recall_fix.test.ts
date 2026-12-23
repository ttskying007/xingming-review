/**
 * B367 紫微死规则召回缺口古籍核查与修复锁
 *
 * B364 登记召回缺口：zw-migrate-002/zw-legal-001/zw-parent-001 全库零触发，
 * 根因为 palaceSha 同宫语义过窄——「化忌宫」与「羊陀宫」非同宫时 AND 永假。
 *
 * 古籍核查（docs/gj/txt/ziwei_quanshu_wikisource.txt，嘉靖庚戌刊本维基文库逐字）：
 * - 「会羊陀」= 交会语义非同宫限定：L1932「三方又会羊陀火铃空劫，为下格贫贱」、
 *   L1288「会羊陀火铃化忌」、L1383「廉贞火羊陀会凶」、L1443「若无火忌羊陀会」、
 *   L2104「紫微武曲破军会羊陀欺公祸乱」、L2195「昌曲左右会羊陀当生异痣」
 * - 事宫凶会语证：L51「凶星會於父母遷移，刑傷破祖」、L52「刑殺同廉貞於官祿，
 *   枷杻難逃」、L150「官符會刑殺於遷移，離鄉遠配」、L82「陀耗囚之星守父母之纏」
 *
 * 修复：新增 ZiweiEventTrigger 'palaceShaSanfang'（三方四正含本宫/三合/对宫查煞），
 * 三条死规则 palaceSha → palaceShaSanfang。
 * 修复后量化（同 B364 22 盘口径）：死盘 22/22 → 14/22（余 14 盘为本命结构真实
 * 无羊陀会事件宫，非语义缺陷）；8 盘呈 1..39 正常区分度分布。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import {
  ZIWEI_EVENT_RULES,
  evaluateRule,
  evaluateTrigger,
  getFlowPalaceIndex,
  type ZiweiEventTrigger,
  type ZiweiEventTriggerContext,
} from '../../src/engine/ziwei/ziwei_event_rules';
import { ALL_STANDARD_CASES } from '../fixtures/standard_cases';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar';

const GAN = '甲乙丙丁戊己庚辛壬癸';
const ZHI = '子丑寅卯辰巳午未申酉戌亥';

const byId = new Map(ZIWEI_EVENT_RULES.map((r) => [r.id, r]));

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

describe('B367 死规则召回缺口修复锁', () => {
  const charts = buildCharts();

  it('古籍语证锚定：维基文库本「会羊陀」交会语义与事宫凶会原句逐字在证', () => {
    const txt = readFileSync('docs/gj/txt/ziwei_quanshu_wikisource.txt', 'utf-8');
    const anchors = [
      '三方又会羊陀火铃空劫', // L1932（简转录段）
      '會於父母遷移，刑傷破祖', // L51
      '刑殺同廉貞於官祿，枷杻難逃', // L52
      '官符會刑殺於遷移離鄉遠配', // L150（原文无逗号）
      '陀耗囚之星守父母之纏', // L82
    ];
    for (const a of anchors) {
      expect(txt.includes(a), `语证「${a}」`).toBe(true);
    }
  });

  it('trigger 语义锁：三条修复规则已换用 palaceShaSanfang，且三方四正语义命中异宫羊陀', () => {
    for (const id of ['zw-migrate-002', 'zw-legal-001', 'zw-parent-001']) {
      const r = byId.get(id)!;
      expect(r.triggers.some((t) => t.type === 'palaceShaSanfang'), `${id} 应含 sanfang trigger`).toBe(true);
      expect(r.triggers.some((t) => t.type === 'palaceSha'), `${id} 不应残留同宫 palaceSha`).toBe(false);
    }
    // 语义直测：构造流月盘「迁移宫」无煞但其对宫/三合有擎羊 → sanfang 命中、同宫 miss
    const chart = charts[0];
    const ctx: ZiweiEventTriggerContext = { chart, liunianGan: '甲', liunianZhi: '子', lunarMonth: 1 };
    const qianyiIdx = getFlowPalaceIndex(ctx, '迁移');
    // 找羊陀实际所在宫（本命盘静态落盘）
    const yangPalace = chart.palaces.findIndex((p) => p.shaStars.includes('擎羊'));
    expect(yangPalace).toBeGreaterThanOrEqual(0);
    const sanfang = [qianyiIdx, (qianyiIdx + 4) % 12, (qianyiIdx + 8) % 12, (qianyiIdx + 6) % 12];
    if (!sanfang.includes(yangPalace)) {
      // 羊陀不在迁移三方四正：同宫 trigger 必 miss、sanfang trigger 也应 miss（语义一致性）
      const sanT = evaluateTrigger({ type: 'palaceShaSanfang', palace: '迁移', sha: ['擎羊'] } as ZiweiEventTrigger, ctx);
      const sameT = evaluateTrigger({ type: 'palaceSha', palace: '迁移', sha: ['擎羊'] } as ZiweiEventTrigger, ctx);
      expect(sanT.hit).toBe(false);
      expect(sameT.hit).toBe(false);
    } else {
      const sanT = evaluateTrigger({ type: 'palaceShaSanfang', palace: '迁移', sha: ['擎羊'] } as ZiweiEventTrigger, ctx);
      expect(sanT.hit).toBe(true);
      expect(sanT.evidence[0]).toContain('三方四正会');
    }
  });

  it('修复后区分度锁：三规则死盘数 11/17（B1167 重锚；6 盘正常区分度分布），与 B364 22/22 全零收窄', () => {
    for (const id of ['zw-migrate-002', 'zw-legal-001', 'zw-parent-001']) {
      const r = byId.get(id)!;
      const per = charts.map((c) => {
        let active = 0;
        for (let yy = 1992; yy <= 2030; yy++) {
          let months = 0;
          for (let m = 1; m <= 12; m++) {
            const ev = evaluateRule(r, { chart: c, liunianGan: GAN[(yy - 4) % 10], liunianZhi: ZHI[(yy - 4) % 12], lunarMonth: m });
            if (ev.hit) months++;
          }
          if (months > 0) active++;
        }
        return active;
      });
      const dead = per.filter((x) => x === 0).length;
      expect(dead, `${id} 死盘数`).toBe(14); // B1188 全 22 盘口径重锚（B1167 17 盘口径 11；原 22 盘 14）
    }
  });
});
