/**
 * B3880 — 「链角色未识别 ⇒ 相关性被抬到 90」：缺数据给**高分**
 *
 * `CHAIN_W` 的语义是"越靠穴越重要"：`taizu 90 → xue 100`。
 * 而原写法 `CHAIN_W[chainRole] ?? 90` 让**没认出来的角色**直接拿到 90（祖山级），
 * 与语义相反 —— 同 B3875 的"缺数据给吉"，只是这里是"缺数据给高分"。
 * 现改为：缺键按**最低档 60**，并记进 `chainRoleFallbacks`（自证）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');

describe('B3880 链角色兜底不再抬分', () => {
  it('锁1：`relevanceOf` 缺键按 60 且留痕', () => {
    expect(SRC).toContain('const w = CHAIN_W[chainRole];');
    expect(SRC).toContain('chainRoleFallbacks.push(chainRole);');
    expect(SRC).toContain('return 60;');
    expect(SRC).not.toContain('if (chainRole) return CHAIN_W[chainRole] ?? 90;');
  });

  it('锁2：两处裸取也不再用 90/95 兜底', () => {
    expect(SRC).toContain("relevanceScore: CHAIN_W['bohuan'] ?? 60");
    expect(SRC).toContain('relevanceScore: CHAIN_W[fc.key] ?? 60');
    expect(SRC).not.toContain("CHAIN_W['bohuan'] ?? 95");
  });

  it('锁3：正表未改动（语义仍是 90..100 递增）', () => {
    expect(SRC).toContain('taizu: 90, shaozu: 92, fumu: 94, bohuan: 95, guoxia: 96,');
    expect(SRC).toContain('kaizhang: 97, suqi: 98, rushou: 99, xue: 100,');
  });
});
