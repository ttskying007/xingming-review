/**
 * B4177 — 事由必须能被翻译成传统术语（否则"宜忌"永远不命中）
 *
 * 实测缺陷：`JIAN_CHU_12` 的宜忌表用**传统术语**（开市 / 结亲 / 移徙），
 * UI 的 `EVENTS` 是**口语**（开业 / 嫁娶 / 搬迁）。
 * 原判据 `event.includes(f) || f.includes(event)` 对这两组词**恒 false** ⇒
 * 用户选「开业」时，**一条"宜/忌"都不会出现**（实测：开业 58.40 == 非法事由 58.40）。
 *
 * 修复后（2026-11-10 实测）：**开业有 8 天出现「此日宜开业」**（修复前 0）。
 * 只加词表映射，**分数与吉凶判据一个字没动**。
 */
import { describe, it, expect } from 'vitest';
import { EVENT_ALIASES } from '../../src/engine/date_selection/jianchu';
import { comprehensiveSelection } from '../../src/engine/date_selection/index';

const BAZI = {
  year: { stem: '甲', branch: '子' }, month: { stem: '丙', branch: '寅' },
  day: { stem: '戊', branch: '辰' }, hour: { stem: '庚', branch: '午' },
} as never;
const CTX = {
  ownerBazi: BAZI, sitting: '子', facing: '午',
  yearRange: [2026, 2026], monthRange: [11, 11], favorableElements: ['木', '火'],
} as never;

const countFactor = (ev: string, needle: string): number => {
  const r = comprehensiveSelection({ ...(CTX as any), eventType: ev }, ['jianchu'] as any) as any;
  const cands = r.methodResults?.[0]?.candidates ?? [];
  return cands.filter((c: any) =>
    [...(c.auspiciousFactors ?? []), ...(c.inauspiciousFactors ?? [])].some((x: string) => x === needle),
  ).length;
};

describe('B4177 择日事由别名', () => {
  it('锁1：UI 全部 7 个事由都**有别名**（没有别名 = 只会精确匹配）', () => {
    for (const ev of ['开业', '嫁娶', '安葬', '动土', '搬迁', '入宅', '出行']) {
      expect(EVENT_ALIASES[ev], `${ev} 缺别名`).toBeTruthy();
      expect(EVENT_ALIASES[ev].length).toBeGreaterThan(0);
    }
  });

  it('锁2（能力）：「开业」能命中传统术语「开市」⇒ 出现「此日宜开业」', () => {
    // 修复前恒 0（"开业".includes("开市") === false）
    expect(countFactor('开业', '此日宜开业')).toBeGreaterThan(0);
  });

  it('锁3：别名表只在**匹配**里用，不含任何分值（防止有人往里塞权重）', () => {
    for (const [, v] of Object.entries(EVENT_ALIASES)) {
      for (const s of v) expect(typeof s).toBe('string');
    }
    // 词表里出现数字 = 有人把权重写进了别名
    for (const [, v] of Object.entries(EVENT_ALIASES)) {
      for (const s of v) expect(/\d/.test(s)).toBe(false);
    }
  });

  it('锁4（边界）：非法事由**不会**凭空产生「此日宜X」', () => {
    expect(countFactor('不存在的事', '此日宜不存在的事')).toBe(0);
  });
});
