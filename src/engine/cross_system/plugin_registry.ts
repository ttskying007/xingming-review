/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 插件注册表：统一引擎管理框架
 *
 * 实现插件化架构，管理七政四余、八字、紫微、铁板、邵子等引擎的生命周期，
 * 提供统一注册、验证、优先级调度、权重配置等能力。
 */

import { SYSTEM_WEIGHTS, DOMAIN_ADJUSTMENTS, DOMAIN_SYSTEM_CAPABILITY, PLUGIN_MIN_WEIGHT } from "./config.ts";
import type { VerificationResult, VerificationInput } from "./adapters.ts";
import { adaptTiebanToVerification, adaptShaoziToVerification } from "./adapters.ts";

// ============================================================
// 类型声明
// ============================================================

/** 插件元数据 */
export interface PluginMetadata {
  id: string;                    // 引擎标识（qizheng/bazi/ziwei/tieban/shaozi）
  name: string;                  // 显示名称
  version: string;               // 版本号
  description: string;           // 功能描述
  dependencies?: string[];       // 依赖的其他插件 ID
  minWeight: number;             // 最小权重阈值（低于此值可忽略）
}

/** 插件配置 */
export interface PluginConfig {
  enabled: boolean;              // 是否启用
  weight: number;                // 权重（0-1）
  priority: number;              // 优先级（数值越小优先级越高）
  customWeights?: Partial<Record<string, number>>;  // 领域特定权重覆盖
  options?: Record<string, any>; // 引擎特定选项
}

/** 插件实例 */
export interface PluginInstance {
  metadata: PluginMetadata;
  config: PluginConfig;
  /** 验证指定领域 */
  verify: (domain: string, input: VerificationInput) => Promise<VerificationResult>;
  /** 健康检查 */
  healthCheck?: () => Promise<boolean>;
  /** 清理资源 */
  dispose?: () => Promise<void>;
}

/** 插件注册表 */
export type PluginRegistry = Map<string, PluginInstance>;

/** 调度策略 */
export type SchedulingStrategy = 
  | "all"                        // 所有启用插件
  | "topN"                       // 前 N 个高优先级插件
  | "weighted"                   // 按权重过滤（>= MIN_WEIGHT）
  | "domainOptimal";             // 领域最优插件集合

/** 调度选项 */
export interface ScheduleOptions {
  strategy: SchedulingStrategy;
  topN?: number;                 // topN 策略时取前 N 个
  domain?: string;               // domainOptimal 策略时指定领域
  minConfidence?: number;        // 最低置信度阈值
  timeout?: number;              // 单插件执行超时（ms）
}

// ============================================================
// 默认插件元数据
// ============================================================

const DEFAULT_METADATA: Record<string, PluginMetadata> = {
  qizheng: {
    id: "qizheng",
    name: "七政四余",
    version: "2.0.0",
    description: "基于高精度天文数据的星曜分析系统",
    minWeight: PLUGIN_MIN_WEIGHT.qizheng,
  },
  bazi: {
    id: "bazi",
    name: "八字五行",
    version: "2.0.0",
    description: "经典四柱八字五行推演系统",
    minWeight: PLUGIN_MIN_WEIGHT.bazi,
  },
  ziwei: {
    id: "ziwei",
    name: "紫微斗数",
    version: "2.0.0",
    description: "紫微星曜系统与十二宫分析",
    dependencies: ["bazi"],
    minWeight: PLUGIN_MIN_WEIGHT.ziwei,
  },
  tieban: {
    id: "tieban",
    name: "铁板神数",
    version: "2.0.0",
    description: "考刻定分与加则法条文匹配",
    dependencies: ["bazi"],
    minWeight: PLUGIN_MIN_WEIGHT.tieban,
  },
  shaozi: {
    id: "shaozi",
    name: "邵子神数",
    version: "2.0.0",
    description: "先天卦象与三命数理推演",
    dependencies: ["bazi"],
    minWeight: PLUGIN_MIN_WEIGHT.shaozi,
  },
  huangji: {
    id: "huangji",
    name: "皇极经世",
    version: "2.0.0",
    description: "元会运世历史周期推演引擎",
    dependencies: ["bazi"],
    minWeight: PLUGIN_MIN_WEIGHT.huangji,
  },
  fengshui: {
    id: "fengshui",
    name: "风水分析",
    version: "2.0.0",
    description: "阳宅阴宅风水综合分析引擎",
    minWeight: PLUGIN_MIN_WEIGHT.fengshui,
  },
  qimen: {
    id: "qimen",
    name: "奇门遁甲",
    version: "2.0.0",
    description: "奇门遁甲排盘与时空格局引擎",
    minWeight: PLUGIN_MIN_WEIGHT.qimen,
  },
};

