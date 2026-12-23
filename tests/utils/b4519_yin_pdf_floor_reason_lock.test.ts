/**
 * B4519 —— 阴宅导出（PDF/打印）也要写**降档原因**
 *
 * B4518 起 `scoreExplanation.floor` 带 `reason`（否决项 / selectBestXuePoints 降档），
 * 而导出此前只写 "底线抬至 40（57）" —— 读者仍不知道"为什么降"。
 * 判据：①源码读 `floor.reason` 并转义；②有 reason 时写"硬否决降档"字样；③反证：无 reason 时仍走旧文案。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/utils/fengshui_pdf_export.ts', 'utf8');

describe('B4519 阴宅导出降档原因', () => {
  it('① 读 floor.reason 并转义', () => {
    expect(SRC).toContain('floor?: { from: number; to: number; reason?: string }');
    expect(SRC).toMatch(/escapeHtml\(ex\.floor\.reason\)/);
  });

  it('② 有 reason ⇒ 写「硬否决降档至」', () => {
    expect(SRC).toContain('硬否决降档至');
  });

  it('③ 反证：无 reason 时仍保留旧文案（不许把两种情况合并成一句）', () => {
    expect(SRC).toContain('底线抬至');
  });
});
