/**
 * B3737 锁：**部分降级要在界面上明说**
 *
 * B3736 让编排层输出 `degraded` / `absentExperts`，但界面从不显示 →
 * 用户读到的是一份"看着完整"的圆桌纪要，实际少了几位专家。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const VIEW = () => fs.readFileSync(path.join(process.cwd(), 'src', 'components', 'panels', 'RoundtableView.tsx'), 'utf8');

describe('B3737 圆桌降级徽标', () => {
  it('锁1：degraded 时显示缺席人数与名单', () => {
    const s = VIEW();
    expect(s).toContain('result?.degraded');
    expect(s).toContain('未给出结论');
    expect(s).toContain('absentExperts');
    expect(s).toContain('expertsUsed');
  });

  it('锁2：徽标是**琥珀色提示**而非错误红（部分成功不是失败）', () => {
    const s = VIEW();
    const block = s.slice(s.indexOf('result?.degraded'), s.indexOf('{result && ('));
    expect(block).toContain('amber');
    expect(block).not.toContain('red-');
  });

  it('锁3：不降级时不显示（避免每次圆桌都挂一条提示）', () => {
    expect(VIEW()).toContain('{result?.degraded && (');
  });
});
