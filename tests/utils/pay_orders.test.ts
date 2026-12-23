/**
 * P3 收款订单展示纯逻辑（ModuleGatePay 三段式依赖；vitest node 环境直测，
 * 组件本身不可测，沿用 tests/utils/license_dual_track.test.ts 模式）
 */
import { describe, it, expect } from 'vitest';
import { payStatusMeta, validatePaySubmit, sortPayOrdersDesc } from '../../src/utils/payOrders';

describe('payStatusMeta 状态徽标映射', () => {
  it('三态映射：待确认/已确认/已拒绝', () => {
    expect(payStatusMeta('pending')).toEqual({ label: '待确认', tone: 'amber' });
    expect(payStatusMeta('confirmed')).toEqual({ label: '已确认', tone: 'green' });
    expect(payStatusMeta('rejected')).toEqual({ label: '已拒绝', tone: 'red' });
  });
  it('未知状态兜底（label 原样返回，红色警示）', () => {
    expect(payStatusMeta('unknown')).toEqual({ label: 'unknown', tone: 'red' });
  });
});

describe('validatePaySubmit 提交预校验（与服务端 license.ts 校验对齐）', () => {
  it('交易单号必填且 ≤64', () => {
    expect(validatePaySubmit('  ', undefined)).toBe('请输入交易单号');
    expect(validatePaySubmit('x'.repeat(65), undefined)).toBe('交易单号过长（≤64 字符）');
    expect(validatePaySubmit('微信-20260810-001', undefined)).toBeNull();
  });
  it('金额可选：正数且 ≤100000，非法（负数/超限/NaN）报错', () => {
    expect(validatePaySubmit('x', -1)).toContain('金额');
    expect(validatePaySubmit('x', 100001)).toContain('金额');
    expect(validatePaySubmit('x', NaN)).toContain('金额');
    expect(validatePaySubmit('x', 9.9)).toBeNull();
    expect(validatePaySubmit('x', undefined)).toBeNull();
  });
});

describe('sortPayOrdersDesc 列表按提交时间倒序', () => {
  it('倒序排列且不改变原数组', () => {
    const input = [
      { id: 'a', submittedAt: 100 },
      { id: 'b', submittedAt: 300 },
      { id: 'c', submittedAt: 200 },
    ];
    expect(sortPayOrdersDesc(input).map(o => o.id)).toEqual(['b', 'c', 'a']);
    expect(input.map(o => o.id)).toEqual(['a', 'b', 'c']); // 原数组不变（浅拷贝）
  });
});