// ============================================================
// 插件注册表工厂
// ============================================================

/**
 * 创建默认插件注册表（所有插件启用）
 */
export function createDefaultRegistry(): PluginRegistry {
  const registry: PluginRegistry = new Map();

  for (const [id, meta] of Object.entries(DEFAULT_METADATA)) {
    const defaultWeight = SYSTEM_WEIGHTS[id as keyof typeof SYSTEM_WEIGHTS] || 0.1;
    
    // 构建 healthCheck 方法（按引擎类型定制）
    const healthCheckFn = buildHealthCheck(id);

    registry.set(id, {
      metadata: meta,
      config: {
        enabled: true,
        weight: defaultWeight,
        priority: Object.keys(DEFAULT_METADATA).indexOf(id) + 1,
      },
      healthCheck: healthCheckFn,
      verify: async (domain: string, input: VerificationInput): Promise<VerificationResult> => {
        // 根据领域能力矩阵返回有意义的验证结果
        const capability = DOMAIN_SYSTEM_CAPABILITY[domain]?.[id] ?? 0.5;
        const baseScore = Math.round(capability * 100);
        const confidence = Math.min(1, capability * 0.8);
        const evidence = [];

        // 铁板/邵子：如果有baziChart数据，尝试调用适配器
        if (id === "tieban" && input.baziChart) {
          try {
            const { calculateTiebanWithKinship } = await import("../tieban/index.ts");
            const tiebanResult = calculateTiebanWithKinship(input.baziChart);
            const adapted = adaptTiebanToVerification(tiebanResult, domain, input);
            return { ...adapted, metadata: { ...adapted.metadata, viaPlugin: true } };
          } catch (e) {
            // 回退到能力矩阵评分
          }
        }
        if (id === "shaozi" && input.baziChart) {
          try {
            const { calculateShaozi } = await import("../shaozi/index.ts");
            const shaoziResult = calculateShaozi({
              yearGan: input.baziChart.year?.gan, yearZhi: input.baziChart.year?.zhi,
              monthGan: input.baziChart.month?.gan, monthZhi: input.baziChart.month?.zhi,
              dayGan: input.baziChart.day?.gan, dayZhi: input.baziChart.day?.zhi,
              hourGan: input.baziChart.hour?.gan, hourZhi: input.baziChart.hour?.zhi,
              birthHour: input.birthData.hour, birthMinute: 0, birthYear: input.birthData.year,
              age: Math.max(0, new Date().getFullYear() - input.birthData.year),
              lunarMonth: input.birthData.month, lunarDay: input.birthData.day,
            });
            const adapted = adaptShaoziToVerification(shaoziResult, domain, input);
            return { ...adapted, metadata: { ...adapted.metadata, viaPlugin: true } };
          } catch (e) {
            // 回退到能力矩阵评分
          }
        }

        // 七政/八字/紫微：基于领域能力矩阵返回结构化结果
        if (capability >= 0.8) {
          evidence.push({ type: "capability", description: `${meta.name}在${domain}领域能力评分${(capability * 100).toFixed(0)}%，属强势领域`, weight: capability });
        } else if (capability >= 0.6) {
          evidence.push({ type: "capability", description: `${meta.name}在${domain}领域能力评分${(capability * 100).toFixed(0)}%，属一般领域`, weight: capability });
        } else {
          evidence.push({ type: "capability", description: `${meta.name}在${domain}领域能力评分${(capability * 100).toFixed(0)}%，属弱势领域`, weight: capability });
        }

        return {
          engineId: id,
          engineVersion: meta.version,
          domain,
          score: baseScore,
          verdict: `${meta.name}对${domain}领域能力评级：${capability >= 0.8 ? "强" : capability >= 0.6 ? "中" : "弱"}（能力矩阵 ${(capability * 100).toFixed(0)}%）`,
          confidence,
          evidence,
          metadata: { capability, viaCapabilityMatrix: true },
        };
      },
    });
  }

  return registry;
}

