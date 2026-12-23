/**
 * B4077 — 命宅配合：**缺性别不许按男命推算**（B4076 的同族清扫）
 *
 * 原实现只守出生年（`if (!input.ownerBirthYear) return null`），性别仍 `|| 'male'` ⇒
 * 用户没填性别时按男命算命卦、东西四命、配合度% 与化解建议。
 * 同报告里"楼层分析"已因缺性别返回空（B4076），两处口径必须一致。
 */
import { describe, it, expect } from 'vitest';
import { analyzeResidentBazi } from '../../src/engine/fengshui/yang/broad_analysis';

const base = { sitting: '子', facing: '午' } as any;

describe('B4077 命宅配合缺性别', () => {
  it('锁1：缺性别 → null（不再默认男命）', () => {
    expect(analyzeResidentBazi({ ...base, ownerBirthYear: 1985 })).toBeNull();
  });

  it('锁2：缺出生年 → null（原有守卫仍在）', () => {
    expect(analyzeResidentBazi({ ...base, gender: 'female' })).toBeNull();
  });

  it('锁3（防误伤）：两项齐 → 正常产出，且性别真的用上', () => {
    const m = analyzeResidentBazi({ ...base, ownerBirthYear: 1985, gender: 'male' });
    const f = analyzeResidentBazi({ ...base, ownerBirthYear: 1985, gender: 'female' });
    expect(m).not.toBeNull();
    expect(f).not.toBeNull();
    expect(m!.analysis).toContain('男命');
    expect(f!.analysis).toContain('女命');
  });

  it('锁4：男女命卦不同（说明默认 male 真的会算错）', () => {
    const m = analyzeResidentBazi({ ...base, ownerBirthYear: 1985, gender: 'male' });
    const f = analyzeResidentBazi({ ...base, ownerBirthYear: 1985, gender: 'female' });
    expect(m!.mingGua === f!.mingGua && m!.mingNum === f!.mingNum).toBe(false);
  });
});
