/**
 * B948 永久测试：阳刃 / 飞刃 基准收敛（B640 三面一致）
 *
 * 审计（全星种扫描余项第 1 项「别名归一后的宫层↔计分库交叉裁定」）：
 *   - **阳刃（宫层）/ 羊刃（柱层·lib）**：柱层 `YANG_REN_MAP[dayGan]`（日干）与 lib x019
 *     `ganmap:yangren:daygan`（日干）一致；宫层原为「**年干或日干**」双基准（孤例，
 *     宫层多判）。语料《三命通会·论羊刃》L660「羊刃常居**禄前一辰**…卯者甲之正位」
 *     （按干定表，通行取**日主**）；且跨系统锁 `b564` 要求八字羊刃表 ≡ 紫微擎羊表（日干系）
 *     → 宫层收敛为**日干**（消除「宫盘显示阳刃而计分不认」）。
 *   - **飞刃**：lib x022 `custom:feiren` = 羊刃之冲（**日干**）；宫层原为双基准 → 收敛日干。
 *     张果系的年干同表沿用「**唐符**」名（B628 同名异源并存，见 B944 附注）。
 *
 * 说明（遵 B947 教训）：先检索既有守门/台账再动口径——`b923` 仅在注释中把宫层羊刃双基准
 * 当作「既有行为」引用（非裁定），`b564` 锁的是**表体**（八字羊刃 ≡ 紫微擎羊），均不冲突。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  calculatePalaceShensha,
  calculatePillarShensha,
} from '../../src/engine/bazi/bazi_engine.ts';
import { calcShensha, GAN_MAP } from '../../src/engine/bazi/shensha_calc.ts';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { TIANGAN, BRANCHES, CLASH_MAP } from '../../src/engine/constants.ts';

describe('B948 阳刃/飞刃 基准收敛', () => {
  it('lib 条目基准未变（羊刃/飞刃 均日干系）', () => {
    const yangren = SHENSHA_LIB.find((d) => d.id === 'x019')!;
    expect(yangren.name).toBe('羊刃');
    expect(yangren.base).toBe('日干');
    expect(yangren.method).toBe('ganmap:yangren:daygan');
    const feiren = SHENSHA_LIB.find((d) => d.id === 'x022')!;
    expect(feiren.name).toBe('飞刃');
    expect(feiren.base).toBe('日干');
    expect(feiren.method).toBe('custom:feiren');
  });

  it('宫层已收敛为日干单基准（源码锁）', () => {
    const src = readFileSync(new URL('../../src/engine/bazi/bazi_engine.ts', import.meta.url), 'utf8');
    expect(src).toContain('if (YANG_REN_MAP[dayGan] === palaceZhi) list.push("阳刃");');
    expect(src).toContain('if (checkFeiRen(dayGan) === palaceZhi) list.push("飞刃");');
    // 不得再以年干参与同名星判定
    expect(src).not.toContain('YANG_REN_MAP[yearGan] === palaceZhi');
    expect(src).not.toContain('checkFeiRen(yearGan) === palaceZhi');
  });

  it('三面对拍：10 年干 × 10 日干 × 12 支（阳刃，柱层 ⇔ 宫层 ⇔ 计分库）', () => {
    let checked = 0;
    for (let yi = 0; yi < 10; yi++) {
      for (let di = 0; di < 10; di++) {
        const yearGan = TIANGAN[yi], dayGan = TIANGAN[di];
        const yearZhi = BRANCHES[yi], dayZhi = BRANCHES[di];
        for (let k = 0; k < 12; k++) {
          const zhi = BRANCHES[k];
          const pillarHit = calculatePillarShensha(zhi, yearZhi, dayZhi, dayGan, yearGan, '辰').includes('羊刃');
          const palaceHit = calculatePalaceShensha(zhi, yearZhi, dayZhi, dayGan, yearGan, '辰', '戌').includes('阳刃');
          const libHit = calcShensha({
            yearGan, yearZhi, monthGan: '甲', monthZhi: zhi,
            dayGan, dayZhi, hourGan: '甲', hourZhi: '戌',
          }).some((r) => r.name === '羊刃' && r.trigger.includes('月柱'));
          expect(pillarHit, `柱层(羊刃) ⇔ 宫层(阳刃) 不一致 ${yearGan}年/${dayGan}日/${zhi}`).toBe(palaceHit);
          expect(libHit, `计分(羊刃) ⇔ 宫层(阳刃) 不一致 ${yearGan}年/${dayGan}日/${zhi}`).toBe(palaceHit);
          checked += 2;
        }
      }
    }
    expect(checked).toBe(10 * 10 * 12 * 2);
  });

  it('飞刃 三面对拍（宫层 ⇔ 计分库；柱层无该星）', () => {
    let checked = 0;
    for (let yi = 0; yi < 10; yi++) {
      for (let di = 0; di < 10; di++) {
        const yearGan = TIANGAN[yi], dayGan = TIANGAN[di];
        const yearZhi = BRANCHES[yi], dayZhi = BRANCHES[di];
        for (let k = 0; k < 12; k++) {
          const zhi = BRANCHES[k];
          const palaceHit = calculatePalaceShensha(zhi, yearZhi, dayZhi, dayGan, yearGan, '辰', '戌').includes('飞刃');
          const libHit = calcShensha({
            yearGan, yearZhi, monthGan: '甲', monthZhi: zhi,
            dayGan, dayZhi, hourGan: '甲', hourZhi: '戌',
          }).some((r) => r.name === '飞刃' && r.trigger.includes('月柱'));
          expect(libHit, `飞刃 计分 ⇔ 宫层 不一致 ${yearGan}年/${dayGan}日/${zhi}`).toBe(palaceHit);
          checked++;
        }
      }
    }
    expect(checked).toBe(10 * 10 * 12);
  });

  it('表体锚：飞刃 = 羊刃之冲（日干系，十干逐位）；唐符（年干系）位表与之同位（B628 双名并存）', () => {
    for (const g of TIANGAN) {
      const yangren = GAN_MAP.yangren[g]?.[0];
      const feiren = yangren ? CLASH_MAP[yangren] : undefined;
      expect(feiren, `${g} 飞刃应为羊刃之冲`).toBeTruthy();
      // 日干系：固定年干为甲（甲飞刃=酉），仅当 g=甲 时 monthZhi 应命中；故遍历**日干**
      const hits = calcShensha({
        yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: feiren!,
        dayGan: g, dayZhi: '午', hourGan: '甲', hourZhi: '戌',
      });
      expect(hits.some((r) => r.name === '飞刃' && r.trigger.includes('月柱')), `日干${g} 飞刃 ${feiren} 应命中`).toBe(true);
      // 张果唐符（**年干系**，B628 同名异源并存）：年干 g、宫支=飞刃位时应显示「唐符」
      const palaceHits = calculatePalaceShensha(feiren!, '子', '午', '甲', g, '辰', '戌');
      expect(palaceHits, `年干${g} 支${feiren} 应显示唐符（张果年干系）`).toContain('唐符');
    }
  });
});
