/**
 * B1791 战斗伏降刑冲破合格局篇段审计锁（A 方向，通会 L107800+）：
 * 本段为格局歌诀（战鬭/伏降/冲破/制刑/六合/生旺诸格）——判据主观
 * （力停/主宾/隔角库内无明文表）→ 候选池诚实登记不实装（B1779 惯例）。
 * 「争斗伏降」已在 miaoxuan_geju（B281）结构化实装=已覆盖。
 * 【B3028 改判】隔角煞已实装（x152）：神峰通考·卷五解曰四例+星平会海·卷五凶星篇
 * +通会 L693/L767 三源判据成式（四库日支→时支+2），原「库内无明文表」登记失效；
 * 本锁改断言隔角煞在库（防回退删除），其余格局语义项维持不实装。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

describe('B1791 格局篇段审计锁', () => {
  it('锁1 争斗伏降已在 miaoxuan_geju 实装（防止重复实装）', () => {
    const src = readFileSync('src/engine/bazi/bazi_miaoxuan_geju.ts', 'utf-8');
    expect(src).toContain("name: '争斗伏降'");
    expect(src).toContain('下四位克生年');
  });

  it('锁2 隔角煞已实装（B3028 三源判据成式改判，防回退删除）', () => {
    const lib = readFileSync('src/engine/bazi/shensha_lib.ts', 'utf-8');
    expect(lib).toContain("name: '隔角煞'");
  });
});
