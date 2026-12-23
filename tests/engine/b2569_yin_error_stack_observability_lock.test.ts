/**
 * B2569 锁：阴宅分析错误日志堆栈可见性（可观测性改进）
 *
 * 背景：client_errors-2026-09-29 ×23「分析失败: shouldUseRemoteAnalysis is not defined」
 * 无堆栈帧无法定位 chunk 来源（吞堆栈可观测性缺口）；0929 后零复发（SW 强刷自愈），
 * 但下次同类 ReferenceError 仍会失明——本锁保证错误日志附 [错误类名]+堆栈前 240 字符。
 *
 * 锁：①errMeta 拼接在位；②B2569 注释锚；③既有 setError 用户文案不回退。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const read = (p: string) => readFileSync(ROOT + p, 'utf-8');

describe('B2569 阴宅错误堆栈可观测性锁', () => {
  it('errMeta 拼接在位（name+stack≤240）', () => {
    const src = read('src/components/panels/yin/useYinAnalysis.ts');
    expect(src).toContain("String(err?.stack ?? '').slice(0, 240)");
    expect(src).toContain("errMeta ? ' :: ' + errMeta");
  });

  it('B2569 注释锚+吞堆栈根因登记', () => {
    const src = read('src/components/panels/yin/useYinAnalysis.ts');
    expect(src).toContain('B2569');
    expect(src).toContain('shouldUseRemoteAnalysis is not defined');
  });

  it('用户可见文案仍然可读（B3725 起走 softErrorMessage：中文引导原样、异常走指纹）', () => {
    // 原断言写死 `setError(err?.message || '阴宅分析出错')`——B3725 已按"谁写的"分流：
    // 我们自己抛的中文提示原样显示，库/引擎异常改为通用文案 + 错误码（原文仍进日志）。
    const src = read('src/components/panels/yin/useYinAnalysis.ts');
    expect(src).toContain("setError(softErrorMessage('阴宅分析'");
    // 站内不再有裸 err.message 上屏
    expect(src).not.toContain('setError(err?.message');
  });
});
