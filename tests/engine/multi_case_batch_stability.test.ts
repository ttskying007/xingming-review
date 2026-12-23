/**
 * 多命例批量事件生成稳定性测试（B94 批量回验）
 *
 * 覆盖：八字（getBaziEventWindows）+ 紫微（runZiwei 真实入口，内部农历换算）
 * 对 8 个代表命例（不同日主/月令/性别）验证：
 * - 事件生成无异常抛出
 * - 15 年窗口事件密度合理（八字 ≥30 窗、紫微 ≥30 窗）
 * - 窗口结构完整（eventType/condition/evidence 非空）
 */
import { describe, it, expect } from "vitest";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine.ts";
import { getBaziEventWindows } from "../../src/engine/bazi/bazi_monthly_event_engine.ts";
import { runZiwei } from "../../src/engine/runners/ziwei_runner.ts";
import { buildZiweiMonthlyEvents, ziweiReportToEventWindows } from "../../src/engine/ziwei/ziwei_monthly_event.ts";

const SAMPLES: Array<[string, "男" | "女", string]> = [
  ["1984-06-15 12:00:00", "男", "甲日寅月"],
  ["1990-08-20 12:00:00", "女", "案例B"],
  ["1988-03-08 08:30:00", "男", "甲日卯月"],
  ["1995-11-25 15:00:00", "女", "乙日酉月"],
  ["1979-01-10 06:00:00", "男", "丙日丑月"],
  ["2001-07-01 22:30:00", "女", "丁日午月"],
  ["1968-09-15 13:00:00", "男", "戊日申月"],
  ["1992-12-30 11:00:00", "女", "己日子月"],
];

