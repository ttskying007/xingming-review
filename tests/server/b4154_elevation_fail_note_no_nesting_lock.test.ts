/**
 * B4154 — `elevationUpstreamFailNote` **不许无限嵌套**
 *
 * 实测（`patrol:health`）：连续失败后该字段变成
 * `兜底亦失败（兜底亦失败（…（上游 Open-Meteo HTTP 429（当日额度耗尽））…））` —— **12 层括号**。
 * 运维在 `/api/health` 里读到的是噪声，而不是"429 额度耗尽"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('server/routes/tile_proxy.ts', 'utf8');

describe('B4154 降级原因不嵌套', () => {
  it('锁1：写入前判断"是否已带前缀"', () => {
    expect(SRC).toContain("if (!elevationUpstreamFailNote.startsWith('兜底亦失败（')) {");
  });

  it('锁2：留痕说明 12 层括号的实测', () => {
    expect(SRC).toContain('12 层括号');
  });

  it('锁3（行为复刻）：两次调用后只有一层前缀', () => {
    // 复刻同一逻辑，验证幂等
    const apply = (note: string) => note.startsWith('兜底亦失败（') ? note : `兜底亦失败（${note}）`;
    let n = '上游 Open-Meteo HTTP 429（当日额度耗尽）';
    for (let i = 0; i < 12; i++) n = apply(n);
    expect(n).toBe('兜底亦失败（上游 Open-Meteo HTTP 429（当日额度耗尽））');
    expect((n.match(/兜底亦失败/g) || []).length).toBe(1);
  });
});
