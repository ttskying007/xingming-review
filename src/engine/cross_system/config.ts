/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 跨系统交叉验证 - 系统权重与领域能力配置
 *
 * 定义五系统（七政四余×八字×紫微×铁板×邵子）的默认权重、
 * 领域权重调节器、系统能力矩阵及可用领域列表。
 */

// ============================================================
// 常量定义
// ============================================================

/** 默认系统权重（总和 = 1.0） */
export const SYSTEM_WEIGHTS: Record<string, number> = {
  qizheng: 0.20,   // 七政四余：高精度天文学数据，权重高
  bazi: 0.22,      // 八字五行：经典体系，权重最高
  ziwei: 0.18,     // 紫微斗数：星曜系统，权重中高
  tieban: 0.12,    // 铁板神数：条文精确，但依赖考刻
  shaozi: 0.12,    // 邵子神数：数理推演，但需三命准确
  huangji: 0.08,   // 皇极经世：元会运世历史周期
  fengshui: 0.05,  // 风水分析：独立运行体系
  qimen: 0.03,     // 奇门遁甲：独立运行体系
};

/** 领域特定权重调节器 */
export const DOMAIN_ADJUSTMENTS: Record<string, Partial<typeof SYSTEM_WEIGHTS>> = {
  "财运": { tieban: 1.1, shaozi: 1.0 },           // 铁板对财运条文更丰富
  "婚姻": { tieban: 1.2, shaozi: 1.1 },           // 铁板/邵子对婚姻有专门条文
  "事业": { tieban: 1.0, shaozi: 1.0 },           // 各领域均衡
  "健康": { qizheng: 1.2, bazi: 1.1 },            // 七政/八字对健康判定更直接
  "六亲": { tieban: 1.3, shaozi: 1.2 },           // 铁板/邵子六亲体系最完善
};

/** 系统能力矩阵：哪些系统适合验证哪些领域（0-1 评分） */
export const DOMAIN_SYSTEM_CAPABILITY: Record<string, Record<string, number>> = {
  "财运": { qizheng: 0.7, bazi: 0.9, ziwei: 0.8, tieban: 0.85, shaozi: 0.75 },
  "婚姻": { qizheng: 0.7, bazi: 0.8, ziwei: 0.9, tieban: 0.9, shaozi: 0.85 },
  "事业": { qizheng: 0.8, bazi: 0.85, ziwei: 0.9, tieban: 0.8, shaozi: 0.75 },
  "健康": { qizheng: 0.9, bazi: 0.95, ziwei: 0.7, tieban: 0.6, shaozi: 0.65 },
  "六亲": { qizheng: 0.6, bazi: 0.7, ziwei: 0.75, tieban: 0.95, shaozi: 0.9 },
};

/** 可用领域列表 */
export const AVAILABLE_DOMAINS = [
  "财运",
  "婚姻",
  "事业",
  "健康",
  "六亲",
];

/** 融合模型默认参数 */
export const DEFAULT_FUSION_CONFIG = {
  consistencyBonus: 0.1,        // 一致性加成系数
  conflictPenalty: 0.15,        // 冲突惩罚系数
  evidenceWeight: 0.05,         // 证据强度权重
  maxConsistencyBonus: 20,      // 最高一致性加成分数
  maxConflictPenalty: 25,       // 最高冲突惩罚扣分
  consistencyThresholdLow: 15,  // 低一致性阈值（极差 < 15 = 高度一致）
  consistencyThresholdHigh: 30, // 高一致性阈值（极差 < 30 = 较一致）
  conflictThresholdSevere: 50,  // 严重冲突阈值（极差 > 50）
  conflictThresholdModerate: 40,// 中等冲突阈值（低分系统 >= 2）
};

/** 插件最小权重阈值（低于此权重时可被忽略） */
export const PLUGIN_MIN_WEIGHT: Record<string, number> = {
  qizheng: 0.1,
  bazi: 0.1,
  ziwei: 0.1,
  tieban: 0.08,
  shaozi: 0.08,
  huangji: 0.05,
  fengshui: 0.03,
  qimen: 0.02,
};
