/**
 * B4076 — 楼层分析：**缺输入不许按「1990·男」推算并出"不宜久居"**
 *
 * 原实现 `ownerBirthYear || 1990` / `gender || 'male'` / `floorCount || 1`：
 * 缺数据时照样算命卦，并对每层输出「层克命卦为凶，不宜久居」——
 * **可执行的生活决策**（换楼层/搬家）建立在编出来的命卦上。
 */
import { describe, it, expect } from 'vitest';
import { analyzeFloors } from '../../src/engine/fengshui/yang/broad_analysis';

const base = { sitting: '子', facing: '午' } as any;

describe('B4076 楼层分析缺输入', () => {
  it('锁1：全缺 → 空数组（不再默认 1 层 / 1990 / male）', () => {
    expect(analyzeFloors({ ...base })).toEqual([]);
  });

  it('锁2：缺性别 → 空（不再按男命算）', () => {
    expect(analyzeFloors({ ...base, floorCount: 6, ownerBirthYear: 1985 })).toEqual([]);
  });

  it('锁3：缺出生年 → 空', () => {
    expect(analyzeFloors({ ...base, floorCount: 6, gender: 'female' })).toEqual([]);
  });

  it('锁4：缺楼层数 → 空（不再凭"1 层"出断语）', () => {
    expect(analyzeFloors({ ...base, ownerBirthYear: 1985, gender: 'male' })).toEqual([]);
  });

  it('锁5（防误伤）：三项齐 → 正常产出，且层数正确', () => {
    const r = analyzeFloors({ ...base, floorCount: 6, ownerBirthYear: 1985, gender: 'female' });
    expect(r.length).toBe(6);
    expect(r[0].floor).toBe(1);
    expect(r.every((x) => typeof x.recommendation === 'string' && x.recommendation.length > 0)).toBe(true);
  });

  it('锁6：`floors` 别名仍可用（floorCount 缺时）', () => {
    const r = analyzeFloors({ ...base, floors: 3, ownerBirthYear: 1985, gender: 'male' });
    expect(r.length).toBe(3);
  });
});
