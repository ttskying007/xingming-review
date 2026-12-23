/**
 * B4773 —— `calc_perf.jsonl` 的**行构造器**（纯函数）。
 *
 * 为什么单独抽出来：慢推算分支内联在 `server.ts` 的 `/api/calculate` 里，
 * 想验证"落盘带 machine"只能起一个真实例并制造 >阈值 的慢请求 —— 而慢请求本身就难复现
 * （B4130：重跑就绿）。把**行内容**抽成纯函数后，锁可以逐字段断言；
 * `server.ts` 只剩"什么时候写、写去哪"，接线由源码锁覆盖。
 */
import { buildMachineSnapshot, type MachineSnapshot } from './machine_snapshot.ts';

export interface CalcPerfRecordInput {
  compileMs: number;
  birth: string;
  lng: number;
  lat: number;
  segments: Record<string, number>;
  /** 事件循环快照（`eventLoopLagSnapshot()`） */
  lag?: { lagP95Ms?: number; lagMaxMs?: number } | null;
  /** `os.loadavg()`（Windows 恒 [0,0,0]） */
  loadavg?: readonly number[] | null;
  /** 便于测试注入；默认 Date.now() */
  now?: number;
}

/** 慢推算落盘阈值（毫秒）。默认 10s —— 与 `yin_perf` 的慢请求口径一致。 */
export const DEFAULT_CALC_PERF_SLOW_MS = 10_000;

/** 现读环境变量（B4174 口径：模块级常量会让"改 env 测不到"） */
export function calcPerfSlowMs(env: NodeJS.ProcessEnv = process.env): number {
  const v = Number(env.CALC_PERF_SLOW_MS);
  return Number.isFinite(v) && v >= 0 ? v : DEFAULT_CALC_PERF_SLOW_MS;
}

/** 落盘路径（`CALC_PERF_FILE` 可覆盖，便于隔离实例/测试） */
export function calcPerfFilePath(env: NodeJS.ProcessEnv = process.env, cwd: string = process.cwd()): string {
  const custom = env.CALC_PERF_FILE;
  if (custom && custom.trim()) return custom;
  return `${cwd.replace(/[\/]+$/, '')}/server/data/calc_perf.jsonl`;
}

export function buildCalcPerfRecord(input: CalcPerfRecordInput): string {
  const machine: MachineSnapshot = buildMachineSnapshot(input.lag ?? null, input.loadavg ?? null);
  return JSON.stringify({
    ts: input.now ?? Date.now(),
    compileMs: input.compileMs,
    birth: input.birth,
    lng: input.lng,
    lat: input.lat,
    segments: input.segments ?? {},
    machine,
  });
}
