/**
 * B4094 — 穴情补全失败必须**可解释**（此前只打点，报告里表现为"契约无 xueQing 节"）
 *
 * `xueQing`（天心十道 / 分金 / 明堂聚气 / 斩春）在 try 里，失败时 catch 只
 * `console.warn` + `recordAndFlush` ⇒ 用户看不出"是没算，还是这块本来就没有"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');

describe('B4094 穴情降级原因', () => {
  it('锁1：失败时记录原因变量', () => {
    expect(SRC).toContain('let xueQingDegradedReason: string | undefined;');
    expect(SRC).toMatch(/xueQingDegradedReason = String\(\(err as Error\)\?\.message \?\? err\)\.slice\(0, 100\);/);
  });

  it('锁2：details 层透出（面板/导出可消费）', () => {
    expect(SRC).toContain('xueQingDegradedReason,');
    const detailsIdx = SRC.indexOf('const details: Record<string, unknown> = {');
    const fieldIdx = SRC.indexOf('xueQingDegradedReason,', detailsIdx);
    expect(fieldIdx).toBeGreaterThan(detailsIdx);
  });

  it('锁3（不误报）：成功路径为 undefined（不加噪）', () => {
    // 变量只在 catch 里赋值 ⇒ 成功时保持 undefined
    const catchIdx = SRC.indexOf("recordAndFlush('yin-xueqing'");
    expect(catchIdx).toBeGreaterThan(-1);
    expect(SRC.indexOf('xueQingDegradedReason =', catchIdx)).toBeGreaterThan(catchIdx);
  });

  it('锁4：原有的打点仍在（可统计不变）', () => {
    expect(SRC).toContain("recordAndFlush('yin-xueqing'");
  });
});
