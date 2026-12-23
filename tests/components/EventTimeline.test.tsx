// @vitest-environment jsdom
/**
 * EventTimeline / EventCrossValidationView 组件测试（P2：UI 组件补测）
 *
 * 覆盖：事件时间轴渲染/筛选/排序/证据链展开；多系同窗印证渲染与类型筛选。
 */
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import React from 'react';
import EventTimeline from '../../src/components/visualizations/EventTimeline.tsx';
import EventCrossValidationView from '../../src/components/visualizations/EventCrossValidationView.tsx';
import type { EventWindow } from '../../src/engine/types.ts';

function mkEvent(partial: Partial<EventWindow>): EventWindow {
  return {
    eventType: 'WEALTH_GAIN',
    year: 2026,
    month: 3,
    age: 40,
    probability: 0.6,
    confidence: 0.7,
    condition: '测试触发条件',
    evidence: ['证据链 1', '证据链 2'],
    sourceSystems: ['ziwei'],
    systemDetails: [{ system: 'ziwei', probability: 0.6, confidence: 0.7, basis: ['证据链 1'] }],
    ...partial,
  };
}

describe('EventTimeline 事件时间轴', () => {
  afterEach(cleanup);

  it('渲染标题、事件标签与概率百分比', () => {
    render(<EventTimeline events={[mkEvent({ eventType: 'WEALTH_GAIN' })]} title="测试时间轴" />);
    expect(screen.getByText(/测试时间轴/)).toBeTruthy();
    expect(screen.getByText('财源进益')).toBeTruthy(); // EVENT_TYPE_LABELS[WEALTH_GAIN]
    expect(screen.getByText('60%')).toBeTruthy();
  });

  it('点击展开证据链按钮后显示证据', () => {
    render(<EventTimeline events={[mkEvent({ eventType: 'WEALTH_GAIN' })]} />);
    // 先展开卡片（点击标题按钮），再展开证据链
    fireEvent.click(screen.getByText('财源进益'));
    fireEvent.click(screen.getByText(/展开证据链/));
    expect(screen.getByText('• 证据链 1')).toBeTruthy();
    expect(screen.getByText('• 证据链 2')).toBeTruthy();
  });

  it('筛选：切到「病」分类只显示健康事件（不再因标签子串不匹配而空）', () => {
    render(<EventTimeline
      events={[
        mkEvent({ eventType: 'WEALTH_GAIN' }),
        mkEvent({ eventType: 'HEALTH_EVENT', probability: 0.8 }),
      ]}
    />);
    const sel = screen.getByRole('combobox') as HTMLSelectElement;
    fireEvent.change(sel, { target: { value: '病' } });
    expect(screen.getByText('疾厄健康')).toBeTruthy();
    expect(screen.queryByText('财源进益')).toBeNull();
  });

  it('筛选：切回「全部事件」显示两类', () => {
    render(<EventTimeline
      events={[
        mkEvent({ eventType: 'WEALTH_GAIN' }),
        mkEvent({ eventType: 'HEALTH_EVENT', probability: 0.8 }),
      ]}
    />);
    const sel = screen.getByRole('combobox') as HTMLSelectElement;
    fireEvent.change(sel, { target: { value: '病' } });
    fireEvent.change(sel, { target: { value: 'all' } });
    expect(screen.getByText('财源进益')).toBeTruthy();
    expect(screen.getByText('疾厄健康')).toBeTruthy();
  });

  it('渐进加载：初始只显示 maxItems 条，点「显示更多」分批展开至全量', () => {
    // 7 条事件，maxItems=3：初始 3 条，每次 +3，两次点击后全量
    const events = Array.from({ length: 7 }, (_, i) =>
      mkEvent({ eventType: 'HEALTH_EVENT', year: 2020 + i, probability: 0.5 }));
    render(<EventTimeline events={events} maxItems={3} loadStep={3} />);
    expect(screen.getAllByText('疾厄健康').length).toBe(3);
    const moreBtn = screen.getByText(/显示更多/);
    expect(moreBtn.textContent).toContain('还有 4 条');
    fireEvent.click(moreBtn);
    expect(screen.getAllByText('疾厄健康').length).toBe(6);
    fireEvent.click(screen.getByText(/显示更多/));
    expect(screen.getAllByText('疾厄健康').length).toBe(7);
    // 全量后按钮消失
    expect(screen.queryByText(/显示更多/)).toBeNull();
  });

  it('按年份排序时分组渲染：组头显式标注年份与条数', () => {
    const events = [
      mkEvent({ eventType: 'WEALTH_GAIN', year: 2028, probability: 0.6 }),
      mkEvent({ eventType: 'HEALTH_EVENT', year: 2026, probability: 0.6 }),
      mkEvent({ eventType: 'MARRIAGE_FORMATION', year: 2028, probability: 0.5 }),
    ];
    render(<EventTimeline events={events} maxItems={10} />);
    // 切排序到「按年份」（初始标签「按概率」，点击后切换）
    const sortBtns = screen.getAllByRole('button');
    const yearBtn = sortBtns.find((b) => b.textContent?.includes('按概率'));
    expect(yearBtn).toBeTruthy();
    fireEvent.click(yearBtn!);
    // 2028 年组头：2 条；2026 年组头：1 条
    expect(screen.getByText('2028年')).toBeTruthy();
    expect(screen.getByText('2026年')).toBeTruthy();
    const g2028 = screen.getByText('2028年').parentElement!;
    expect(g2028.textContent).toContain('2 条');
  });

  it('渐进加载游标随 events 换盘重置', () => {
    const mk = (n: number) => Array.from({ length: n }, (_, i) =>
      mkEvent({ eventType: 'HEALTH_EVENT', year: 2020 + i, probability: 0.5 }));
    const { rerender } = render(<EventTimeline events={mk(6)} maxItems={3} loadStep={3} />);
    fireEvent.click(screen.getByText(/显示更多/));
    expect(screen.getAllByText('疾厄健康').length).toBe(6);
    // 换盘后重置回 maxItems
    rerender(<EventTimeline events={mk(4)} maxItems={3} loadStep={3} />);
    expect(screen.getAllByText('疾厄健康').length).toBe(3);
  });
});

  it('域多样性配额：单一优势域最多 3 席，其它域不被挤出（婚恋可见性回归哨兵）', () => {
    // 4 条高概率财源 + 2 条中概率婚恋，maxItems=5：
    // 无配额时展示 4 财源+1 婚恋（婚恋 .45 被挤）；配额后 3 财源+2 婚恋
    const events = [
      mkEvent({ eventType: 'WEALTH_GAIN', year: 2026, probability: 0.9 }),
      mkEvent({ eventType: 'WEALTH_GAIN', year: 2027, probability: 0.85 }),
      mkEvent({ eventType: 'WEALTH_GAIN', year: 2028, probability: 0.8 }),
      mkEvent({ eventType: 'WEALTH_GAIN', year: 2029, probability: 0.75 }),
      mkEvent({ eventType: 'MARRIAGE_FORMATION', year: 2030, probability: 0.5 }),
      mkEvent({ eventType: 'MARRIAGE_FORMATION', year: 2031, probability: 0.45 }),
    ];
    render(<EventTimeline events={events} title="配额测试" maxItems={5} />);
    // 财源只占 3 席（第 4 条 0.75 被配额挤掉）
    expect(screen.getAllByText('财源进益').length).toBe(3);
    // 婚恋两条全部可见（含概率最低的 .45，靠回填进入展示）
    expect(screen.getAllByText('婚恋缔结').length).toBe(2);
  });

