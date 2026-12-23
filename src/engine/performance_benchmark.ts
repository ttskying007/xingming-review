/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 排盘性能基准测试脚本
 * 用法: npx tsx src/engine/performance_benchmark.ts
 *
 * 对所有命理引擎进行性能基准测试，识别瓶颈，对标毫秒级响应目标。
 */

// ── 引擎导入 ──────────────────────────────────────────────────
import { calculateZiweiChart } from "./ziwei/ziwei_engine.ts";
import type { ZiweiBirthData, ZiweiChart } from "./ziwei/ziwei_engine.ts";
import { calculateBazi } from "./bazi/bazi_engine.ts";
import { generateAstroChart } from "./processor.ts";
import { calculateTieban } from "./tieban/index.ts";
import type { TiebanBirthData } from "./tieban/index.ts";
import { calculateShaozi } from "./shaozi/index.ts";
import type { ShaoziBirthData } from "./shaozi/index.ts";
import { calculateHuangji } from "./huangji/index.ts";
import { calcMultiLevelFlyingStar } from "./ziwei/ziwei_flying_star.ts";
import { calcTransit } from "./ziwei/ziwei_transit.ts";
import type { TransitParams } from "./ziwei/ziwei_transit.ts";
import { calculateLifecycle } from "./lifecycle_engine.ts";
import type { BirthData, SystemVersionConfig, FullXMSYReport } from "./types.ts";

// ── 接口定义 ──────────────────────────────────────────────────

interface BenchmarkResult {
  engine: string;
  iterations: number;
  totalTime: number;    // ms
  avgTime: number;      // ms
  minTime: number;      // ms
  maxTime: number;      // ms
  p50Time: number;      // ms (中位数)
  p95Time: number;      // ms
  p99Time: number;      // ms
  targetMet: boolean;   // 是否达到 <100ms 目标
}

// ── 基准测试框架 ──────────────────────────────────────────────

function benchmark(name: string, fn: () => void, iterations: number = 100): BenchmarkResult {
  // 预热 3 次（让 JIT 编译）
  for (let w = 0; w < 3; w++) fn();

  const times: number[] = [];
  for (let i = 0; i < iterations; i++) {
    const start = performance.now();
    fn();
    const end = performance.now();
    times.push(end - start);
  }

  times.sort((a, b) => a - b);
  const total = times.reduce((a, b) => a + b, 0);
  const avg = total / iterations;

  return {
    engine: name,
    iterations,
    totalTime: Math.round(total * 100) / 100,
    avgTime: Math.round(avg * 1000) / 1000,
    minTime: Math.round(times[0] * 1000) / 1000,
    maxTime: Math.round(times[iterations - 1] * 1000) / 1000,
    p50Time: Math.round(times[Math.floor(iterations * 0.5)] * 1000) / 1000,
    p95Time: Math.round(times[Math.floor(iterations * 0.95)] * 1000) / 1000,
    p99Time: Math.round(times[Math.floor(iterations * 0.99)] * 1000) / 1000,
    targetMet: avg < 100,
  };
}

// ── 测试数据准备 ──────────────────────────────────────────────

// 标准测试用例：1990年6月15日 午时(7点) 男性
const TEST_DATETIME = "1990-06-15 07:00:00";
const TEST_LONGITUDE = 116.4;   // 北京经度
const TEST_LATITUDE = 39.9;     // 北京纬度
const TEST_TIMEZONE = "Asia/Shanghai";
const TEST_GENDER = "男";

// 紫微斗数出生数据（农历：1990年五月廿三 午时）
const ziweiBirth: ZiweiBirthData = {
  lunarYear: 1990,
  lunarMonth: 5,
  lunarDay: 23,
  hour: 6,           // 午时 = 索引6 (子0,丑1,寅2,卯3,辰4,巳5,午6)
  yearGan: "庚",
  yearZhi: "午",
  gender: "male",
};

// 八字出生数据（通过 calculateBazi 直接调用）
const baziDateTime = TEST_DATETIME;
const baziLongitude = TEST_LONGITUDE;
const baziLatitude = TEST_LATITUDE;
const baziTimezone = TEST_TIMEZONE;

// 铁版神数出生数据
const tiebanBirth: TiebanBirthData = {
  yearGan: "庚",
  yearZhi: "午",
  monthGan: "壬",
  monthZhi: "午",
  dayGan: "丙",
  dayZhi: "寅",
  hourGan: "甲",
  hourZhi: "午",
  gender: "male",
};

