/**
 * B4139 — `extendedDegradedSections` 的面板消费（B4091 只做了数据，一直没读者）
 *
 * 阴宅 `runYinExtendedAnalysis` 六个子分析各自 try/catch，失败时那块会消失；
 * `details.extendedDegradedSections = [{section, reason}]` 已透出，但面板从没读过 ⇒
 * 用户看不出"哪几块因异常跳过"（B4095 的审计也把这三个降级字段标成"对外契约字段"）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PANEL = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');

describe('B4139 扩展分析降级在面板可见', () => {
  it('锁1：面板读 extendedDegradedSections', () => {
    expect(PANEL).toContain('extendedDegradedSections');
  });

  it('锁2：只在非空时渲染（B4143 后由纯函数的返回值决定；逻辑细节见 b4142）', () => {
    // 逻辑已抽到 `extended_degraded_text.ts`（B4142）——这里只锁"条件来自该函数的返回值"
    expect(PANEL).toContain('const extendedDegradedNote = formatExtendedDegraded(');
    expect(PANEL).toContain('{extendedDegradedNote && (');
  });

  it('锁3：有 data-testid（可被探针定位）', () => {
    expect(PANEL).toContain('data-testid="extended-degraded-note"');
  });

  it('锁4：文案含"降级"与逐项 section/reason —— 具体格式在纯函数里（b4142 锁2/3 覆盖）', () => {
    const TXT = fs.readFileSync('src/components/panels/yin/extended_degraded_text.ts', 'utf8');
    expect(TXT).toContain('扩展分析降级');
    expect(TXT).toContain('section');
    expect(TXT).toContain('reason');
  });

  it('锁5：reason 截断（防长文案撑破布局）—— 在纯函数里（b4142 锁3 覆盖具体长度）', () => {
    const TXT = fs.readFileSync('src/components/panels/yin/extended_degraded_text.ts', 'utf8');
    expect(TXT).toContain('slice(0, EXTENDED_DEGRADED_REASON_MAX)');
  });
});
