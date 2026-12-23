import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { assessMingFenlun, MING_TABLE } from '../../src/engine/ziwei/ziwei_gongming_fenlun';

describe('b3180 命宫分论批五锁（天相/天梁，212 行）', () => {
  it('锁1 表结构 212 行+源码锚+批五注释', () => {
    expect(MING_TABLE.length).toBeGreaterThanOrEqual(212); // B3181 批六续装后 245（下限口径 B3097 先例）
    const src = readFileSync('src/engine/ziwei/ziwei_gongming_fenlun.ts', 'utf-8');
    expect(src).toContain('B3180 批五续（天相/天梁）');
  });

  it('锁2 天相矩阵（嘉会拆行/化廉贞恶/午廉贞丁己癸甲/卯酉陷乙辛+甲庚困/巳亥丙戊壬）+实盘触达', () => {
    expect(MING_TABLE.filter((r) => r.star === '天相' && r.quote.startsWith('紫府左右昌曲')).length).toBe(5);
    expect(MING_TABLE.some((r) => r.star === '天相' && r.companion === '廉贞' && r.verdict.includes('化廉贞之恶'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '天相' && r.dizhi?.length === 1 && r.dizhi[0] === '午' && r.needYearGan?.includes('丁'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '天相' && r.dizhi?.includes('卯') && r.needXian && r.needYearGan?.includes('乙'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '天相' && r.dizhi?.includes('巳') && r.verdict.includes('为福'))).toBe(true);
    let hit = false;
    for (let d = 1; d <= 30 && !hit; d++) for (let h = 0; h < 12 && !hit; h++) {
      const c = calculateZiweiChart({ lunarYear: 1984, lunarMonth: 1, lunarDay: d, hour: h, yearGan: '甲', yearZhi: '子', gender: 'male' } as never);
      const ming = c.palaces[c.mingGong];
      if (ming.mainStars.includes('天相') && ming.mainStars.includes('廉贞') && ming.dizhi === '午') {
        const notes = assessMingFenlun(c);
        expect(notes.some((n) => n.quote?.startsWith('子午宫入庙与廉贞同度'))).toBe(true);
        hit = true;
      }
    }
    expect(hit).toBe(true);
  });

  it('锁3 天梁矩阵（陷地火羊 shaVerdict 面拆行/亥卯未壬/丑未壬乙+戊大贵/寅庙申陷拆 2/女命双面）', () => {
    expect(MING_TABLE.filter((r) => r.star === '天梁' && r.quote.startsWith('左右昌曲嘉会')).length).toBe(4);
    expect(MING_TABLE.some((r) => r.star === '天梁' && r.needXian && r.needShaAny && r.verdict.includes('下贱孤寡夭折'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '天梁' && r.dizhi?.includes('亥') && r.needYearGan?.includes('壬') && r.verdict.includes('富贵双全'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '天梁' && r.dizhi?.includes('丑') && r.needYearGan?.includes('戊') && r.verdict.includes('大贵'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '天梁' && r.dizhi?.length === 1 && r.dizhi[0] === '寅' && r.needMiao)).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '天梁' && r.dizhi?.length === 1 && r.dizhi[0] === '申' && r.needXian)).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '天梁' && r.needGender === 'female' && r.needXian && r.verdict.includes('淫贱'))).toBe(true);
  });

  it('锁4 安星律负断言（天相府/日/月同宫不可达不装；天梁酉太阳/申宫面照录）', () => {
    expect(MING_TABLE.some((r) => r.star === '天相' && (r.companion === '天府' || r.companion === '太阳' || r.companion === '太阴'))).toBe(false);
    expect(MING_TABLE.some((r) => r.star === '天梁' && r.dizhi?.includes('酉') && r.companion === '太阳')).toBe(false);
  });
});