// 邵子神数出生数据
const shaoziBirth: ShaoziBirthData = {
  yearGan: "庚",
  yearZhi: "午",
  monthGan: "壬",
  monthZhi: "午",
  dayGan: "丙",
  dayZhi: "寅",
  hourGan: "甲",
  hourZhi: "午",
  birthHour: 7,
  birthMinute: 0,
  birthYear: 1990,
};

// 皇极经世出生数据
const huangjiBirth = {
  year: 1990,
  month: 6,
  day: 15,
  hour: 7,
};

// 流年/流运参数
const transitParams: TransitParams = {
  liunianGan: "甲",
  liunianZhi: "辰",
  lunarMonth: 6,
  lunarDay: 15,
  hour: 6,
};

// ── 主流程 ────────────────────────────────────────────────────

function runBenchmarks() {
  const ITERATIONS = 100;
  const results: BenchmarkResult[] = [];

  console.log("═".repeat(72));
  console.log("  星命易学平台 · 排盘性能基准测试");
  console.log(`  测试时间: ${new Date().toISOString()}`);
  console.log(`  迭代次数: ${ITERATIONS}`);
  console.log(`  目标: 单次排盘 < 100ms`);
  console.log("═".repeat(72));
  console.log();

  // 1. 紫微斗数排盘
  console.log("[1/9] 紫微斗数排盘...");
  results.push(benchmark("紫微斗数排盘", () => {
    calculateZiweiChart(ziweiBirth);
  }, ITERATIONS));

  // 2. 八字排盘
  console.log("[2/9] 八字排盘...");
  results.push(benchmark("八字排盘", () => {
    calculateBazi(baziDateTime, baziLongitude, baziLatitude, baziTimezone, TEST_GENDER);
  }, ITERATIONS));

  // 3. 七政四余排盘 (generateAstroChart)
  console.log("[3/9] 七政四余排盘...");
  results.push(benchmark("七政四余排盘", () => {
    generateAstroChart(
      TEST_DATETIME,
      TEST_LONGITUDE,
      TEST_LATITUDE,
      { sourceEdition: "XMSY_V1_GUJI" as const, siyuAlgorithm: "GEOCENTRIC_CORRECTED" as const, mansionSystem: "CLASSICAL_LIMIT" as const, dayNightPrecision: true },
      TEST_TIMEZONE,
      TEST_GENDER,
    );
  }, ITERATIONS));

  // 4. 铁版神数
  console.log("[4/9] 铁版神数...");
  results.push(benchmark("铁版神数", () => {
    calculateTieban(tiebanBirth);
  }, ITERATIONS));

  // 5. 邵子神数
  console.log("[5/9] 邵子神数...");
  results.push(benchmark("邵子神数", () => {
    calculateShaozi(shaoziBirth);
  }, ITERATIONS));

  // 6. 皇极经世
  console.log("[6/9] 皇极经世...");
  results.push(benchmark("皇极经世", () => {
    calculateHuangji(huangjiBirth, 2024, 20);
  }, ITERATIONS));

  // 7. 百年生命周期 (需要先算出命盘和报告)
  console.log("[7/9] 百年生命周期引擎...");
  // 准备前置数据：先计算紫微命盘
  const ziweiChart = calculateZiweiChart(ziweiBirth);
  // 先计算七政四余完整图表（包含八字等）
  const astroChart = generateAstroChart(
    TEST_DATETIME,
    TEST_LONGITUDE,
    TEST_LATITUDE,
    { sourceEdition: "XMSY_V1_GUJI" as const, siyuAlgorithm: "GEOCENTRIC_CORRECTED" as const, mansionSystem: "CLASSICAL_LIMIT" as const, dayNightPrecision: true },
    TEST_TIMEZONE,
    TEST_GENDER,
  );
  const huangjiResult = calculateHuangji(huangjiBirth, 1990, 60);
  const tiebanResult = calculateTieban(tiebanBirth);
  const shaoziResult = calculateShaozi(shaoziBirth);

  // 构造最小化的 FullXMSYReport（只填 lifecycle 需要的字段）
  const mockReport: Partial<FullXMSYReport> = {
    astrometricData: { bazi: astroChart.bazi } as FullXMSYReport['astrometricData'],
    baziScoring: undefined,
    ziweiChart: ziweiChart,
    huangjiResult: huangjiResult,
    tiebanResult: tiebanResult,
    shaoziResult: shaoziResult,
  };

  const lifecycleBirth: BirthData = {
    year: 1990,
    month: 6,
    day: 15,
    hour: 7,
    gender: "male",
  };

  results.push(benchmark("百年生命周期引擎", () => {
    calculateLifecycle(lifecycleBirth, mockReport, 100);
  }, ITERATIONS));

  // 8. 飞星四化（6层）
  console.log("[8/9] 飞星四化（6层）...");
  results.push(benchmark("飞星四化（6层）", () => {
    calcMultiLevelFlyingStar(ziweiChart, 2, "甲", "丙", "戊", "庚");
  }, ITERATIONS));

  // 9. 流运推算（4层）
  console.log("[9/9] 流运推算（4层）...");
  results.push(benchmark("流运推算（4层）", () => {
    calcTransit(ziweiChart, transitParams, 35);
  }, ITERATIONS));

  // ── 结果报告 ────────────────────────────────────────────────
  printReport(results);
}