/**
 * 创建自定义插件注册表（支持权重配置）。
 *
 * @unwired 已知未接线（B4830）：插件系统当前只用内置注册表（`joint_analysis` 只消费 `schedulePlugins`/`getDomainWeights`）；扩展 API 未接任何入口。
 */
export function createCustomRegistry(
  configs: Record<string, Partial<PluginConfig>>,
): PluginRegistry {
  const registry = createDefaultRegistry();

  for (const [id, config] of Object.entries(configs)) {
    const plugin = registry.get(id);
    if (plugin) {
      plugin.config = {
        ...plugin.config,
        ...config,
        weight: config.weight ?? plugin.config.weight,
      };
    }
  }

  return registry;
}

// ============================================================
// 插件调度
// ============================================================

/**
 * 按策略选择待执行插件
 */
export function schedulePlugins(
  registry: PluginRegistry,
  options: ScheduleOptions,
): PluginInstance[] {
  const { strategy, domain, minConfidence = 0.3, timeout = 5000 } = options;

  // 过滤已启用插件
  const enabledPlugins = Array.from(registry.values()).filter(p => p.config.enabled);

  let candidates: PluginInstance[];

  switch (strategy) {
    case "all":
      candidates = enabledPlugins;
      break;

    case "topN": {
      const n = options.topN ?? 3;
      const sorted = [...enabledPlugins].sort((a, b) => a.config.priority - b.config.priority);
      candidates = sorted.slice(0, n);
      break;
    }

    case "weighted":
      candidates = enabledPlugins.filter(p => p.config.weight >= PLUGIN_MIN_WEIGHT[p.metadata.id as keyof typeof PLUGIN_MIN_WEIGHT] || 0.08);
      break;

    case "domainOptimal": {
      if (!domain) {
        throw new Error("domainOptimal 策略必须指定 domain 参数");
      }
      const capability = DOMAIN_SYSTEM_CAPABILITY[domain] || {};
      candidates = enabledPlugins
        .filter(p => {
          const cap = capability[p.metadata.id] ?? 0;
          return cap >= 0.7;  // 领域能力 >= 0.7 才启用
        })
        .sort((a, b) => {
          const capA = capability[a.metadata.id] ?? 0;
          const capB = capability[b.metadata.id] ?? 0;
          return capB - capA;  // 按能力降序
        });
      break;
    }

    default:
      candidates = enabledPlugins;
  }

  // 附加执行选项（超时、置信度阈值等）
  return candidates.map(p => ({
    ...p,
    config: {
      ...p.config,
      options: {
        ...p.config.options,
        minConfidence,
        timeout,
      },
    },
  }));
}

// ============================================================
// 权重管理
// ============================================================

/**
 * 获取领域特定权重（考虑全局权重 + 领域调节器）
 */
export function getDomainWeights(
  registry: PluginRegistry,
  domain: string,
): Record<string, number> {
  const adjustments = DOMAIN_ADJUSTMENTS[domain] || {};
  const weights: Record<string, number> = {};

  for (const [id, plugin] of registry.entries()) {
    if (!plugin.config.enabled) continue;
    
    const baseWeight = plugin.config.weight;
    const adjustment = adjustments[id as keyof typeof adjustments] ?? 1.0;
    weights[id] = Math.round(baseWeight * adjustment * 1000) / 1000;
  }

  // 归一化（确保总和 = 1.0）
  const total = Object.values(weights).reduce((a, b) => a + b, 0);
  if (total > 0) {
    for (const id of Object.keys(weights)) {
      weights[id] = Math.round(weights[id] / total * 1000) / 1000;
    }
  }

  return weights;
}

/**
 * 更新插件权重。
 *
 * @unwired 已知未接线（B4830）：插件系统当前只用内置注册表（`joint_analysis` 只消费 `schedulePlugins`/`getDomainWeights`）；扩展 API 未接任何入口。
 */
export function updatePluginWeight(
  registry: PluginRegistry,
  pluginId: string,
  newWeight: number,
): boolean {
  const plugin = registry.get(pluginId);
  if (!plugin) return false;

  plugin.config.weight = Math.max(0, Math.min(1, newWeight));
  return true;
}

