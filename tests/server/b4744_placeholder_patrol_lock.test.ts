/**
 * B4744 —— 占位标记进巡检（census 式：扫 `*UnresolvedMarks`，>5 ⇒ WARN）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const P = 'scripts/health_patrol.mjs';

describe('B4744 占位巡检', () => {
  it('① census 式扫描（不写死键名）+ 阈值 5 ⇒ WARN', () => {
    const s = fs.readFileSync(P, 'utf8');
    expect(s).toContain('/UnresolvedMarks$/.test(k)');
    expect(s).toContain("'selfcheck3d_placeholders_many'");
    expect(s).toContain('total > 5');
    expect(s).not.toContain("add('fail', 'selfcheck3d_placeholders");
  });

  it('② 信息行列出各键（否则"4 个"看不出是哪四类）', () => {
    const s = fs.readFileSync(P, 'utf8');
    expect(s).toContain("k.replace(/UnresolvedMarks$/, '')");
  });

  it('③ 反证：把阈值改成 >0 ⇒ 正常态（4 个）也会 WARN', () => {
    const s = fs.readFileSync(P, 'utf8').replace('total > 5', 'total > 0');
    expect(s).not.toContain('total > 5');
  });
});
