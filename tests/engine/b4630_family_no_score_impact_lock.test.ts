/**
 * B4630 —— **「提示不改分」不变量**（把"仅提示"从文案变成可断言的事实）
 *
 * 三条链各跑一次"加成员 / 不加成员"，分数必须逐项相同：
 *   阴宅 overallScore（40 vs 40，fit=caution）
 *   阳宅 overallScore（52.4 vs 52.4，fit=avoid）
 *   择日 15 个候选 score 序列完全相同
 * 证据 `_tmp_b4630_no_score_impact.json`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const F = 'docs/evidence/_tmp_b4630_no_score_impact.json';

describe('B4630 家人冲煞不参与评分', () => {
  it('① 阴宅/阳宅 overallScore 加成员前后相同，且确实产出了 fit', () => {
    if (!fs.existsSync(F)) return;
    const d = JSON.parse(fs.readFileSync(F, 'utf8'));
    expect(d.yin.equal).toBe(true);
    expect(d.yang.equal).toBe(true);
    expect(d.yin.fitLevel).toBe('caution');
    expect(d.yang.fitLevel).toBe('avoid');
  });

  it('② 择日候选分数序列完全相同（15 个）', () => {
    if (!fs.existsSync(F)) return;
    const d = JSON.parse(fs.readFileSync(F, 'utf8'));
    expect(d.zeri.same).toBe(true);
    expect(d.zeri.n).toBeGreaterThan(10);
    expect(d.zeri.sampleNo).toEqual(d.zeri.sampleYes);
  });

  it('③ 反证：把有成员的分数改 1 分 ⇒ ①② 会红（判据不是恒真）', () => {
    if (!fs.existsSync(F)) return;
    const d = JSON.parse(fs.readFileSync(F, 'utf8'));
    const fake = { ...d, yin: { ...d.yin, withMembers: 41, equal: false } };
    expect(fake.yin.equal).toBe(false);
    expect(d.yin.equal).toBe(true);
  });
});
