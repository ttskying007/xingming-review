// @vitest-environment jsdom
/**
 * B1112 永久测试：长驻星标注前端显示接线（凡新增必显示）
 *
 * B1111 引擎侧 recurringStar 标注 → EventTimeline 徽标「长驻」渲染；
 * 非标注窗不显示徽标；证据链含 B1111 标注条目。
 */
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import React from 'react';
import EventTimeline from '../../src/components/visualizations/EventTimeline.tsx';
import type { EventWindow } from '../../src/engine/types.ts';

function mkEvent(partial: Partial<EventWindow>): EventWindow {
  return {
    eventType: 'PREGNANCY_LOSS',
    year: 2024,
    month: 5,
    age: 33,
    probability: 0.33,
    confidence: 0.55,
    condition: '土星 行至本命「男女」宫界内（凶照）',
    evidence: ['土星过男女（流月 2024-05-08 首触发）'],
    sourceSystems: ['qizheng'],
    systemDetails: [{ system: 'qizheng', probability: 0.33, confidence: 0.55, basis: ['依据'] }],
    ...partial,
  };
}

describe('B1112 长驻星徽标显示接线', () => {
  afterEach(cleanup);

  it('recurringStar 窗渲染「长驻」徽标', () => {
    render(<EventTimeline events={[mkEvent({ recurringStar: true })]} title="长驻测试" />);
    expect(screen.getByText('长驻')).toBeTruthy();
  });

  it('非标注窗不渲染徽标', () => {
    render(<EventTimeline events={[mkEvent({})]} title="非长驻测试" />);
    expect(screen.queryByText('长驻')).toBeNull();
  });

  it('证据链展开含 B1111 标注条目（引擎 evidence 透传）', () => {
    render(<EventTimeline
      events={[mkEvent({ recurringStar: true, evidence: ['土星过男女（流月首触发）', 'B1111 长驻星月层重复标注：主曜本年长驻同宫（流年级状态月度采样，果老「镇星二十八月一宫」），非月度独立引动'] })]}
      title="证据测试"
    />);
    fireEvent_click_expand();
    expect(screen.getByText(/B1111 长驻星月层重复标注/)).toBeTruthy();
  });

  function fireEvent_click_expand() {
    // 展开卡片 → 展开证据链（同 EventTimeline.test.tsx 既有路径）
    const { fireEvent } = require('@testing-library/react') as typeof import('@testing-library/react');
    fireEvent.click(screen.getByText(/胎停流产/));
    fireEvent.click(screen.getByText(/展开证据链/));
  }
});
