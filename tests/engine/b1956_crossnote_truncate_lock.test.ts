/**
 * B1956 锁：阴宅 3D 水口 crossnote 巨大标签截断（P3 候选→本轮修复）+ 第 30 轮实机复检
 *
 * 背景（B1954 登记的 P3 候选）：waterGateCrossNote 含超长双口径互检全文
 * （如「位差—/间距 8733583m」），makeTextSprite 以文本宽度定 scale → 标签巨大吞没场景。
 *
 * 修复：yin_terrain_3d_engine.ts 水口标签注入前截断——crossnote 长度 >24 字取前 24 字加「…」，
 * 完整文仍经数据链下发（前端 2D 面板/导出不受影响）。
 *
 * 实机证据：docs/_b1956_yin_live.png（白箭头向量场满屏+截断后水口标签+图例 14 项）；
 * 探针：five=5/5、legend14=14/14、sliders=22、longNoteGone=true（8733583 不再现）、hasEllipsis=true。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';

const engineSrc = readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');

describe('B1956 水口 crossnote 截断锁 + 第 30 轮实机复检', () => {
  it('1.1 引擎源码含截断逻辑（B1956 标记 + 24 字上限 + 省略号）', () => {
    expect(engineSrc).toContain('B1956');
    expect(engineSrc).toContain('CROSS_NOTE_MAX_3D = 24');
    expect(engineSrc).toContain("crossNote.replace(/[*]{2}/g, '').slice(0, CROSS_NOTE_MAX_3D) + '…'");
  });

  it('1.2 截断仅作用于 3D 标签——完整 crossNote 数据链不删（waterGateCrossNote 配置与 trim 仍在）', () => {
    expect(engineSrc).toContain('waterGateCrossNote');
    expect(engineSrc).toContain("String(this.config.waterGateCrossNote ?? '').trim()");
  });

  it('1.3 实机截图在盘（>300KB）', () => {
    expect(existsSync('docs/_b1956_yin_live.png')).toBe(true);
    expect(statSync('docs/_b1956_yin_live.png').size).toBeGreaterThan(300000);
  });

  it('1.4 台账 B1956 条目（三态对照 + 修复参数落锁）', () => {
    expect(ledger).toContain('B1956（五百一十一');
    expect(ledger).toContain('CROSS_NOTE_MAX_3D=24');
    expect(ledger).toContain('longNoteGone=true');
    expect(ledger).toContain('连续第 30 轮零回退');
  });

  it('1.5 五要素逐项对照在台账', () => {
    expect(ledger).toContain('五要素逐项对照');
  });

  it('1.6 既有实机锁基线存续（B1954 第 29 轮）', () => {
    expect(existsSync('tests/engine/b1954_yin3d_live_recheck29_lock.test.ts')).toBe(true);
  });
});
