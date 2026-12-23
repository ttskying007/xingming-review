// @vitest-environment jsdom
/**
 * B3737 渲染锁：`degraded` 的圆桌结果必须**在 DOM 里真的出现徽标**（不只是源码里有这段 JSX）
 *
 * 背景：AI 面板在本部署被隐藏（`moduleFlags.aiChat`），实机点不到 → 用组件渲染验证，
 * 避免"锁只验证字符串存在"的假保障。
 */
import { describe, it, expect, afterEach } from 'vitest';
import React from 'react';
import { render, screen, cleanup } from '@testing-library/react';
import RoundtableView from '../../src/components/panels/RoundtableView.tsx';
import type { RoundtableResult } from '../../src/engine/roundtable/types';

afterEach(() => cleanup());

const baseResult = (over: Partial<RoundtableResult>): RoundtableResult => ({
  turns: [
    { speaker: 'host', title: '主持人开场', content: '开始', kind: 'opening' },
    { speaker: 'ziwei-sanhe', title: '紫微·三合', content: '分析内容', kind: 'analysis' },
  ],
  conclusions: [],
  mode: 'quick',
  expertsUsed: ['ziwei-sanhe'],
  absentExperts: [],
  durationMs: 1200,
  ...over,
});

const props = {
  loading: false, error: null, onStart: () => {}, mode: 'quick' as const,
  setMode: () => {}, topics: [], onToggleTopic: () => {}, canStart: true,
};

describe('B3737 圆桌降级徽标（渲染）', () => {
  it('锁1：degraded=true → 出现"未给出结论"提示与缺席专家名', () => {
    render(<RoundtableView {...props} result={baseResult({ degraded: true, absentExperts: ['bazi-ziping'] })} />);
    expect(screen.getByText(/未给出结论/)).toBeTruthy();
    // 缺席名单与发言者标签可能同名 → 用 getAllByText 断言"至少出现一次"
    expect(screen.getAllByText(/bazi-ziping/).length).toBeGreaterThan(0);
  });

  it('锁2：degraded 未设 → 不出现该提示（正常圆桌不该挂黄条）', () => {
    render(<RoundtableView {...props} result={baseResult({})} />);
    expect(screen.queryByText(/未给出结论/)).toBeNull();
  });
});
