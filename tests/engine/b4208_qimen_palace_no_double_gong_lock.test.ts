/**
 * B4208 — 奇门文案里的「宫宫」重复（B4207 端到端时发现的既有瑕疵）
 *
 * `NINE_PALACES` 的值本身就是 **"坎一宫" / "离九宫"**（已含"宫"），
 * 而两处模板又追加了一个"宫" ⇒ 输出「用神景门落离九宫**宫**」。
 * 这类文案不影响算法，但**每一处用神分析**都会带上它。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeYongshen, generateQimenChart } from '../../src/engine/qimen/qimen_engine';

const chart = generateQimenChart({
  year: 2026, month: 11, day: 10, hour: 10, minute: 0, solarTerm: '立冬', type: 'hour',
} as never);

describe('B4208 奇门「宫」不重复', () => {
  it('锁1（行为）：用神分析里不出现「宫宫」', () => {
    for (const q of ['综合', '婚姻', '财运', '不存在']) {
      const r = analyzeYongshen(chart, q);
      expect(r.analysis, `${q} 出现「宫宫」`).not.toContain('宫宫');
    }
  });

  it('锁2：用神分析仍带宫位（不是把宫位整段删掉）', () => {
    const r = analyzeYongshen(chart, '婚姻');
    expect(r.analysis).toMatch(/落.*宫/);
  });

  it('锁3：源码里不再有 `${NINE_PALACES[...]}宫` / `${...palace...}宫` 的两处旧模板', () => {
    const s = fs.readFileSync('src/engine/qimen/qimen_engine.ts', 'utf8');
    expect(s).not.toMatch(/NINE_PALACES\[i\]\}宫/);
    expect(s).not.toMatch(/\.palace \?\? '未知'\}宫/);
  });

  it('锁4：`NINE_PALACES` 的值确实已含「宫」（这条锁保护上面两处的**前提**）', async () => {
    const { NINE_PALACES } = await import('../../src/engine/qimen/qimen_params');
    expect(NINE_PALACES.length).toBe(9);
    for (const p of NINE_PALACES) expect(p).toMatch(/宫$/);
  });
});
