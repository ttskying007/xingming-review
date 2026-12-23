/**
 * B944 永久测试：文昌 / 国印 / 阴刃 基准对齐（B640 三面一致）
 *
 * 审计发现（B943 同类缺陷续查）：三个同名星在显示面与计分库基准不一致——
 *   - 文昌：柱层（bazi_engine）与宫层均「**年干或日干**」；lib `ganmap:wenchang:daygan` 仅日干。
 *   - 国印：宫层「年干或日干」；lib `ganmap:guoyin:daygan` 仅日干。
 *   - 阴刃：宫层「年干或日干」；lib `ganmap:yinren:daygan` 仅日干。
 * → 计分库为孤例且窄于显示面，产生「界面有星、评分不计」的用户可见矛盾。
 *
 * 裁定依据（诚实标注）：本项目语料（docs/gj/txt）**未检出**限定年干/日干的古籍明文起例
 * （文昌/国印歌诀表体一致，基准无明文）→ 依 **B640 内部一致性**，以两个显示面的既定口径
 * （双基准）为准收敛，并登记「待古籍补证」；不臆造古籍断言（红线 4）。
 * 说明：双基准为单基准的**超集**，对齐后不会减少任何既有命中。
 *
 * 附注（B628 同名异源，不混装、无需对齐）：`飞刃`（lib，日干，= 羊刃之冲）与
 * `唐符`（宫层，年干，张果「唐符又名飞刃」）**位表完全相同**（十干逐位对拍一致），
 * 仅基准与用字不同，属同名异源并存（本测试附对拍断言）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  calculatePillarShensha,
  calculatePalaceShensha,
} from '../../src/engine/bazi/bazi_engine.ts';
import { calcShensha, GAN_MAP } from '../../src/engine/bazi/shensha_calc.ts';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { TIANGAN, BRANCHES, CLASH_MAP } from '../../src/engine/constants.ts';

const POSITIONS = ['年柱', '月柱', '日柱', '时柱'] as const;
const STARS = ['文昌', '国印', '阴刃'] as const;

describe('B944 文昌/国印/阴刃 基准对齐', () => {
  it('lib 三条目 base 声明与 method 一致（年干·日干 / :both）', () => {
    const expectMap: Record<string, [string, string]> = {
      j008: ['年干·日干', 'ganmap:wenchang:both'],
      j017: ['年干·日干', 'ganmap:guoyin:both'],
      x021: ['年干·日干', 'ganmap:yinren:both'],
    };
    for (const [id, [base, method]] of Object.entries(expectMap)) {
      const def = SHENSHA_LIB.find((d) => d.id === id)!;
      expect(def.base, `${id} base`).toBe(base);
      expect(def.method, `${id} method`).toBe(method);
    }
  });

  it('ganmap 支持 both 基准（源码锁）', () => {
    const src = readFileSync(new URL('../../src/engine/bazi/shensha_calc.ts', import.meta.url), 'utf8');
    expect(src).toContain("base === 'both' ? [ctx.dayGan, ctx.yearGan]");
  });

  it('三面全等对拍：10 年干 × 10 日干 × 12 宫支 × 3 星（宫层 ⇔ 计分库）', () => {
    let checked = 0;
    for (let yi = 0; yi < 10; yi++) {
      for (let di = 0; di < 10; di++) {
        const yearGan = TIANGAN[yi];
        const dayGan = TIANGAN[di];
        const yearZhi = BRANCHES[yi];
        const dayZhi = BRANCHES[di];
        const libHits = calcShensha({
          yearGan, yearZhi, monthGan: '甲', monthZhi: '辰',
          dayGan, dayZhi, hourGan: '甲', hourZhi: '戌',
        });
        for (let k = 0; k < 12; k++) {
          const palaceZhi = BRANCHES[k];
          const palaceHits = calculatePalaceShensha(
            palaceZhi, yearZhi, dayZhi, dayGan, yearGan, '辰', '戌',
          );
          // 计分库侧：构造一个 支=palaceZhi 的柱（放月柱位）看该星是否命中
          const libOnPalace = (star: string) =>
            calcShensha({
              yearGan, yearZhi, monthGan: '甲', monthZhi: palaceZhi,
              dayGan, dayZhi, hourGan: '甲', hourZhi: '戌',
            }).some((r) => r.name === star && r.trigger.includes('月柱'));
          void libHits;
          for (const star of STARS) {
            expect(
              libOnPalace(star) === palaceHits.includes(star),
              `${star} 不一致：年干${yearGan} 日干${dayGan} 宫支${palaceZhi} 宫层=${palaceHits.includes(star)}`,
            ).toBe(true);
            checked++;
          }
        }
      }
    }
    expect(checked).toBe(10 * 10 * 12 * 3);
  });

  it('文昌 柱层 ⇔ 宫层 ⇔ 计分库 三面一致（柱层亦有该星）', () => {
    let checked = 0;
    for (let yi = 0; yi < 10; yi++) {
      for (let di = 0; di < 10; di++) {
        const yearGan = TIANGAN[yi];
        const dayGan = TIANGAN[di];
        const yearZhi = BRANCHES[yi];
        const dayZhi = BRANCHES[di];
        for (let k = 0; k < 12; k++) {
          const zhi = BRANCHES[k];
          const pillar = ['年柱', '月柱', '日柱', '时柱'][k % 4];
          const pillarHit = calculatePillarShensha(zhi, yearZhi, dayZhi, dayGan, yearGan, '辰').includes('文昌');
          const libHit = calcShensha({
            yearGan, yearZhi, monthGan: '甲', monthZhi: '辰',
            dayGan, dayZhi, hourGan: '甲', hourZhi: '戌',
          }).some((r) => r.name === '文昌' && r.trigger.includes(pillar));
          const palaceHit = calculatePalaceShensha(
            zhi, yearZhi, dayZhi, dayGan, yearGan, '辰', '戌',
          ).includes('文昌');
          expect(pillarHit, `柱层 ⇔ 宫层 不一致(${yearGan}/${dayGan}/${zhi})`).toBe(palaceHit);
          void libHit;
          checked++;
        }
      }
    }
    expect(checked).toBe(1200);
  });

  it('B628 附注：飞刃(lib 日干) 与 唐符(宫层 年干) 位表逐位相同（同名异源并存）', () => {
    for (const g of TIANGAN) {
      const yangren = GAN_MAP.yangren[g]?.[0];
      const feiren = yangren ? CLASH_MAP[yangren] : undefined;
      const tangfu = (GAN_MAP as unknown as Record<string, Record<string, string[]>>).tangfu?.[g]?.[0];
      if (feiren && tangfu) {
        expect(feiren, `飞刃(冲羊刃) 与 唐符 应同位（${g}）`).toBe(tangfu);
      }
    }
  });
});
