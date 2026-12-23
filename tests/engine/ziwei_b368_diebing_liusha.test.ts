/**
 * B368 紫微「羊陀迭并」流年流曜接入锁（B116 流羊陀零消费收口 + 年层真锚扩充）
 *
 * 古籍语证（docs/gj/txt/ziwei_quanshu_wikisource.txt，嘉靖庚戌刊本维基文库逐字）：
 * - 卷二「安流禄流羊流陀诀」L763-764：「假如己丑流年流禄在午、流羊在未、流陀在巳」
 * - 卷四 L1994 诗曰：「羊陀迭并命难逃，七杀重逢祸必遭，太岁二限临此地，十生九死不坚牢」
 * - 卷四 L2297 定义：「除宫亦忌，守命宫有羊陀。流年遇羊陀，为迭并。」
 * - L1991 论羊陀迭并例：庚年生人命卯宫原有酉宫擎羊，流年又遇流羊流陀为迭并（含冲照）
 *
 * 修复定位：B116 实现 calcLiuLiuYangTuo 后零消费（「供流年煞曜判定」落空），本批
 * 接入 ziwei_event_rules：新 trigger 'liuShaDiebing' + 规则 zw-diebing-001（yearAnchored，
 * 紫微事件引擎首个纯年层真锚凶断规则）。B368 扫频（22 盘×39 年，B364 口径）：
 * 4/22 盘有迭并年（20/20/7/19 年），18 盘零为本命命宫无羊陀结构分布（古籍语义限
 * 「守命宫有羊陀」者），无 chronic≥35——年区分度真实。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { calcLiuLiuYangTuo } from '../../src/engine/ziwei/ziwei_liuliuyangtuo';
import {
  ZIWEI_EVENT_RULES,
  evaluateRule,
  type ZiweiEventTriggerContext,
} from '../../src/engine/ziwei/ziwei_event_rules';
import { ALL_STANDARD_CASES } from '../fixtures/standard_cases';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar';

const GAN = '甲乙丙丁戊己庚辛壬癸';
const ZHI = '子丑寅卯辰巳午未申酉戌亥';
const BRANCH_NAMES = '子丑寅卯辰巳午未申酉戌亥';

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

describe('B368 羊陀迭并流年流曜锁', () => {
  const charts = buildCharts();

  it('古籍语证锚定：迭并定义/诗曰/流曜安诀逐字在证', () => {
    const txt = readFileSync('docs/gj/txt/ziwei_quanshu_wikisource.txt', 'utf-8');
    const anchors = [
      '安流禄流羊流陀诀',
      '假如己丑流年流禄在午、流羊在未、流陀在巳',
      '羊陀迭并命难逃，七杀重逢祸必遭，太岁二限临此地，十生九死不坚牢',
      '守命宫有羊陀。流年遇羊陀，为迭并',
    ];
    for (const a of anchors) {
      expect(txt.includes(a), `语证「${a}」`).toBe(true);
    }
  });

  it('流曜对拍锁：L764 己丑例逐字（流禄午/流羊未/流陀巳）+ 十干全表', () => {
    // L764 原例
    const jichou = calcLiuLiuYangTuo('己');
    expect(BRANCH_NAMES[jichou.liuLu]).toBe('午');
    expect(BRANCH_NAMES[jichou.liuYang]).toBe('未');
    expect(BRANCH_NAMES[jichou.liuTuo]).toBe('巳');
    // 安禄存诀十干：甲寅 乙卯 丙巳 丁午 戊巳 己午 庚申 辛酉 壬亥 癸子
    const LU_EXPECT: Record<string, string> = {
      '甲': '寅', '乙': '卯', '丙': '巳', '丁': '午', '戊': '巳',
      '己': '午', '庚': '申', '辛': '酉', '壬': '亥', '癸': '子',
    };
    for (const [g, br] of Object.entries(LU_EXPECT)) {
      const r = calcLiuLiuYangTuo(g);
      expect(BRANCH_NAMES[r.liuLu], `${g}禄`).toBe(br);
      // 禄前擎羊后陀罗
      expect(r.liuYang, `${g}羊=禄+1`).toBe((r.liuLu + 1) % 12);
      expect(r.liuTuo, `${g}陀=禄-1`).toBe((r.liuLu + 11) % 12);
    }
  });

  it('规则语义锁：diebing-001 为 yearAnchored + liuShaDiebing 单 trigger，月不变', () => {
    const r = byId.get('zw-diebing-001');
    expect(r).toBeTruthy();
    expect(r!.yearAnchored).toBe(true);
    expect(r!.triggers.length).toBe(1);
    expect(r!.triggers[0].type).toBe('liuShaDiebing');
    expect(r!.basis).toContain('羊陀迭并命难逃');
  });

  it('年区分度锁：22 盘 4 盘有迭并年（无 chronic≥35），命中年 12 月全平（纯年层）', () => {
    const rule = byId.get('zw-diebing-001')!;
    let activeCharts = 0;
    for (const chart of charts) {
      let activeYears = 0;
      let monthInvariant = true;
      for (let yy = 1992; yy <= 2030; yy++) {
        const hit = evaluateRule(rule, {
          chart, liunianGan: GAN[(yy - 4) % 10], liunianZhi: ZHI[(yy - 4) % 12], lunarMonth: 1,
        } as ZiweiEventTriggerContext).hit;
        if (hit) {
          activeYears++;
          for (let m = 2; m <= 12; m++) {
            if (!evaluateRule(rule, {
              chart, liunianGan: GAN[(yy - 4) % 10], liunianZhi: ZHI[(yy - 4) % 12], lunarMonth: m,
            } as ZiweiEventTriggerContext).hit) {
              monthInvariant = false;
            }
          }
        }
      }
      if (activeYears > 0) {
        activeCharts++;
        expect(activeYears, '活跃年数上限（流羊陀 10 干循环×宫位关系）').toBeLessThan(35);
        expect(monthInvariant, '纯年层规则应月不变').toBe(true);
      }
    }
    expect(activeCharts, '命宫坐羊陀盘数（本命结构分布）').toBe(5); // B1188 全 22 盘口径（B1166 时代 17 盘 4）
  });
});
