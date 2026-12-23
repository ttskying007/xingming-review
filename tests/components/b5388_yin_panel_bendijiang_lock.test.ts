/**
 * B5388 —— 阴宅面板仍把「数据不足未判」写成「三畏忌：均未犯」
 *
 * 现场：`YinResultsPanel` 只 `filter(c => c.violated)`，为空就写
 * 「三畏忌：均未犯（N 项检验）」，与 B5384/B5385/B5386 修过的导出/快速打印不一致。
 *
 * 修：面板也走 `summarizeBendijiang`，逐条显示已犯/未犯/未判定 + 进神/过峡产出状态。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const src = readFileSync(resolve(import.meta.dirname, '../../src/components/panels/yin/YinResultsPanel.tsx'), 'utf8');

describe('B5388 阴宅面板三畏忌同源', () => {
  it('① 面板使用共享 summarizeBendijiang，不再自己 filter violated', () => {
    expect(src).toContain('summarizeBendijiang(bendijiangData)');
    expect(src).not.toContain("bendijiangData.sanwei.checks.filter(c => c.violated)");
  });

  it('② 不再出现「三畏忌：均未犯」硬文案，逐条显示 stateLabel', () => {
    expect(src).not.toContain('三畏忌：均未犯');
    expect(src).toContain('r.stateLabel');
    expect(src).toContain('bd.summary');
    expect(src).toContain('bd.jinshen');
    expect(src).toContain('bd.predictions');
  });
});
