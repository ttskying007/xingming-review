/**
 * B3969 — 邵子太玄数兜「5」：天命数/地命数/流年条文 ID 全按戊癸算
 *
 * ```ts
 * const tianmingFallback = TIANGAN_TAIXUAN[yearGan] ?? 5;   // 天命数 = 5502（看着完全正常）
 * const dimingFallback   = DIZHI_TAIXUAN[yearZhi]  ?? 5;
 * const liunianGanTaixuan = TIANGAN_TAIXUAN_SHAOZI[liunianGan] ?? 5;  // 流年条文 ID 段
 * ```
 * 三张表都只覆盖合法干支（10 干 / 12 支），所以只要非法干支进来，**三命数都会变成“戊/癸”那一档的数**：
 * `calculateTianmingShu(5) = 5*1000 + 0*10 + 502 = 5502` —— 数字合法、位数正常、条文能查到，只是不是这张盘的。
 *
 * 处置：`calculateShaozi` 入口校验四柱干支（8 项）与太玄数表命中，非法 **拒排**（B3919b：能推导→降级→拒排）；
 * 三处 fallback 改为缺表即抛错；并把「三张表全表覆盖 10 干 / 12 支」钉成锁（表失配立刻红）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { calculateShaozi, calculateTianmingShu } from '../../src/engine/shaozi/shaozi_engine';

const SRC = fs.readFileSync('src/engine/shaozi/shaozi_engine.ts', 'utf8');
const code = (s: string) =>
  s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

const OK_BIRTH = {
  yearGan: '庚', yearZhi: '午', monthGan: '甲', monthZhi: '申',
  dayGan: '壬', dayZhi: '辰', hourGan: '乙', hourZhi: '巳',
  birthHour: 10, birthMinute: 30, birthYear: 1990, lunarMonth: 6, lunarDay: 20,
};

describe('B3969 邵子太玄数兜底', () => {
  it('锁1：源码不再有太玄数兜 5', () => {
    const c = code(SRC);
    expect(c.includes('TIANGAN_TAIXUAN[birthData.yearGan] ?? 5')).toBe(false);
    expect(c.includes('DIZHI_TAIXUAN[birthData.yearZhi] ?? 5')).toBe(false);
    expect(c.includes('TIANGAN_TAIXUAN_SHAOZI[liunianGan] ?? 5')).toBe(false);
    expect(c).toContain('assertShaoziGanzhiOk');
  });

  it('锁2（行为）：非法干支 ⇒ 拒排（不再按戊/癸档算出 5502 这类“正常”数）', () => {
    // 先证明这个默认值确实会产出“看着正常”的天命数
    expect(calculateTianmingShu(5)).toBe(5502);
    for (const patch of [
      { yearGan: 'X' }, { yearZhi: 'Y' }, { monthGan: '' }, { dayGan: '啊' },
      { hourZhi: 'Z' }, { yearGan: '55' },
    ]) {
      expect(() => calculateShaozi({ ...OK_BIRTH, ...patch } as never),
        JSON.stringify(patch)).toThrow(/邵子排盘失败/);
    }
  });

  it('锁3（反证）：合法生辰仍完整排盘，三命数为正', () => {
    const r = calculateShaozi(OK_BIRTH as never);
    expect(r.sanMingShu.renmingShu).toBeGreaterThan(0);
    expect(r.sanMingShu.tianmingShu).toBeGreaterThan(0);
    expect(r.sanMingShu.dimingShu).toBeGreaterThan(0);
    expect(r.clauses.length).toBeGreaterThan(0);
  });

  it('锁4（表完整性自证）：三张太玄数表覆盖全 10 干 / 12 支', () => {
    const GANS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
    const ZHIS = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    // 从源码里抽表体（避免导出私表）
    const extract = (name: string): string => {
      const i = SRC.indexOf(`const ${name}: Record<string, number> = {`);
      expect(i, `${name} 未找到`).toBeGreaterThan(-1);
      return SRC.slice(i, SRC.indexOf('};', i));
    };
    for (const name of ['TIANGAN_TAIXUAN', 'TIANGAN_TAIXUAN_SHAOZI']) {
      const body = extract(name);
      for (const g of GANS) expect(body, `${name} 缺 ${g}`).toContain(g);
    }
    const dz = extract('DIZHI_TAIXUAN');
    for (const z of ZHIS) expect(dz, `DIZHI_TAIXUAN 缺 ${z}`).toContain(z);
  });
});
