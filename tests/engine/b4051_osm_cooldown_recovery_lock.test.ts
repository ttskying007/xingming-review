/**
 * B4051 — **成功即解除通道冷却**（一次抖动不该封杀 2 分钟）
 *
 * 现场（2026-11-08，连续分析 4 个地块）：北京西站 9.7s 成功、北京 11.2s 成功，
 * 但随后广州站 1.2s、武夷山 1.0s **全部元素为 0** —— 因为北京那次查询**第一次镜像尝试失败**
 * 被判"通道级失败"、重试成功后冷却已置位 ⇒ 之后 120s 所有点直接跳过。
 *
 * 后果：一次瞬时抖动 = 接下来 2 分钟所有分析都没有水系/道路/铁路/桥
 * ⇒ 用户看到"这一片什么都没有"，而通道其实早已恢复。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/fengshui/dem_client.ts', 'utf8');

describe('B4051 通道冷却的解除', () => {
  it('锁1：2xx 分支调用 clearOsmChannelCooldown（且在全量 clear 语义下）', () => {
    expect(SRC).toContain('clearOsmChannelCooldown();');
    expect(SRC).toContain('function clearOsmChannelCooldown(prefix?: string): void {');
    // 成功路径在 json 解析之前就清（不等 body 解析完）
    const iClear = SRC.indexOf('clearOsmChannelCooldown();');
    const iJson = SRC.indexOf('return await resp.json();');
    expect(iClear).toBeGreaterThan(0);
    expect(iJson).toBeGreaterThan(iClear);
  });

  it('锁2：markOsmChannelDead 仍在（失败仍要冷却，不许一味放宽）', () => {
    expect(SRC).toContain('function markOsmChannelDead(reason: string): void {');
    expect(SRC).toContain("for (const prefix of ['water', 'road', 'bridgetower']) OSM_CHANNEL_FAILED_UNTIL.set(prefix, until);");
  });

  it('锁3：留痕（写明"一次抖动封杀 2 分钟"的现场）', () => {
    expect(SRC).toContain('B4051');
    expect(SRC).toContain('接下来 2 分钟所有分析都没有');
  });
});