// ============================================================
// 健康检查
// ============================================================

/**
 * 批量健康检查
 */
export async function healthCheckAll(
  registry: PluginRegistry,
): Promise<Record<string, boolean>> {
  const results: Record<string, boolean> = {};

  for (const [id, plugin] of registry.entries()) {
    if (!plugin.config.enabled) {
      results[id] = false;
      continue;
    }

    if (plugin.healthCheck) {
      try {
        results[id] = await plugin.healthCheck();
      } catch {
        results[id] = false;
      }
    } else {
      // 无 healthCheck 方法视为健康
      results[id] = true;
    }
  }

  return results;
}

// ============================================================
// 插件生命周期
// ============================================================

/**
 * 注册新插件。
 *
 * @unwired 已知未接线（B4830）：插件系统当前只用内置注册表（`joint_analysis` 只消费 `schedulePlugins`/`getDomainWeights`）；扩展 API 未接任何入口。
 */
export function registerPlugin(
  registry: PluginRegistry,
  metadata: PluginMetadata,
  config: Partial<PluginConfig>,
  verifyFn: PluginInstance["verify"],
): void {
  if (registry.has(metadata.id)) {
    throw new Error(`插件 ${metadata.id} 已存在，请使用 updatePlugin 更新`);
  }

  registry.set(metadata.id, {
    metadata,
    config: {
      enabled: true,
      weight: SYSTEM_WEIGHTS[metadata.id as keyof typeof SYSTEM_WEIGHTS] || 0.1,
      priority: registry.size + 1,
      ...config,
    },
    verify: verifyFn,
  });
}

/**
 * 卸载插件。
 *
 * @unwired 已知未接线（B4830）：插件系统当前只用内置注册表（`joint_analysis` 只消费 `schedulePlugins`/`getDomainWeights`）；扩展 API 未接任何入口。
 */
export function unregisterPlugin(
  registry: PluginRegistry,
  pluginId: string,
): boolean {
  const plugin = registry.get(pluginId);
  if (!plugin) return false;

  // 执行 dispose 清理
  if (plugin.dispose) {
    plugin.dispose().catch(() => {});
  }

  return registry.delete(pluginId);
}

/**
 * 批量清理
 */
/**
 * 构建引擎健康检查函数
 * 根据引擎类型返回定制化的健康检查逻辑
 */
function buildHealthCheck(engineId: string): () => Promise<boolean> {
  return async (): Promise<boolean> => {
    try {
      switch (engineId) {
        case "bazi": {
          const mod = await import("../bazi/bazi_scoring.ts");
          return typeof mod.calculateBaziScoring === "function";
        }
        case "ziwei": {
          const mod = await import("../ziwei/index.ts");
          return typeof mod.calculateZiweiChart === "function";
        }
        case "tieban": {
          const mod = await import("../tieban/index.ts");
          return typeof mod.calculateTiebanWithKinship === "function";
        }
        case "shaozi": {
          const mod = await import("../shaozi/index.ts");
          return typeof mod.calculateShaozi === "function";
        }
        case "huangji": {
          const mod = await import("../huangji/index.ts");
          return typeof mod.calculateHuangji === "function";
        }
        case "qizheng": {
          const mod = await import("../processor_natal.ts");
          return typeof mod.generateAstroChart === "function";
        }
        case "fengshui": {
          const mod = await import("../fengshui/yang/index.ts");
          return typeof mod.analyzeYangHouse === "function";
        }
        case "qimen": {
          const mod = await import("../qimen/index.ts");
          return typeof mod.generateQimenChart === "function";
        }
        default:
          return true;
      }
    } catch {
      return false;
    }
  };
}

/**
 * 释放所有插件实例。
 *
 * @unwired 已知未接线（B4830）：插件系统当前只用内置注册表（`joint_analysis` 只消费 `schedulePlugins`/`getDomainWeights`）；扩展 API 未接任何入口。
 */
export async function disposeAll(registry: PluginRegistry): Promise<void> {
  const disposePromises: Promise<void>[] = [];

  for (const plugin of registry.values()) {
    if (plugin.dispose) {
      disposePromises.push(
        plugin.dispose().catch(err => console.warn(`插件 ${plugin.metadata.id} 清理失败:`, err))
      );
    }
  }

  await Promise.all(disposePromises);
  registry.clear();
}
