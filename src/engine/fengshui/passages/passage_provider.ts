/**
 * 条文供给适配层（阶段2 W4 条文解耦 = W5 防破解上收同一接缝）
 *
 * 引擎侧（passage_rule_engine / yin 报告组装）一律经本层取条文，
 * 不再直接触碰 passages/index 聚合导出：
 *   - 默认：同步全量入口（静态 import 保持现状，Worker/主线程行为不变）；
 *   - 注入：运行时可替换条文源（W5 鉴权 API 下发分片 / 测试 mock / 分组懒加载灰度），
 *     注入后引擎立即消费注入源，无需重启分析管线。
 */

import type { FengshuiPassage } from './types';
import { allFengshuiPassages, fengshuiPassagesBySource } from './index';

let injectedAll: FengshuiPassage[] | null = null;
let injectedBySource: Record<string, FengshuiPassage[]> | null = null;

/**
 * 注入替换条文源（W5 鉴权下发 / 灰度分片入口）。
 * 未提供 bySource 时按 source 字段自动分组。
 */
export function injectPassages(
  all: FengshuiPassage[],
  bySource?: Record<string, FengshuiPassage[]>,
): void {
  injectedAll = all;
  if (bySource) {
    injectedBySource = bySource;
  } else {
    const grouped: Record<string, FengshuiPassage[]> = {};
    for (const p of all) {
      (grouped[p.source] ??= []).push(p);
    }
    injectedBySource = grouped;
  }
}

/** 清除注入，回退同步全量静态源 */
export function resetInjectedPassages(): void {
  injectedAll = null;
  injectedBySource = null;
}

/** 引擎消费入口：全量条文（注入优先，回退静态全量） */
export function getAllPassages(): FengshuiPassage[] {
  return injectedAll ?? allFengshuiPassages;
}

/** 引擎消费入口：按古籍名分组条文（注入优先，回退静态全量） */
export function getPassagesBySource(): Record<string, FengshuiPassage[]> {
  return injectedBySource ?? fengshuiPassagesBySource;
}
