/**
 * B1793 六日诗诀（十干日柱坐支贵时表）测试锁
 * 语证：《三命通会》卷四「六乙/六丙/六丁/六戊/六己日诗曰」
 */
import { describe, expect, it } from 'vitest';
import { LIURI_SHIJU, assessLiuriShiju } from '../../src/engine/bazi/bazi_liuri_shiju.ts';

describe('B1793 六日诗诀表', () => {
  it('表结构：59 条、干支柱唯一、贵时格式合法', () => {
    expect(LIURI_SHIJU.length).toBe(59); // B2963 回读补全六甲 6 条（十干全表）
    const keys = new Set(LIURI_SHIJU.map((e) => e.dayGan + e.dayZhi));
    expect(keys.size).toBe(59);
    // 五干各覆盖段内明示的坐支
    const byGan = (g: string) => LIURI_SHIJU.filter((e) => e.dayGan === g).length;
    expect(byGan('甲')).toBe(6); // B2963 六甲全段 6 句（寅申戌辰午子）
    expect(byGan('乙')).toBe(5); // 乙酉在段外，诚实登记
    expect(byGan('丙')).toBe(6);
    expect(byGan('丁')).toBe(6);
    expect(byGan('戊')).toBe(6);
    expect(byGan('己')).toBe(6);
    expect(byGan('庚')).toBe(6);
    expect(byGan('辛')).toBe(6);
    expect(byGan('壬')).toBe(6);
    expect(byGan('癸')).toBe(6);
    // 贵时均为干支柱二字
    for (const e of LIURI_SHIJU) {
      for (const h of e.nobleHours ?? []) expect(h).toMatch(/^.{2}$/);
    }
  });

  it('原文明示贵时命中：乙卯日庚辰时 / 丙寅日己亥时', () => {
    const a = assessLiuriShiju('乙', '卯', '庚辰');
    expect(a?.hourHit).toBe(true);
    expect(a?.nobleHours).toContain('庚辰');
    const b = assessLiuriShiju('丙', '寅', '己亥');
    expect(b?.hourHit).toBe(true);
    // 非贵时同日柱 → 命中但 hourHit=false
    const c = assessLiuriShiju('丙', '寅', '甲午');
    expect(c?.hourHit).toBe(false);
    expect(c?.verdict).toContain('寿');
  });

  it('未收录日柱返回 null（乙酉/庚子等段外项）', () => {
    expect(assessLiuriShiju('乙', '酉')).toBeNull();
    const g = assessLiuriShiju('庚', '辰');
    expect(g?.verdict).toContain('魁罡'); // B1795 后庚辰已收录
    const r = assessLiuriShiju('壬', '午', '壬寅');
    expect(r?.hourHit).toBe(true); // 禄马同乡见壬寅时贵
    expect(assessLiuriShiju('乙', '酉')).toBeNull();
  });

  it('B2963 六甲日补全：语证 L985 六句判据+贵时命中', () => {
    // 建禄于寅是旺乡…见辛未时取贵
    const yin = assessLiuriShiju('甲', '寅', '辛未');
    expect(yin?.verdict).toContain('建禄');
    expect(yin?.hourHit).toBe(true);
    expect(yin?.verdict).toContain('财官两背');
    // 秋临传送鬼刑伤（申中甲绝庚煞）
    const shen = assessLiuriShiju('甲', '申', '甲戌');
    expect(shen?.verdict).toContain('传送');
    expect(shen?.hourHit).toBe(false);
    // 戌中坐禄心怀善…见丙寅时贵
    const xu = assessLiuriShiju('甲', '戌', '丙寅');
    expect(xu?.verdict).toContain('心怀善');
    expect(xu?.hourHit).toBe(true);
    // 辰位藏财性亦良…见丙寅时贵
    const chen = assessLiuriShiju('甲', '辰', '丙寅');
    expect(chen?.verdict).toContain('藏财');
    expect(chen?.hourHit).toBe(true);
    // 午喜巳财天有赦（夏生为天赦注记）
    const wu = assessLiuriShiju('甲', '午');
    expect(wu?.verdict).toContain('天有赦');
    expect(wu?.caution).toContain('天赦');
    // 子虽沐浴日无妨（冬生为天赦注记）
    const zi = assessLiuriShiju('甲', '子');
    expect(zi?.verdict).toContain('沐浴');
    expect(zi?.caution).toContain('天赦');
  });

  it('接线锁：bazi_comprehensive_report 引用 assessLiuriShiju 并产出诗诀注记', async () => {
    const src = await import('node:fs').then((fs) =>
      fs.readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8'),
    );
    expect(src).toContain("assessLiuriShiju(chart.day.gan, chart.day.zhi");
    expect(src).toContain('三命通会》卷四诗诀');
    // 运行级：戊戌日（魁罡）注记产出
    const mod = await import('../../src/engine/bazi/bazi_liuri_shiju.ts');
    const hit = mod.assessLiuriShiju('戊', '戌', '庚申');
    expect(hit?.verdict).toContain('魁罡');
    expect(hit?.hourHit).toBe(false);
  });
});
