/**
 * G7.2 明星命例验证工具
 *
 * 用途：对 server/data/case_library.json 中 star-XXX 名人命例（42 条）做全量校验：
 *       1) 结构合法性：id 唯一、出生年月日时/出生地/来源/备注齐全；
 *       2) starCode 与 generateStarCode（安星码）逐条一致；
 *       3) 三神数引擎出条验证：八字排盘 → 铁板/邵子/皇极 依次计算，断言条文/逐年分值非空。
 *
 * 用法（项目根目录）：npx tsx tools/verify_star_cases.ts
 * 退出码：0=全部通过；1=存在失败项
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";
import { calculateBazi } from "../src/engine/bazi/bazi_engine";
import { calculateTieban, type TiebanBirthData } from "../src/engine/tieban/tieban_engine";
import { calculateShaozi, type ShaoziBirthData } from "../src/engine/shaozi/shaozi_engine";
import { calculateHuangji } from "../src/engine/huangji/huangji_engine";
import type { BirthData as HuangjiBirthData } from "../src/engine/huangji/huangji_utils";
import { solarToLunar } from "../src/engine/date_selection_engine";
import { generateStarCode } from "../src/engine/case_library";

// 与 tests/engine/five_cases_e2e_verification.test.ts 同源常量（北京基准经/纬度）
const BEIJING_LNG = 116.4;
const BEIJING_LAT = 39.9;
const TZ = "Asia/Shanghai";

interface StarRow {
  id: string;
  name: string;
  gender: "male" | "female";
  birthYear: number;
  birthMonth: number;
  birthDay: number;
  birthHour: number;
  locationName?: string;
  notes?: string;
  tags?: string[];
  starCode?: string;
  provenance?: string;
  source?: string;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function main(): void {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const lib = JSON.parse(
    readFileSync(join(root, "server/data/case_library.json"), "utf8"),
  ) as { cases: StarRow[] };
  const stars = lib.cases.filter((c) => c.id.startsWith("star-"));
  const errors: string[] = [];
  const seen = new Set<string>();
  let engineOk = 0;

  if (stars.length < 30) {
    errors.push(`star 命例仅 ${stars.length} 条，未达 G7.2 要求的 30-50 条`);
  }

  for (const s of stars) {
    const tag = `${s.id} ${s.name}`;
    if (seen.has(s.id)) {
      errors.push(`${tag}：id 重复`);
      continue;
    }
    seen.add(s.id);

    // ── 结构校验 ──
    if (!s.birthYear || !s.birthMonth || !s.birthDay || s.birthHour == null) {
      errors.push(`${tag}：出生年月日时字段缺失`);
    }
    if (s.birthHour !== 0) {
      errors.push(`${tag}：时辰应为 0（子时占位，未见公开时辰）`);
    }
    if (!s.locationName) {
      errors.push(`${tag}：缺出生地 locationName`);
    }
    if (s.provenance !== "original") {
      errors.push(`${tag}：provenance 应为 original（公开可考出生数据）`);
    }
    if (!s.notes || !s.notes.includes("按子时占位")) {
      errors.push(`${tag}：notes 未注明「按子时占位」说明`);
    }
    if (!s.tags || !s.tags.includes("名人命例")) {
      errors.push(`${tag}：tags 缺「名人命例」`);
    }

    // ── starCode 一致性 ──
    const expected = generateStarCode({
      id: s.id,
      name: s.name,
      gender: s.gender,
      birthYear: s.birthYear,
      birthMonth: s.birthMonth,
      birthDay: s.birthDay,
      birthHour: s.birthHour,
      createdAt: 0,
      updatedAt: 0,
    });
    if (s.starCode !== expected) {
      errors.push(`${tag}：starCode ${s.starCode} 与安星码 ${expected} 不一致`);
    }

    // ── 三神数引擎出条验证 ──
    try {
      const solarDate = `${s.birthYear}-${pad(s.birthMonth)}-${pad(s.birthDay)} 00:00:00`;
      const baziGender = s.gender === "female" ? "女" : "男";
      const chart = calculateBazi(solarDate, BEIJING_LNG, BEIJING_LAT, TZ, baziGender, false);
      const d = new Date(solarDate.replace(" ", "T"));
      const lunar = solarToLunar(d);

      const tiebanInput: TiebanBirthData = {
        yearGan: chart.year.gan,
        yearZhi: chart.year.zhi,
        monthGan: chart.month.gan,
        monthZhi: chart.month.zhi,
        dayGan: chart.day.gan,
        dayZhi: chart.day.zhi,
        hourGan: chart.hour.gan,
        hourZhi: chart.hour.zhi,
        gender: s.gender,
        birthYear: d.getFullYear(),
        knownKinship: {},
      };
      const shaoziInput: ShaoziBirthData = {
        yearGan: chart.year.gan,
        yearZhi: chart.year.zhi,
        monthGan: chart.month.gan,
        monthZhi: chart.month.zhi,
        dayGan: chart.day.gan,
        dayZhi: chart.day.zhi,
        hourGan: chart.hour.gan,
        hourZhi: chart.hour.zhi,
        gender: s.gender,
        birthYear: d.getFullYear(),
        birthHour: d.getHours(),
        birthMinute: d.getMinutes(),
        lunarMonth: lunar.month,
        lunarDay: lunar.day,
        knownKinship: {},
      };
      const huangjiInput: HuangjiBirthData = {
        year: d.getFullYear(),
        month: d.getMonth() + 1,
        day: d.getDate(),
        hour: d.getHours(),
        minute: d.getMinutes(),
      };

      const tieban = calculateTieban(tiebanInput);
      const shaozi = calculateShaozi(shaoziInput);
      const huangji = calculateHuangji(huangjiInput, d.getFullYear());

      if (!tieban.clauses || tieban.clauses.length === 0) {
        errors.push(`${tag}：铁板神数出条为空`);
      }
      if (!shaozi.clauses || shaozi.clauses.length === 0) {
        errors.push(`${tag}：邵子神数出条为空`);
      }
      if (!huangji.yearlyScores || huangji.yearlyScores.length === 0) {
        errors.push(`${tag}：皇极经世逐年分值为空`);
      }
      engineOk++;
    } catch (e) {
      errors.push(`${tag}：排盘异常 ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // ── 汇总输出 ──
  console.log(`star 命例共 ${stars.length} 条，三神数引擎出条验证通过 ${engineOk} 条`);
  if (errors.length === 0) {
    console.log("✅ 全部校验通过（结构 / 安星码 / 铁板·邵子·皇极出条均非空）");
    process.exit(0);
  }
  console.log(`❌ 失败项 ${errors.length} 项：`);
  for (const e of errors) console.log(`  - ${e}`);
  process.exit(1);
}

main();
