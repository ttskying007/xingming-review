/**
 * B5100 —— 奇门面板两处**时间取值**错误
 *
 * ## ① `toISOString()` 是 UTC
 * ```ts
 * useState(() => new Date().toISOString().slice(0, 16));     // 2026-11-26T06:05（UTC）
 * ```
 * 而 `<input type="datetime-local">` 与 `new Date('2026-11-26T06:05')`（无时区后缀）都按**本地**解释
 * ⇒ 东八区会比真实时刻**早 8 小时**。时家奇门对时辰敏感：早 8 小时 ⇒ 时柱可能差 4 位 ⇒ **整张盘都不同**，
 * 而界面看起来完全正常（本轮实测：本地 14:05 被写成 06:05）。
 *
 * ## ② `birthDate` / `birthTime` 是死 prop
 * `App.tsx` 把用户出生时刻传进 `QimenPanel`，组件却**一次也没读过** ⇒
 * "先点奇门、后点排盘"时看到的是**当前时刻**的盘，而不是命主的本命时盘（B5099 死 prop 族）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { initialQimenDateTime, localDateTimeValue } from '../../src/components/panels/qimen_initial_datetime.ts';
import { stripComments } from '../../scripts/lib/comment_strip.mjs';

const NOW = new Date(2026, 10, 26, 14, 5, 0); // 本地 2026-11-26 14:05

describe('B5100 奇门起局时刻：本地时间 + 出生时刻优先', () => {
  it('锁1：出生日期/时间优先，且补零到 `datetime-local` 形态', () => {
    expect(initialQimenDateTime('1990-05-12', '10:30', NOW)).toBe('1990-05-12T10:30');
    // 允许不补零的日期与带秒的时间（接口/输入框两种形态）
    expect(initialQimenDateTime('1990-5-2', '9:05:00', NOW)).toBe('1990-05-02T09:05');
  });

  it('锁2（本批核心·反证 UTC）：`localDateTimeValue` 必须给**本地墙钟**', () => {
    const s = localDateTimeValue(NOW);
    expect(s).toBe('2026-11-26T14:05');
    // 回环：`new Date(s)` 必须回到同一本地时刻（这是 `<input datetime-local>` 的真实语义）
    const back = new Date(s);
    expect([back.getFullYear(), back.getMonth() + 1, back.getDate(), back.getHours(), back.getMinutes()])
      .toEqual([2026, 11, 26, 14, 5]);
    // 若本机不在 UTC，`toISOString()` 的写法必然不同 —— 那正是旧 bug（同一断言在 UTC 机器上自动跳过）
    if (NOW.getTimezoneOffset() !== 0) {
      expect(s).not.toBe(NOW.toISOString().slice(0, 16));
    }
  });

  it('锁3：缺失 / 非法 ⇒ 退回 now（本地），且永不产生 NaN/空串', () => {
    for (const [d, t] of [
      [undefined, undefined], ['', ''], ['1990-13-01', '10:30'], ['1990-05-12', '25:00'],
      ['1990-05-12', '10:70'], ['1856-01-01', '10:30'], ['abc', '10:30'],
    ] as [string | undefined, string | undefined][]) {
      expect(initialQimenDateTime(d, t, NOW), `${d} ${t}`).toBe('2026-11-26T14:05');
    }
  });

  it('锁5：全仓「本地语义」处不再用 `toISOString()`（单一真源 utils/local_time）', () => {
    const files = [
      'src/components/panels/QimenPanel.tsx',
      'src/engine/fengshui/yang/qimen_fengshui.ts',
      'src/components/panels/CaseLibraryPanel.tsx',
      'src/components/panels/yin/ManualEditControls.tsx',
      'src/components/panels/yin/YinResultsPanel.tsx',
      'src/components/tools/LogViewer.tsx',
      'src/utils/map_png_export.ts',
    ];
    for (const f of files) {
      const src = stripComments(fs.readFileSync(f, 'utf8'));
      expect(src, `${f} 仍在用 toISOString 造本地时间`).not.toMatch(/toISOString\(\)\.slice\(0, 1[06]\)/);
    }
    // 单一真源存在且导出三个格式
    const util = fs.readFileSync('src/utils/local_time.ts', 'utf8');
    for (const fn of ['localDateOnly', 'localDateTimeValue', 'localFileStamp']) {
      expect(util).toContain(`export function ${fn}`);
    }
  });

  it('锁4（接线）：面板不再用 `toISOString()` 造时间，且初值/刷新各有正确来源', () => {
    const src = stripComments(fs.readFileSync('src/components/panels/QimenPanel.tsx', 'utf8'));
    // 旧的 UTC 写法必须消失
    expect(src).not.toContain('toISOString().slice(0, 16)');
    // 初值：出生时刻优先
    expect(src).toContain('useState(() => initialQimenDateTime(birthDate, birthTime))');
    // 刷新：回到**当前本地**时刻
    expect(src).toContain('setCustomDate(localDateTimeValue(new Date()))');
    // birthDate/birthTime 不再是死 prop（至少被读一次）
    expect(src).toContain('initialQimenDateTime(birthDate, birthTime)');
  });
});
