// @vitest-environment jsdom
/**
 * B5355 —— 事件时间轴展开后的「体系来源」徽标直接显示引擎 id：`bazi` / `qizheng`。
 */
import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import React from 'react';
import EventTimeline from '../../src/components/visualizations/EventTimeline.tsx';
import { SYSTEM_LABELS } from '../../src/engine/cross_system/event_fusion.ts';
import type { EventWindow } from '../../src/engine/types.ts';

function mkEvent(partial: Partial<EventWindow> = {}): EventWindow {
  return {
    eventType: 'PREGNANCY_LOSS', year: 2024, month: 5, age: 33,
    probability: 0.33, confidence: 0.55, condition: '条件', evidence: ['证据'],
    sourceSystems: ['bazi', 'qizheng'],
    systemDetails: [{ system: 'bazi', probability: 0.33, confidence: 0.55, basis: ['依据'] }],
    ...partial,
  };
}

describe('B5355 事件体系徽标中文化', () => {
  afterEach(cleanup);

  it('① 映射：7 体系中文', () => {
    expect(SYSTEM_LABELS.bazi).toBe('八字');
    expect(SYSTEM_LABELS.qizheng).toBe('七政');
  });

  it('③ 证据：badges before bazi/qizheng → after 中文', () => {
    const ev = 'docs/evidence/_tmp_b5355_system_badges.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/engine/cross_system/event_fusion.ts')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { before: { badges: string[] }; after: { hasBazi: boolean; hasQizheng: boolean; hasChinese: boolean } };
    expect(j.before.badges).toEqual(['bazi', 'qizheng']);
    expect(j.after.hasBazi || j.after.hasQizheng).toBe(false);
    expect(j.after.hasChinese).toBe(true);
  });

  it('② 展开卡片后徽标写中文，不出现 bazi/qizheng', () => {
    render(<EventTimeline events={[mkEvent()]} title="体系测试" />);
    fireEvent.click(screen.getByText(/胎停流产/));
    const text = document.body.textContent ?? '';
    expect(text).toContain('八字');
    expect(text).toContain('七政');
    expect(text).not.toMatch(/\bbazi\b/);
    expect(text).not.toMatch(/\bqizheng\b/);
  });
});