function printReport(results: BenchmarkResult[]) {
  console.log();
  console.log("═".repeat(72));
  console.log("  性能测试结果报告");
  console.log("═".repeat(72));
  console.log();

  // 表头
  const header = [
    "引擎名称".padEnd(20),
    "平均(ms)".padStart(10),
    "最小".padStart(10),
    "最大".padStart(10),
    "P50".padStart(10),
    "P95".padStart(10),
    "P99".padStart(10),
    "达标".padStart(6),
  ].join(" ");
  console.log(header);
  console.log("─".repeat(92));

  // 数据行
  for (const r of results) {
    const status = r.targetMet ? "✅" : "❌";
    const row = [
      r.engine.padEnd(18),
      r.avgTime.toFixed(3).padStart(10),
      r.minTime.toFixed(3).padStart(10),
      r.maxTime.toFixed(3).padStart(10),
      r.p50Time.toFixed(3).padStart(10),
      r.p95Time.toFixed(3).padStart(10),
      r.p99Time.toFixed(3).padStart(10),
      status.padStart(6),
    ].join(" ");
    console.log(row);
  }

  console.log("─".repeat(92));

  // 汇总
  const passed = results.filter(r => r.targetMet).length;
  const failed = results.filter(r => !r.targetMet).length;
  console.log();
  console.log(`  达标: ${passed}/${results.length}  |  未达标: ${failed}/${results.length}`);
  console.log();

  // 性能瓶颈分析
  const sorted = [...results].sort((a, b) => b.avgTime - a.avgTime);
  console.log("  🔍 性能瓶颈排名（按平均耗时降序）:");
  console.log();
  sorted.forEach((r, i) => {
    const bar = "█".repeat(Math.min(50, Math.ceil(r.avgTime / 2)));
    console.log(`  ${i + 1}. ${r.engine.padEnd(18)} ${r.avgTime.toFixed(3).padStart(10)}ms  ${bar}`);
  });
  console.log();

  // 优化建议
  console.log("═".repeat(72));
  console.log("  📋 优化建议");
  console.log("═".repeat(72));
  console.log();

  for (const r of sorted) {
    if (!r.targetMet) {
      console.log(`  ❌ ${r.engine} (${r.avgTime.toFixed(1)}ms) — 超出100ms目标:`);
      if (r.engine.includes("生命周期")) {
        console.log("     → 百年生命周期涉及100年逐年计算，建议:");
        console.log("       1. 使用 Web Worker 异步计算，避免阻塞主线程");
        console.log("       2. 分片计算：先算前10年，按需加载后续年份");
        console.log("       3. 缓存不变的子引擎结果（八字/紫微命盘只需算一次）");
        console.log("       4. 对重复调用的函数（如 calcBaziYearlyScore）做记忆化");
      } else if (r.engine.includes("七政")) {
        console.log("     → 七政四余涉及天文轨道计算，建议:");
        console.log("       1. 缓存高频使用的儒略日和轨道参数");
        console.log("       2. 预计算常用年份的星曜位置表");
      } else {
        console.log("     → 建议分析热点函数，考虑缓存和延迟计算策略");
      }
    }
  }

  // 通用建议
  console.log();
  console.log("  📌 通用优化策略:");
  console.log("     1. 记忆化缓存：对相同输入的排盘结果做 Map 缓存");
  console.log("     2. 懒计算：仅在用户展开某宫位时才计算详批内容");
  console.log("     3. Web Worker：将排盘计算移至 Worker 线程");
  console.log("     4. 增量计算：当只修改一个参数时复用上次结果");
  console.log("     5. 数据预计算：条文库索引、六甲空亡等静态表可预构建");
  console.log();

  console.log("═".repeat(72));
  console.log("  测试完成");
  console.log("═".repeat(72));
}

// ── 执行 ──────────────────────────────────────────────────────

runBenchmarks();
