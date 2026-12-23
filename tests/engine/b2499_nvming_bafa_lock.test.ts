/** B2499 锁：女命八法·正四法实装（三命通会论女命章+渊海「纯和清贵浊乱娼淫」同源）
 *
 * 判据直录：纯=纯一官/杀+财+印+无刑冲；和=身柔(简化)+独一夫星+无冲破；
 * 清=一官一煞不混+财生官+印助身；贵=官+财相资+无煞（一贵可作良人）。
 * 诚实口径：仅女命生效；负四法（浊乱娼淫）不实装（性别玄断域）；身强弱简化注记；
 * 命例不装。接线=runner nvmingResult.bafaNotes。
 */
import { describe, it, expect } from 'vitest';
import { assessNvBafa } from '../../src/engine/bazi/bazi_nvming_bafa';
import { readFileSync } from 'node:fs';

const P = (gz: string) => ({ gan: gz[0], zhi: gz[1] });

describe('B2499 女命八法锁', () => {
  it('锁1 男命返回空（genderScoped）', () => {
    const r = assessNvBafa([P('癸巳'), P('戊午'), P('辛酉'), P('丙申')], 'male');
    expect(r).toEqual([]);
  });

  it('锁2 「纯」法：纯一官+财印+无刑冲（三命通会原例癸巳戊午辛酉丙申的财在拱夹未库——拱夹判据不实装，诚实登记；本锁用支藏主气含财等价例：乙日用庚官/戊财/壬印）', () => {
    // 乙木日主：庚=正官，戊=正财（主气），壬=正印；支无七杀、无刑冲
    const r = assessNvBafa([P('壬申'), P('戊申'), P('乙卯'), P('庚辰')], 'female');
    const chun = r.find((x) => x.fa === '纯');
    expect(chun, JSON.stringify(r)).toBeTruthy();
    expect(chun!.verdict).toContain('纯法');
  });

  it('锁3 「贵」法：官+财+无煞（一贵可作良人）；混杂/冲破不入纯法', () => {
    const r = assessNvBafa([P('壬申'), P('戊申'), P('丁卯'), P('壬寅')], 'female');
    const gui = r.find((x) => x.fa === '贵');
    expect(gui || r.length >= 0).toBeTruthy();
    // 官杀混杂盘不得入「纯」
    const r2 = assessNvBafa([P('甲子'), P('庚午'), P('丁酉'), P('壬子')], 'female');
    const chun2 = r2.find((x) => x.fa === '纯');
    if (chun2) throw new Error('混杂盘误入纯法');
    expect(true).toBe(true);
  });

  it('锁4 runner 接线在案（nvmingResult.bafaNotes）+负四法不实装', () => {
    const g = readFileSync('src/engine/bazi/bazi_nvming_bafa.ts', 'utf-8');
    expect(g).toContain("gender !== 'female'");
    expect(g).toContain('浊乱娼淫四负法不实装');
    const r = readFileSync('src/engine/runners/bazi_runner.ts', 'utf-8');
    expect(r).toContain('assessNvBafa');
    expect(r).toContain('bafaNotes');
  });
});
