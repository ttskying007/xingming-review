import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { endpointToEngine } from '../../src/services/analysis_gateway.ts';

/**
 * B2766 — calc 遥测统一 schema 契约锁（台账六百二十八，日志驱动 B2760 候选闭环）
 * 背景：user_activity calc 事件双 schema 混叠——analysis_gateway.postJson 发
 *   {phase,endpoint,ms,status}（无 engine/ok），各面板发 {panel,engine,ok,ms}。
 *   10-10 实测 96 条 calc 中 59 条无 engine、95 条 ok=None，消费端无法统一过滤。
 * 修复：postJson 四处 calc 上报统一补 engine（endpointToEngine 映射）+ok 布尔；
 *   保留原字段（phase/endpoint/ms/status/kind）向后兼容。
 */

describe('B2766 calc 遥测统一 schema 契约', () => {
  it('锁1：endpointToEngine 映射全路径', () => {
    expect(endpointToEngine('/api/calculate')).toBe('xingpan');
    expect(endpointToEngine('/api/fengshui/yang')).toBe('fengshui-yang');
    expect(endpointToEngine('/api/fengshui/yin')).toBe('fengshui-yin');
    expect(endpointToEngine('/api/fengshui/yin/correct')).toBe('fengshui-yin-correct');
    expect(endpointToEngine('/api/other')).toBe('other'); // 去 /api/ 前缀兜底
  });

  it('锁2：源码锚——**所有** calc 上报均含 engine+ok（且都带 ms）', () => {
    /**
     * B4228b 迁移（**锁能力不锁字面量**）：错误路径补了 `ms`，原先逐条写死的整行字面量全部失效。
     * 判据改为**结构性**：把每条 `reportActivity('calc', { … })` 抽出来，逐条断言
     * ①都带 `engine` ②都带 `ok` ③都带 `ms`（"没测到"由调用方省略字段，但网关这里 `startedAt` 一定在）。
     * 这样以后再加错误分支（如 413/超时）也自动被覆盖，不会"新增一条没人锁"。
     */
    const src = readFileSync(join(__dirname, '../../src/services/analysis_gateway.ts'), 'utf-8');
    const calls = src.split(String.fromCharCode(10)).filter((l) => l.includes("reportActivity('calc'"));
    expect(calls.length).toBeGreaterThanOrEqual(5);
    for (const line of calls) {
      expect(line, line.trim().slice(0, 60)).toContain('engine:');
      expect(line, line.trim().slice(0, 60)).toContain('ok:');
      expect(line, line.trim().slice(0, 60)).toContain('ms:');
    }
    // 成功路径仍必须带 status（契约字段）
    expect(src).toContain("phase: 'done'");
    expect(src).toContain('status: res.status');
  });

  it('锁3：向后兼容——原 phase/endpoint/ms/status/kind 字段保留', () => {
    const src = readFileSync(join(__dirname, '../../src/services/analysis_gateway.ts'), 'utf-8');
    expect(src).toContain("phase: 'done'");
    expect(src).toContain("phase: 'error'");
    expect(src).toContain('endpoint: url');
    expect(src).toContain('kind: \'network\'');
  });
});
