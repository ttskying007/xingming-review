/**
 * B3992 — other 档里三处**真结论**：大限顺逆（年干阴阳兜「阳」）、健康断语兜泛化
 *
 * ```ts
 * const ganYinYang = GAN_YINYANG[yearGan] || "阳";    // 年干缺 ⇒ 当阳干 ⇒ 大限方向可能整体镜像
 * issues.push(`${ganWuxing}克${zhiWuxing}，需防${zh[0] ?? "相关疾病"}`);   // 健康：凭空指一个症状
 * analysis = `…对应${HEALTH_MAP[dayElement] || '身体系统'}…`               // 健康：兜泛化词
 * ```
 * 第一处最重：`阳男阴女顺行 / 阴男阳女逆行`，兜错方向会让 12 个大限整体反向，且报告上看不出来。
 *
 * 处置：年干阴阳缺表 ⇒ 抛错；健康断语缺映射 ⇒ **只说相克/缺行本身**，不推具体系统或症状（B3949 口径）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const ENG = fs.readFileSync('src/engine/ziwei/ziwei_engine.ts', 'utf8');
const TB = fs.readFileSync('src/engine/tieban/tieban_kinship_engine.ts', 'utf8');
const CR = fs.readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf8');
const code = (s: string) =>
  s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

describe('B3992 other 档真结论兜底', () => {
  it('锁1：年干阴阳不再兜「阳」，缺表报错', () => {
    expect(code(ENG).includes('GAN_YINYANG[yearGan] || "阳"')).toBe(false);
    expect(ENG).toContain('不在十干阴阳表内');
    // 反证：合法年干仍能算出方向（阳男顺行 / 阴男逆行）
    const i = ENG.indexOf('const isForward =');
    expect(ENG.slice(i, i + 200)).toContain('ganYinYang === "阳" && gender === "male"');
  });

  it('锁2：铁板健康断语不再兜「相关疾病」', () => {
    expect(code(TB).includes('zh[0] ?? "相关疾病"')).toBe(false);
    expect(TB).toContain('该五行健康映射未收录，不作具体症状推断');
  });

  it('锁3：八字健康分析不再兜「身体系统」/「X系统」', () => {
    const c = code(CR);
    expect(c.includes("HEALTH_MAP[dayElement] || '身体系统'")).toBe(false);
    expect(c.includes("HEALTH_MAP[maxEl] || maxEl + '系统'")).toBe(false);
    expect(c.includes("HEALTH_MAP[e] || e + '系统'")).toBe(false);
    expect(c.includes("HEALTH_MAP[minEl] || minEl + '系统'")).toBe(false);
    expect(CR).toContain('该五行健康映射未收录');
    // 反证：映射齐全时仍写具体系统（功能没关掉）
    expect(CR).toContain('日主${dayElement}行对应${daySys}');
  });
});