describe('EventCrossValidationView 多系同窗印证', () => {
  afterEach(cleanup);

  it('多系同窗命中（≥2 体系同类型）进入印证列表', () => {
    const sysEvents = [
      { system: 'ziwei', events: [mkEvent({ eventType: 'WEALTH_GAIN', year: 2026, sourceSystems: ['ziwei'] })] },
      { system: 'tieban', events: [mkEvent({ eventType: 'WEALTH_GAIN', year: 2026, sourceSystems: ['tieban'] })] },
    ];
    render(<EventCrossValidationView sysEvents={sysEvents} />);
    expect(screen.getByText(/多系同窗印证/)).toBeTruthy();
    // 财源进益被聚为一簇多系命中（下拉 option + 聚类 span 均含该标签）
    expect(screen.getAllByText('财源进益').length).toBeGreaterThanOrEqual(1);
  });

  it('单系事件不进入印证列表（诚实化：不夸大多系证据）', () => {
    const sysEvents = [
      { system: 'ziwei', events: [mkEvent({ eventType: 'WEALTH_GAIN', sourceSystems: ['ziwei'] })] },
    ];
    render(<EventCrossValidationView sysEvents={sysEvents} />);
    // 多系命中为 0 → 显示「暂无比对数据」
    expect(screen.getByText(/暂无比对数据/)).toBeTruthy();
  });

  it('类型筛选下拉可用', () => {
    const sysEvents = [
      { system: 'ziwei', events: [mkEvent({ eventType: 'WEALTH_GAIN', sourceSystems: ['ziwei'] })] },
      { system: 'tieban', events: [mkEvent({ eventType: 'WEALTH_GAIN', sourceSystems: ['tieban'] })] },
    ];
    render(<EventCrossValidationView sysEvents={sysEvents} />);
    const sel = screen.getByRole('combobox') as HTMLSelectElement;
    expect(sel.value).toBe('all');
    // 下拉包含 WEALTH_GAIN 选项
    expect(screen.getByRole('option', { name: '财源进益' })).toBeTruthy();
  });

  it('B534 方向轴对称：凶向强信号窗不再被单侧引动线/印证线过滤', () => {
    // B533 后负向窗 p=0.31（强度 0.19）：旧口径 p<0.4 入场过滤 + p<0.45 印证线双重滤除（不可见）；
    // B534 对称口径下强度 ≥0.1 入场、≥0.05 入印证 → 多系破财簇应可见
    const sysEvents = [
      { system: 'ziwei', events: [mkEvent({ eventType: 'WEALTH_LOSS', year: 2027, probability: 0.31, sourceSystems: ['ziwei'] })] },
      { system: 'tieban', events: [mkEvent({ eventType: 'WEALTH_LOSS', year: 2027, probability: 0.31, sourceSystems: ['tieban'] })] },
    ];
    render(<EventCrossValidationView sysEvents={sysEvents} />);
    expect(screen.getAllByText('破财耗损').length).toBeGreaterThanOrEqual(1);
  });

});