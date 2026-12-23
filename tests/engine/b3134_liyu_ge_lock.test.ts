/** B3134 — 理愚歌引用句对拍 4 判锁（bazi_liyu_ge.ts + comprehensive 接线） */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assessLiyuGe } from '../../src/engine/bazi/bazi_liyu_ge.ts';

const R = (gan: string, zhi: string) => ({ gan, zhi });

describe('b3134 liyu ge lock', () => {
  it('锁1: 四判触发面', () => {
    // ① 将星亡神：申起将星子+亡神亥同现
    expect(assessLiyuGe([R('甲', '申'), R('丙', '子'), R('戊', '亥'), R('庚', '辰')]).hits.map((h) => h.rank)).toContain('将星亡神');
    // ② 华盖妨面：午起华盖戌现+天乙全无
    expect(assessLiyuGe([R('丙', '午'), R('丁', '卯'), R('戊', '戌'), R('戊', '午')]).hits.map((h) => h.rank)).toContain('华盖妨面');
    // ③ 四库全
    expect(assessLiyuGe([R('甲', '辰'), R('丙', '戌'), R('戊', '丑'), R('庚', '未')]).hits.map((h) => h.rank)).toContain('四库全');
    // ④ 学堂驿马：寅起驿马申+甲木长生亥现
    expect(assessLiyuGe([R('甲', '寅'), R('丙', '申'), R('戊', '亥'), R('庚', '午')]).hits.map((h) => h.rank)).toContain('学堂驿马');
  });

  it('锁2: 负例+quote 逐字', () => {
    // 天乙扶（甲见丑未）→ 华盖妨面不立案
    const hits = assessLiyuGe([R('甲', '午'), R('丁', '卯'), R('戊', '戌'), R('丁', '丑')]).hits.map((h) => h.rank);
    expect(hits).not.toContain('华盖妨面');
    // 非四库不全
    expect(assessLiyuGe([R('甲', '子'), R('丙', '寅'), R('戊', '辰'), R('庚', '午')]).hits.map((h) => h.rank)).not.toContain('四库全');
    const r1 = assessLiyuGe([R('甲', '申'), R('丙', '子'), R('戊', '亥'), R('庚', '辰')]).hits;
    expect(r1[0].quote).toContain('为国栋梁');
    expect(r1[0].quote).not.toContain(' ');
  });

  it('锁3: 源码锚（SANHE_TABLE 单源+接线串）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_liyu_ge.ts'), 'utf-8');
    expect(src).toContain('SANHE_TABLE');
    expect(src).toContain('华葢虽吉亦有妨或为孽子或孤孀');
    expect(src).toContain('四库全时为至贵位班上列据权衡');
    const rep = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(rep).toContain("assessLiyuGe(shidiPillars)");
    expect(rep).toContain('【三命通会·理愚歌·');
  });

  it('锁4: 真盘扫描下限+登记不装锚', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_liyu_ge.ts'), 'utf-8');
    expect(src).toContain('禄入禄堂=bazi_lu_ge3 已装');
    expect(src).toContain('登记不装');
  });
});
