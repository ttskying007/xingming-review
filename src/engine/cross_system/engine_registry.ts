/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 统一引擎注册表（Engine Registry）
 * 所有命理引擎在此集中注册，提供统一查询、健康检查和清单生成能力。
 */

import { runBazi } from "../runners/bazi_runner.ts";
import { runZiwei } from "../runners/ziwei_runner.ts";
import { runTieban } from "../runners/tieban_runner.ts";
import { runShaozi } from "../runners/shaozi_runner.ts";
import { runHuangji } from "../runners/huangji_runner.ts";
import { runQizheng } from "../runners/qizheng_runner.ts";
import { runFengshui } from "../runners/fengshui_runner.ts";
import { runQimen } from "../runners/qimen_runner.ts";
import { runDading } from "../runners/dading_runner.ts";

/** 引擎注册条目 */
export interface EngineEntry {
  /** 引擎唯一标识名 */
  name: string;
  /** 引擎中文显示名 */
  displayName: string;
  /** 引擎版本号 */
  version: string;
  /** 引擎功能简介 */
  description: string;
  /** runner 主函数引用 */
  runner: (...args: any[]) => any;
}

/** 引擎健康状态 */
export interface EngineHealthStatus {
  name: string;
  status: "ok" | "error";
  runnerCallable: boolean;
  message: string;
}

/** 引擎清单报告 */
export interface EngineManifest {
  generatedAt: string;
  totalEngines: number;
  engines: Array<{
    name: string;
    displayName: string;
    version: string;
    description: string;
    healthy: boolean;
  }>;
}

/** 已注册引擎列表 */
const engines: EngineEntry[] = [
  {
    name: "bazi",
    displayName: "八字命理",
    version: "3.0",
    description: "子平八字五维评分与格局详批引擎",
    runner: runBazi,
  },
  {
    name: "ziwei",
    displayName: "紫微斗数",
    version: "3.0",
    description: "紫微斗数排盘与十二宫详批引擎",
    runner: runZiwei,
  },
  {
    name: "tieban",
    displayName: "铁板神数",
    version: "3.0",
    description: "铁板神数条文推演与六亲验证引擎",
    runner: runTieban,
  },
  {
    name: "shaozi",
    displayName: "邵子神数",
    version: "3.0",
    description: "邵子神数太玄数条文与卦象引擎",
    runner: runShaozi,
  },
  {
    name: "huangji",
    displayName: "皇极经世",
    version: "3.0",
    description: "皇极经世元会运世历史周期引擎",
    runner: runHuangji,
  },
  {
    name: "qizheng",
    displayName: "七政四余",
    version: "3.0",
    description: "七政四余天文星历精密推算引擎",
    runner: runQizheng,
  },
  {
    name: "fengshui",
    displayName: "风水分析",
    version: "3.0",
    description: "阳宅阴宅风水综合分析引擎",
    runner: runFengshui,
  },
  {
    name: "qimen",
    displayName: "奇门遁甲",
    version: "3.0",
    description: "奇门遁甲排盘与时空格局引擎",
    runner: runQimen,
  },
  {
    name: "dading",
    displayName: "大定神数",
    version: "3.0",
    description: "大定数四宫卦/元会运世/三盘运限推演引擎",
    runner: runDading,
  },
];

/**
 * 获取所有已注册引擎清单
 */
export function getAllEngines(): EngineEntry[] {
  return engines;
}

/**
 * 按名称获取指定引擎
 * @param name 引擎唯一标识名
 * @returns 引擎条目或 undefined
 */
export function getEngine(name: string): EngineEntry | undefined {
  return engines.find((e) => e.name === name);
}

/**
 * 对所有注册引擎进行健康检查
 * 检查 runner 函数是否存在且可调用
 */
export function healthCheckAll(): EngineHealthStatus[] {
  return engines.map((entry) => {
    const runnerCallable = typeof entry.runner === "function";
    return {
      name: entry.name,
      status: runnerCallable ? "ok" : "error",
      runnerCallable,
      message: runnerCallable
        ? `${entry.displayName} 引擎就绪`
        : `${entry.displayName} 引擎 runner 不可调用`,
    };
  });
}

/**
 * 生成引擎清单报告对象
 */
export function createEngineManifest(): EngineManifest {
  const healthResults = healthCheckAll();
  return {
    generatedAt: new Date().toISOString(),
    totalEngines: engines.length,
    engines: engines.map((entry, idx) => ({
      name: entry.name,
      displayName: entry.displayName,
      version: entry.version,
      description: entry.description,
      healthy: healthResults[idx].status === "ok",
    })),
  };
}
