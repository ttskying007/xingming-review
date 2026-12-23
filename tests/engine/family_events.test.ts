/**
 * W3 家庭成员命卦 + 动土装修事件推算 单测
 */

import { describe, it, expect } from 'vitest';
import {
  zodiacOfYear,
  analyzeFamilyMembersGua,
  assessConstructionEvent,
} from '../../src/engine/fengshui/yang/family_events';

describe('zodiacOfYear 属相推导', () => {
  it('1984 甲子鼠年 / 1990 马年 / 2024 龙年', () => {
    expect(zodiacOfYear(1984)).toBe('鼠');
    expect(zodiacOfYear(1990)).toBe('马');
    expect(zodiacOfYear(2024)).toBe('龙');
  });
});

describe('analyzeFamilyMembersGua 逐成员命卦', () => {
  it('坎宅（坐子）下逐成员输出命卦与适配建议', () => {
    const results = analyzeFamilyMembersGua('子', [
      { role: '户主', birthYear: 1985, gender: 'male' },
      { role: '配偶', birthYear: 1988, gender: 'female' },
      { role: '长子', birthYear: 2015, gender: 'male' },
    ]);
    expect(results).toHaveLength(3);
    for (const r of results) {
      expect(['东四命', '西四命']).toContain(r.personalType);
      expect(['坎', '离', '震', '巽', '乾', '坤', '艮', '兑']).toContain(r.personalGua);
      expect(r.auspiciousDirections.length).toBe(4); // 八宅恒四吉四凶
      expect(r.suggestion.length).toBeGreaterThan(10);
      expect(r.zodiac).toBe(zodiacOfYear(r.birthYear));
    }
    // 宅命相配判定与命卦组别一致
    const owner = results[0];
    expect(owner.isMatched).toBe(owner.personalType === '东四命'); // 坎宅=东四宅
  });

  /**
   * B4578 按能力迁移：非法出生年**不再被静默过滤**（原断言 `toHaveLength(0)`），
   * 而是保留在列表里并标记 `status:'undecided'` + 原因 —— 用户不会以为"系统漏了这个人"。
   */
  it('非法出生年 ⇒ 保留但标记未判定（不静默丢弃）', () => {
    const results = analyzeFamilyMembersGua('子', [
      { role: '异常', birthYear: 0, gender: 'male' },
    ]);
    expect(results).toHaveLength(1);
    expect(results[0].status).toBe('undecided');
    expect(results[0].reason).toContain('出生年');
    expect(results[0].personalGua).toBe('');
  });
});

describe('assessConstructionEvent 动土装修宜忌', () => {
  it('2024 龙年（申子辰局）三煞在南，南方动土判 danger', () => {
    const res = assessConstructionEvent({
      id: 'e1', type: '动土', startDate: '2024-06-01', direction: '南',
    });
    expect(res.severity).toBe('danger');
    expect(res.verdicts.some(v => v.includes('三煞'))).toBe(true);
  });

  it('2024 龙年太岁在东南，东南动土犯太岁', () => {
    const res = assessConstructionEvent({
      id: 'e2', type: '修造', startDate: '2024-03-01', direction: '东南',
    });
    expect(res.severity).toBe('danger');
    expect(res.verdicts.some(v => v.includes('太岁'))).toBe(true);
  });

  it('搬迁不做年方位煞判定，结论非 danger（除非开工日五黄同宫）', () => {
    const res = assessConstructionEvent({
      id: 'e3', type: '搬迁', startDate: '2024-06-01', direction: '南',
    });
    expect(res.verdicts.length).toBeGreaterThan(0);
    expect(res.severity === 'danger'
      ? res.verdicts.some(v => v.includes('日五黄'))
      : true).toBe(true);
  });

  it('普通方位事件返回可行结论且含逐条 verdicts', () => {
    // 2025 蛇年（巳酉丑局）三煞在东、太岁东南、岁破西北、五黄未知——取西南方装修
    const res = assessConstructionEvent({
      id: 'e4', type: '装修', startDate: '2025-04-10', endDate: '2025-07-20', direction: '西南',
    });
    expect(res.verdicts.length).toBeGreaterThan(0);
    expect(['safe', 'caution', 'danger']).toContain(res.severity);
    expect(res.summary).toContain('西南');
  });
});
