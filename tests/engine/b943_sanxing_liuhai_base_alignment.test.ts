/**
 * B943 永久测试：三刑 / 六害 三面基准对齐（B640 双计算器一致性）
 *
 * 审计发现：显示面（柱层 `calculatePillarShensha` / 宫层 `calculatePalaceShensha`）
 * 均以「**年支或日支**」判三刑·六害，而计分库 `shensha_calc` 的 `xing:` / `hai:`
 * 子句仅取**日支** —— 计分库为孤例（B640 三面不一致）且窄于显示面 → 漏判。
 *
 * 语料裁定（《三命通会》）：
 *   - 论三刑 L472「三刑生于二合…如申子辰三合加寅卯辰三位则申刑寅子刑卯辰见辰自刑」
 *     → 以**支组合**论刑，属支与支之关系，非日支独有。
 *   - 论六害 L461「六害者十二支凌战之辰也」/ L464「子生人畏午冲而未却去合午」
 *     → 以「生人」（年支）为叙述主体；L468「日时上最紧，身命宫次之」说明日时最重但非唯一。
 *
 * 修复：`xing:` / `hai:` 对齐双基准；lib `base` 由 '日支' 更正为 '年支·日支'。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculatePillarShensha } from '../../src/engine/bazi/bazi_engine.ts';
import { calcShensha } from '../../src/engine/bazi/shensha_calc.ts';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { TIANGAN, BRANCHES } from '../../src/engine/constants.ts';

const POSITIONS = ['年柱', '月柱', '日柱', '时柱'] as const;

describe('B943 三刑/六害 基准对齐', () => {
  it('lib 条目 base 声明与代码一致（年支·日支）', () => {
    for (const id of ['x030', 'x031']) {
      const def = SHENSHA_LIB.find((d) => d.id === id)!;
      expect(def.base, `${id} base 声明`).toBe('年支·日支');
    }
  });

  it('计分库子句确为双基准（源码锁）', () => {
    const src = readFileSync(new URL('../../src/engine/bazi/shensha_calc.ts', import.meta.url), 'utf8');
    expect(src).toContain('isXingHit(p.zhi, ctx.dayZhi) || isXingHit(p.zhi, ctx.yearZhi)');
    expect(src).toContain('p.zhi === HAI_MAP[ctx.yearZhi] || p.zhi === HAI_MAP[ctx.dayZhi]');
  });

  it('语料锚：年支子 或 日支子 遇未支均判六害，且计分库同步命中', () => {
    for (const [yearZhi, dayZhi] of [['子', '寅'], ['寅', '子']] as const) {
      // 签名：(zhi, yearZhi, dayZhi, dayGan, yearGan, monthZhi)
      const pillarHits = calculatePillarShensha('未', yearZhi, dayZhi, '甲', '甲', '辰');
      expect(pillarHits, `${yearZhi}年/${dayZhi}日 遇未支应判六害`).toContain('六害');
      const libHits = calcShensha({
        yearGan: '甲', yearZhi, monthGan: '甲', monthZhi: '未',
        dayGan: '甲', dayZhi, hourGan: '甲', hourZhi: '戌',
      });
      expect(
        libHits.some((r) => r.name === '六害' && r.trigger.includes('月柱')),
        '计分库应同步命中月柱六害',
      ).toBe(true);
    }
  });

  it('三面对拍：12 年支 × 12 日支 × 4 柱位（三刑/六害逐位一致）', () => {
    let checked = 0;
    for (let yi = 0; yi < 12; yi++) {
      for (let di = 0; di < 12; di++) {
        const yearZhi = BRANCHES[yi];
        const dayZhi = BRANCHES[di];
        const yearGan = TIANGAN[yi % 10];
        const dayGan = TIANGAN[di % 10];
        const pillarZhis = [yearZhi, '辰', dayZhi, '戌'];
        const libHits = calcShensha({
          yearGan, yearZhi, monthGan: '甲', monthZhi: '辰',
          dayGan, dayZhi, hourGan: '甲', hourZhi: '戌',
        });
        for (let i = 0; i < 4; i++) {
          const pillarHits = calculatePillarShensha(
            pillarZhis[i], yearZhi, dayZhi, dayGan, yearGan, '辰',
          );
          for (const star of ['三刑', '六害']) {
            const libHit = libHits.some((r) => r.name === star && r.trigger.includes(POSITIONS[i]));
            expect(
              libHit === pillarHits.includes(star),
              `${star} 不一致：年支${yearZhi} 日支${dayZhi} ${POSITIONS[i]}(${pillarZhis[i]}) 柱层=${pillarHits.includes(star)} 计分=${libHit}`,
            ).toBe(true);
            checked++;
          }
        }
      }
    }
    expect(checked).toBe(12 * 12 * 4 * 2);
  });
});
