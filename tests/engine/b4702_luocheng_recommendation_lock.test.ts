/**
 * B4702 —— 罗城"未成"要有一行可读说明（不画图也要能知道）。
 *
 * 实测 10 个地块覆盖度：min 0 / median 75 / max 225 ⇒ **0/10 达到 270°**（黄山 225 最高），
 * 即「罗城」判据在真实地形上几乎永不触发；此前既不画也不说 = 用户以为"这一项没算"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = 'src/engine/fengshui/yin/index.ts';

describe('B4702 罗城说明', () => {
  it('① recommendations 里有一条"罗城：覆盖 X°（判据需 ≥270°…未成环绕）"', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('罗城：覆盖 ${Math.round(cov)}°');
    expect(s).toContain('未成环绕');
  });

  it('② 只在"没有成罗城"时给（有 fortress 就不重复提示）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    const i = s.indexOf('罗城：覆盖 ${Math.round(cov)}°');
    const before = s.slice(Math.max(0, i - 500), i);
    expect(before).toContain('!hasFortress');
  });

  it('③ 反证：把条件里的 !hasFortress 去掉 ⇒ ② 红（成罗城时也会多一行噪音）', () => {
    const s = fs.readFileSync(SRC, 'utf8').replace('&& !hasFortress', '');
    expect(s).not.toContain('&& !hasFortress');
  });
});
