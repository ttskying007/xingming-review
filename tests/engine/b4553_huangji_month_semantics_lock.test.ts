/**
 * B4553 —— 皇极 `BirthData.month` 语义不统一（登记，不改分）
 *
 * runner 传**公历月**；但 `huangji_engine:530` 的月支 `(month+1)%12`、`huangji_engine:821` 的月干
 * `(yearGanIdx+month+1)%10`（五虎遁）、`huangji_utils:207` 本命卦上卦都把 month 当**正月=1**。
 *
 * 本锁只钉住"差异存在 + 注释在"，不判谁对（统一口径需裁定）。
 * 判据：①runner 传公历月；②三处公式仍在；③**数值反证**：公历 1 月按 (month+1)%12 得寅（正解应是丑）；
 * ④注释含 B4553 与"ⅰ月=1"的说明。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const RUNNER = fs.readFileSync('src/engine/runners/huangji_runner.ts', 'utf8');
const ENGINE = fs.readFileSync('src/engine/huangji/huangji_engine.ts', 'utf8');
const UTILS = fs.readFileSync('src/engine/huangji/huangji_utils.ts', 'utf8');
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

describe('B4553 皇极月语义口径', () => {
  it('① runner 传公历月', () => {
    expect(RUNNER).toContain('month: birthDate.getMonth() + 1');
  });

  it('② 三处按"正月=1"写的公式仍在（改动会破坏本登记）', () => {
    expect(ENGINE).toContain('((birth.month + 1) % 12');
    expect(ENGINE).toContain('birthData.month + 1) % 10');
    expect(UTILS).toContain('birth.month + birth.day');
  });

  it('③ 数值反证：公历 1 月按现式得寅，而 1 月应为丑（差一位真实存在）', () => {
    const asZiZheng = ZHI[(1 + 1) % 12];   // 现式把 1 当"正月"
    expect(asZiZheng).toBe('寅');
    expect(ZHI[1]).toBe('丑');             // 公历 1 月的正确近似月支（丑月）
    expect(asZiZheng).not.toBe(ZHI[1]);
  });

  it('④ 注释写明 B4553 与两种语义', () => {
    expect(UTILS).toContain('B4553');
    expect(UTILS).toContain('正月 = 1');
    expect(UTILS).toContain('公历月');
  });
});