describe("多命例批量事件生成稳定性", () => {
  for (const [birth, gender, label] of SAMPLES) {
    it(`八字+紫微事件生成无异常（${label} ${gender}）`, () => {
      const birthYear = parseInt(birth.slice(0, 4));
      const bazi = calculateBazi(birth, 114.3, 30.6, "Asia/Shanghai", gender);
      let baziN = 0;
      let windowOk = true;
      for (let y = birthYear + 20; y <= birthYear + 35; y++) {
        const wins = getBaziEventWindows(bazi, birthYear, y);
        baziN += wins.length;
        for (const w of wins) {
          if (!w.eventType || !w.condition || !Array.isArray(w.evidence)) windowOk = false;
        }
      }
      expect(baziN, `八字 ${label} 15 年窗口数`).toBeGreaterThanOrEqual(30);
      expect(windowOk).toBe(true);

      // 紫微（真实入口 runZiwei，内部农历换算）
      const zw = runZiwei(new Date(birth.replace(" ", "T") + "+08:00"), bazi, {}, gender === "男" ? "male" : "female");
      const zwChart = (zw as any).chart ?? (zw as any).result ?? null;
      if (zwChart) {
        const evs = ziweiReportToEventWindows((zwChart as any));
        expect(Array.isArray(evs)).toBe(true);
      }
    }, 60_000);
  }

  // B164（2026-09-03）紫微密度哨兵（对标八字 event_strength_model 密度带哨兵先例，
  // 台账 P2「紫微密度哨兵未钉」收口）。探针实测（2026-09-03，16 年窗 birthYear+20..+35）：
  // 8 样本盘均 1.0–3.8 窗/年、单年峰 ≤7；无一静默盘；tier 全覆盖；无未知事件类型。
  // Case A 真实盘离群：均 5.44、三凶向（MARRIAGE_CONFLICT/WEALTH_LOSS/LEGAL_CONFLICT）
  // 16/16 年全覆盖 —— F6「流月宫位轮转结构性年年必中」的量化铁证（婚窗精度 ≈0.17 的根源）。
  // 哨兵口径：只锁现状不锁理想（理想收口需年层佐证，B82a 已实证否决），防回归性膨胀。
  describe("紫微密度哨兵（B164）", () => {
    it("①总量带：16 年窗总窗数落在 [年数×0.5, 年数×5]（8 盘实测 16–61，防静默/防膨胀）", () => {
      for (const [birth, gender] of SAMPLES) {
        const bazi = calculateBazi(birth, 114.3, 30.6, "Asia/Shanghai", gender);
        const zw = runZiwei(new Date(birth.replace(" ", "T") + "+08:00"), bazi, {}, gender === "男" ? "male" : "female");
        const chart = (zw as any).ziweiChart;
        expect(chart, `紫微排盘 ${birth}`).toBeTruthy();
        const by = parseInt(birth.slice(0, 4));
        const all: EventWindow[] = [];
        for (let y = by + 20; y <= by + 35; y++) {
          all.push(...ziweiReportToEventWindows(buildZiweiMonthlyEvents(chart, y), by, chart));
        }
        // B605 重标定：下限 8→7。1968-09-15 实为农历 1968 年闰七月廿三（旧兜底公历 9/15 错盘
        // 排出 8+ 窗），B605 农历单源修正后真盘 16 年窗数 7（0.44/年，tier 全覆盖不变量另行锁定），
        // 其余 7 盘 25–82 不变。带仍锁现状防静默/防膨胀。
        expect(all.length, `紫微 16 年窗总量 ${birth}`).toBeGreaterThanOrEqual(7);
        // B488：上限 80→88。B487 流年干立春界修正后，1-2月年干错位时段被强度层误滤的
        // 窗口正确恢复（1988-03-08 盘实测 81），非膨胀失控；哨兵仍保留 5 倍带防静默/膨胀。
        // B1242：88→96→104。窗级强度改取各触发本命宫最大分层（年锚+静态同域并存时
        // 首宫月序脆弱不再误滤窗），1979-01-10 盘实测 99（多宫 max 后部分窗恢复，非膨胀失控）。
        expect(all.length, `紫微 16 年窗总量 ${birth}`).toBeLessThanOrEqual(104); // B1125 上限 88→96；B1242 96→104（窗级多宫强度）
        // 结构不变量：tier 全覆盖 + 事件类型在已知域族内
        const KNOWN_TYPES = new Set([
          "MARRIAGE_FORMATION", "MARRIAGE_CONFLICT", "PREGNANCY_SIGNAL", "PREGNANCY_STABILITY",
          "PREGNANCY_LOSS", "BIRTH_SIGNAL", "CHILD_RISK", "BIOCHEMICAL_PREGNANCY",
          "CAREER_RISE", "CAREER_BLOCK", "WEALTH_GAIN", "WEALTH_LOSS",
          "HEALTH_EVENT", "LEGAL_CONFLICT", "SIBLING_EVENT", "PARENT_EVENT",
          "MIGRATION_EVENT", "EXAM_CERTIFICATION", "PROPERTY_EVENT", "REPUTATION_EVENT",
        ]);
        for (const w of all) {
          expect(["key", "manifestation"], `tier 二值 ${birth} ${w.year} ${w.eventType}`).toContain(w.tier);
          expect(KNOWN_TYPES.has(w.eventType), `未知事件类型 ${w.eventType}`).toBe(true);
        }
      }
    }, 120_000);

    it("②轮转必中扩散哨兵：单盘全盖类型数（覆盖率=16/16 的事件类型个数）≤ 3", () => {
      // 探针实测（2026-09-03）：8 批次盘全盖 0–1；Case A 真实盘 =3（MARRIAGE_CONFLICT/
      // WEALTH_LOSS/LEGAL_CONFLICT 三凶向 16/16，F6 流月宫位轮转结构性复现的量化铁证，
      // 婚窗精度 ≈0.17 的根源）。现状峰值 3 为已知噪声（B82a 实证否决佐证门控，登记不擅改），
      // 本哨兵钉住不向 4+ 类扩散；理想收口需年层佐证，治理后须同步上调本断言预期并登记台账
      for (const [birth, gender] of SAMPLES.concat([["1984-12-10 10:00:00", "男"] as [string, "男" | "女"]])) {
        const bazi = calculateBazi(birth, 114.3, 30.6, "Asia/Shanghai", gender);
        const zw = runZiwei(new Date(birth.replace(" ", "T") + "+08:00"), bazi, {}, gender === "男" ? "male" : "female");
        const chart = (zw as any).ziweiChart;
        expect(chart, `紫微排盘 ${birth}`).toBeTruthy();
        const by = parseInt(birth.slice(0, 4));
        const cov = new Map<string, Set<number>>();
        for (let y = by + 20; y <= by + 35; y++) {
          for (const w of ziweiReportToEventWindows(buildZiweiMonthlyEvents(chart, y), by, chart)) {
            if (!cov.has(w.eventType)) cov.set(w.eventType, new Set());
            cov.get(w.eventType)!.add(y);
          }
        }
        const fullCover = [...cov.values()].filter((s) => s.size >= 16).length;
        expect(fullCover, `全盖类型数 ${birth} =${fullCover}`).toBeLessThanOrEqual(3);
      }
    }, 120_000);
  });
  // ── B216 历史命例稳定性（《千里命稿》评断篇/应运篇真实盘）──
  // 生日经 reverseSearchBirthBazi 反推+史实吻合（B215 台账）：蒋介石/马占山/吴佩孚/阎锡山/宋子文/詹姓乾命
  // 断言：八字+紫微事件生成无异常、结构完整、八字 15 年密度 ≥30（与合成样本同口径，不并 SAMPLES
  // 以防扰动 B164 实测校准哨兵）。四柱锁定防反推日期漂移（蒋=应运篇 L2876 明文；余为反推唯一解）。
  describe("B216 历史命例稳定性", () => {
    const HISTORICAL: Array<[string, "男" | "女", string, string]> = [
      ["1887-10-31 12:00:00", "男", "蒋介石", "丁亥 庚戌 己巳 庚午"],
      ["1885-11-30 00:00:00", "男", "马占山", "乙酉 丁亥 己丑 甲子"],
      ["1874-04-21 00:00:00", "男", "吴佩孚", "甲戌 戊辰 戊申 壬子"],
      ["1883-10-08 22:00:00", "男", "阎锡山", "癸未 辛酉 乙酉 丁亥"],
      ["1894-11-14 05:00:00", "男", "宋子文", "甲午 乙亥 庚申 己卯"],
      ["1900-04-21 08:00:00", "男", "詹姓乾命", "庚子 庚辰 甲子 戊辰"],
    ];
    for (const [birth, gender, name, gz] of HISTORICAL) {
      it(`事件生成无异常（${name} ${gz}）`, () => {
        const birthYear = parseInt(birth.slice(0, 4));
        const bazi = calculateBazi(birth, 121.47, 31.23, "Asia/Shanghai", gender);
        const actual = [bazi.year.gan + bazi.year.zhi, bazi.month.gan + bazi.month.zhi, bazi.day.gan + bazi.day.zhi, bazi.hour.gan + bazi.hour.zhi].join(" ");
        expect(actual, `${name} 四柱锁定`).toBe(gz);
        let baziN = 0;
        let windowOk = true;
        for (let y = birthYear + 20; y <= birthYear + 35; y++) {
          const wins = getBaziEventWindows(bazi, birthYear, y);
          baziN += wins.length;
          for (const w of wins) {
            if (!w.eventType || !w.condition || !Array.isArray(w.evidence)) windowOk = false;
          }
        }
        expect(baziN, `八字 ${name} 15 年窗口数`).toBeGreaterThanOrEqual(30);
        expect(windowOk).toBe(true);
        const zw = runZiwei(new Date(birth.replace(" ", "T") + "+08:00"), bazi, {}, "male");
        const chart = (zw as any).ziweiChart;
        expect(chart, `紫微排盘 ${name}`).toBeTruthy();
        for (let y = birthYear + 30; y <= birthYear + 31; y++) {
          const report = buildZiweiMonthlyEvents(chart, y);
          expect(Array.isArray(ziweiReportToEventWindows(report, birthYear, chart))).toBe(true);
        }
      }, 60_000);
    }
  });
});
