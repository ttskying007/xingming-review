/**
 * B1600 永久锁：盖头说区块渲染级验证（B1593/B1596 UI 消费链）
 *
 * 用 Testing Library 真实渲染 DayunSection，喂含 gaotouAnalysis 的
 * DayunDetail——断言「盖头说」amber 区块真实出现在 DOM（非源码 grep）。
 * 与 b1593 锁（源码 contains）互补：本锁验证渲染树输出。
 */
// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import DayunSection from '../../src/components/report/sections/DayunSection';
import type { DayunDetail } from '../../src/engine/bazi/bazi_dayun_detail';

const base = (over: Partial<DayunDetail>): DayunDetail => ({
  dayunGanZhi: '甲戌',
  startAge: 3,
  endAge: 12,
  changshengStage: '冠带',
  changshengReading: '冠带之运',
  dayunShishen: '比肩',
  dayunDizhiShishen: '偏财',
  shishenAnalysis: '比肩帮身',
  halves: [],
  dayunShensha: [],
  relations: { withYear: '', withMonth: '', withDay: '', withHour: '' },
  yongshenMatch: '忌',
  score: 42,
  summary: '测试大运',
  advice: [],
  yearlyOverview: [],
  nayinAnalysis: undefined,
  fanyinAnalysis: undefined,
  keyYears: [],
  hiddenRelations: [],
  ...over,
} as unknown as DayunDetail);

describe('B1600 盖头说区块渲染级验证', () => {
  /** DayunDetail 卡片默认折叠——先展开再断言 */
  const expandAll = (container: HTMLElement) => {
    fireEvent.click(container.querySelector('button')!);
  };

  it('锁1 gaotouAnalysis.verdict=凶 → 「盖头说（凶）」区块渲染', () => {
    const { container } = render(
      <DayunSection
        dayunDetails={[base({
          gaotouAnalysis: { verdict: '凶', reason: '运干庚金盖头，克伤原局药神甲木' },
        })]}
      />,
    );
    expandAll(container);
    expect(screen.getByText(/盖头说（凶）/)).toBeTruthy();
    expect(container.textContent).toContain('克伤原局药神甲木');
  });

  it('锁2 verdict=吉 → 盖头说（吉）区块渲染且含判据文', () => {
    const { container } = render(
      <DayunSection
        dayunDetails={[base({
          dayunGanZhi: '庚子',
          gaotouAnalysis: { verdict: '吉', reason: '运干与药神同行，支藏病神不能为害' },
        })]}
      />,
    );
    expandAll(container);
    expect(screen.getByText(/盖头说（吉）/)).toBeTruthy();
    expect(document.body.textContent).toContain('不能为害');
  });

  it('锁3 无 gaotouAnalysis → 不渲染盖头说区块（降级安全）', () => {
    render(<DayunSection dayunDetails={[base({})]} />);
    expect(screen.queryByText(/盖头说/)).toBeNull();
  });
});
