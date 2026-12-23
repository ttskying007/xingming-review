/**
 * B2203 锁：juan8 余段特殊格查重审计（全部已实现，零新实装）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';

const has = (p: string, kw: string) => existsSync(p) && readFileSync(p, 'utf-8').includes(kw);

describe('B2203 juan8 余段主题设施存续', () => {
  it('1.1 建禄格', () => {
    expect(has('src/engine/bazi/bazi_anjin_sha.ts', '建禄') || has('src/engine/bazi/bazi_anjin_sha.ts', '建祿')).toBe(true);
  });
  it('1.2 飞天禄马', () => {
    expect(has('src/engine/bazi/bazi_mingtong_geju8.ts', '飞天') || has('src/engine/bazi/bazi_mingtong_geju8.ts', '飛天')).toBe(true);
  });
  it('1.3 得一分三', () => {
    expect(has('src/engine/bazi/bazi_shishang_gui.ts', '得一分三') || has('src/engine/bazi/bazi_wuyandu1.ts', '得一分三')).toBe(true);
  });
  it('1.4 拱禄', () => {
    expect(has('src/engine/bazi/bazi_guilu_ge.ts', '拱禄') || has('src/engine/bazi/bazi_guilu_ge.ts', '拱祿')).toBe(true);
  });
  it('1.5 夹丘', () => {
    expect(has('src/engine/bazi/bazi_wuxing_shidi.ts', '夹丘') || has('src/engine/bazi/bazi_wuxing_shidi.ts', '夾丘')).toBe(true);
  });
  it('1.6 时上食神/丑遥巳/六阴朝阳/福德', () => {
    expect(has('src/engine/bazi/bazi_liushi_rishiduan.ts', '时上食神') || has('src/engine/bazi/bazi_liushi_rishiduan.ts', '時上食神')).toBe(true);
    expect(has('src/engine/bazi/bazi_liushi_rishiduan.ts', '遥巳') || has('src/engine/bazi/bazi_liushi_rishiduan.ts', '遙巳')).toBe(true);
    expect(has('src/engine/bazi/bazi_shenfeng_ge1.ts', '福德')).toBe(true);
  });
  it('2.1 台账 B2203（七百五十八）落账+零新实装结论', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('B2203（七百五十八');
    expect(led).toContain('全部非真孤域，零新实装');
  });
  it('2.2 前批成果存续', () => {
    expect(readFileSync('tests/engine/b2202_yin3d_live_recheck153_lock.test.ts', 'utf-8')).toContain('B2202');
    expect(readFileSync('src/engine/bazi/bazi_minghai_juan7_shiduan.ts', 'utf-8')).toContain('assessYangrenShi');
  });
});
