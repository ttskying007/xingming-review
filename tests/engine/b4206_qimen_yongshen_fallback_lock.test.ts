/**
 * B4206 — 奇门用神的**兜底必须留痕**（B4000 修对了处理，但没留下任何标记）
 *
 * 现场：`qimen_runner.ts` 固定传 `params.question ?? '综合'`，
 * 而 `QUESTION_DOOR_MAP` **没有 '综合'**（13 个键全是具体事项）⇒ 走 B4000 的"值使门"分支。
 * B4000 的处理是对的（退回**本局值使门**，不是默认取吉门"开门"），
 * 但**读者无法区分**"这是综合事项的用神"与"这是值使门兜底"。
 * 与"缺数据看起来像正常"的那一族（B3863/B3907）同类。
 */
import { describe, it, expect } from 'vitest';
import { analyzeYongshen, generateQimenChart } from '../../src/engine/qimen/qimen_engine';

const chart = generateQimenChart({
  year: 2026, month: 11, day: 10, hour: 10, minute: 0,
  solarTerm: '立冬', type: 'hour',
} as never);

describe('B4206 奇门用神兜底留痕', () => {
  it('锁1：已知事项 ⇒ `doorFallback === false`，且用神门就是该事项的门', () => {
    const r = analyzeYongshen(chart, '婚姻');
    expect(r.doorFallback).toBe(false);
    expect(r.questionType).toBe('婚姻');
    expect(r.yongshenDoor).toBe('休门');
    expect(r.analysis).not.toContain('未收录事项');
  });

  it('锁2（关键）：`综合` 未收录 ⇒ `doorFallback === true`，且文案明确说"按本局值使门取用神"', () => {
    const r = analyzeYongshen(chart, '综合');
    expect(r.doorFallback).toBe(true);
    expect(r.analysis).toContain('未收录事项「综合」');
    expect(r.analysis).toContain('值使门');
  });

  it('锁3：兜底用的是**值使门**（不是默认吉门"开门"）', () => {
    const r = analyzeYongshen(chart, '综合');
    expect(r.yongshenDoor).toBe(chart.zhiShi);
  });

  it('锁4：`questionType` 原样回传（便于报告/面板对账）', () => {
    for (const q of ['财运', '事业', '官司', '不存在的事']) {
      expect(analyzeYongshen(chart, q).questionType).toBe(q);
    }
  });
});
