/**
 * B4081 — 阳宅可选输入来源审计的**收口**（B4080 留的两处同族）
 *
 * B4080 修了 `bazhai`（命卦）与 `xuankong`（入住年）。剩下的同类：
 *  - `mingli_fengshui`：出生年→1990、出生月→1、楼层→5、性别→直接透传（可能 undefined）；
 *  - `xuankongdagua`：`moveInYear` 缺失时下游按**当前年**取元运。
 *
 * 两者默认都"让功能在缺数据时仍可用"，但用户必须能分辨"我填的"与"系统推的"。
 */
import { describe, it, expect } from 'vitest';
import { ALL_PLUGINS } from '../../src/engine/fengshui/yang/index';

const run = (school: string, input: any) => {
  const p = ALL_PLUGINS.find((x) => x.school === school)!;
  return p.analyze({ sitting: '子', facing: '午', ...input } as any) as any;
};

describe('B4081 阳宅可选输入 provenance', () => {
  it('锁1：mingli 四项全缺 → 各自 assumed/absent', () => {
    const r = run('mingli', {});
    expect(r.details.mingliProvenance).toEqual({
      birthYear: 'assumed-1990',
      birthMonth: 'assumed-1',
      floor: 'assumed-5',
      gender: 'absent',
    });
  });

  it('锁2：mingli 全给 → 全 input', () => {
    const r = run('mingli', { ownerBirthYear: 1985, ownerBirthMonth: 6, floor: 12, gender: 'female' });
    expect(r.details.mingliProvenance).toEqual({
      birthYear: 'input', birthMonth: 'input', floor: 'input', gender: 'input',
    });
  });

  it('锁3：mingli 部分给 → 精确到项', () => {
    const r = run('mingli', { ownerBirthYear: 1985 });
    expect(r.details.mingliProvenance).toMatchObject({
      birthYear: 'input', birthMonth: 'assumed-1', floor: 'assumed-5', gender: 'absent',
    });
  });

  it('锁4：xuankongdagua 缺入住年 → current-year；给了 → input', () => {
    expect(run('xuankongdagua', {}).details.moveInYearProvenance).toBe('current-year');
    expect(run('xuankongdagua', { moveInYear: 2015 }).details.moveInYearProvenance).toBe('input');
  });

  it('锁5（防误伤）：加了 provenance 后原有 details 字段仍在', () => {
    const r = run('mingli', {});
    expect(r.details).toBeTruthy();
    expect(Object.keys(r.details).length).toBeGreaterThan(1);
  });
});
