/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { createHash } from "crypto";
import type { SystemVersionConfig } from "../src/engine/types.ts";

/** 稳定 JSON 序列化（递归键排序）：同值不同键序 → 相同指纹；仅顶层 undefined → ""（与缺省不传一致）；嵌套 undefined 与 JSON.stringify 语义不同，调用方应保证无嵌套 undefined（HTTP JSON 路径天然满足） */
export function stableStringify(value: unknown): string {  if (value === undefined) return "";
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(stableStringify).join(",") + "]";
  const obj = value as Record<string, unknown>;
  return "{" + Object.keys(obj).sort().map((k) => JSON.stringify(k) + ":" + stableStringify(obj[k])).join(",") + "}";
}export interface CacheKeyParams {
  birthDateTime: string;
  gender: string;
  longitude: number;
  latitude: number;
  timeZone: string;
  maritalStatus: string;
  config: SystemVersionConfig;
  reality?: unknown;
  knownEvents?: unknown;
  extraBirthData?: unknown;
}/**
 * 引擎分析缓存 key：覆盖全部影响输出的入参（含经度/纬度/时区/配置/婚况/事件/六亲），
 * 不同参数必不命中；prefix 区分端点（full=完整报告 / bazi=八字分析等）。
 */
export function buildCacheKey(prefix: string, p: CacheKeyParams): string {
  const configHash = createHash("sha1").update(stableStringify(p.config)).digest("hex");
  const extrasHash = createHash("sha1")
    .update([stableStringify(p.reality), stableStringify(p.knownEvents), stableStringify(p.extraBirthData)].join("|"))
    .digest("hex");
  return `${prefix}_${p.birthDateTime}_${p.gender}_${p.longitude}_${p.latitude}_${p.timeZone}_${p.maritalStatus}_${configHash}_${extrasHash}`;
}