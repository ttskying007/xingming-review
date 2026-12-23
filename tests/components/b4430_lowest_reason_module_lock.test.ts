/**
 * B4430 —— 「最低项为什么」的规则**从 JSX 抽成纯模块**（B4420 的锁只能复刻一份来测）
 *
 * 背景：B4411 把这段逻辑写在 `YinResultsPanel.tsx` 的 IIFE 里，B4420 的锁只能**照抄**过滤规则
 * 做断言 —— 仓内纪律「同一判据复制两份必然不一致」正是这种形态；而且它**零渲染证据**。
 *
 * 处置：`src/components/panels/yin/yin_lowest_reason.ts` 的 `pickLowestReason()` 单点实现，
 * 面板只负责"插在哪"。本锁直接**驱动真实模块**（不是复刻），并覆盖 B4428 新增的三类 factor。
 *
 * 判据：
 *  ① 最低维选择 + 并列按固定顺序（龙→砂→水→穴→向），**缺维不参与比较**（不许当 0）；
 *  ② 有水维扣分项时只列非正项（B4411 口径）；
 *  ③ `facing` 维全正 ⇒ 兜底取最低两项（B4420 口径）；
 *  ④ 空 factors ⇒ null（不硬造原因）；
 *  ⑤ B4428 新增的「其它调整（后置步骤）/古籍条文证据调整/道路形煞」能原样透出（不被过滤掉）；
 *  ⑥ 反证：面板必须调用模块，不许在 JSX 里重新实现过滤（`contribution ?? 0) <= 0` 只出现在模块里）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { pickLowestReason, YIN_DIM_ORDER } from '../../src/components/panels/yin/yin_lowest_reason';

const PANEL = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
const MOD = fs.readFileSync('src/components/panels/yin/yin_lowest_reason.ts', 'utf8');

const f = (name: string, contribution: number, measurement = 'x') => ({ name, contribution, measurement, reasoning: 'r' });

describe('B4430 最低项原因（真实模块）', () => {
  it('① 选最低维；并列取固定顺序；缺维不参与', () => {
    const picked = pickLowestReason({
      dimensions: { dragon: 74, sand: 50, water: 50, xue: 65, facing: 47 },
      breakdowns: { facing: { factors: [f('三盘', 47)] } },
    });
    expect(picked?.dim).toBe('facing');

    const tie = pickLowestReason({
      dimensions: { dragon: 40, sand: 40 },
      breakdowns: { dragon: { factors: [f('a', 1)] }, sand: { factors: [f('b', 1)] } },
    });
    expect(tie?.dim).toBe('dragon'); // 并列取前者（YIN_DIM_ORDER 稳定）

    const missing = pickLowestReason({
      dimensions: { dragon: 90, water: 12 } as never, // 其余缺失
      breakdowns: { water: { factors: [f('无水', 0)] } },
    });
    expect(missing?.dim).toBe('water'); // 缺失的维不许当 0 抢"最低"
    expect(YIN_DIM_ORDER.map((x) => x[0])).toEqual(['dragon', 'sand', 'water', 'xue', 'facing']);
  });

  it('② 有非正项 ⇒ 只列非正项（最多 2 条）', () => {
    const picked = pickLowestReason({
      dimensions: { water: 0 },
      breakdowns: { water: { factors: [f('来水', 6), f('水口', 0), f('直冲', -15), f('反弓', -30)] } },
    });
    expect(picked?.factors.map((x) => x.name)).toEqual(['水口', '直冲']);
  });

  it('③ facing 全正 ⇒ 兜底取最低两项', () => {
    const picked = pickLowestReason({
      dimensions: { facing: 26 },
      breakdowns: { facing: { factors: [f('地盘', 55), f('人盘', 70), f('天盘', 60)] } },
    });
    expect(picked?.factors.map((x) => x.name)).toEqual(['地盘', '天盘']);
  });

  it('④ 空 factors ⇒ null（不硬造原因）', () => {
    expect(pickLowestReason({ dimensions: { water: 0 }, breakdowns: { water: { factors: [] } } })).toBeNull();
    expect(pickLowestReason(null)).toBeNull();
    expect(pickLowestReason({ dimensions: {}, breakdowns: {} })).toBeNull();
  });

  it('⑤ B4428 新增 factor 能透出（其它调整 / 条文证据 / 道路形煞）', () => {
    const picked = pickLowestReason({
      dimensions: { water: 29 },
      breakdowns: {
        water: {
          factors: [
            f('来水方位(三合水法)', 6),
            f('道路形煞（路为虚水）', -15, '道路罚分 -30，按 0.5 计入水维'),
            f('古籍条文证据调整', 29, '按条文证据调整 +29 分（共 5 条条文）'),
            f('其它调整（后置步骤）', -3),
          ],
        },
      },
    });
    const names = picked!.factors.map((x) => x.name);
    expect(names).toContain('道路形煞（路为虚水）');
    expect(names).toContain('其它调整（后置步骤）');
    // 非正项优先：-15 与 -3（不把 +29 当"原因"）
    expect(names).toEqual(['道路形煞（路为虚水）', '其它调整（后置步骤）']);
  });

  it('⑥ 反证：面板调用模块，过滤规则只存在于模块（不许 JSX 复刻）', () => {
    expect(PANEL).toContain('pickLowestReason(existingXueEvaluation)');
    expect(MOD).toContain('(f.contribution ?? 0) <= 0');
    // 面板里**不得**再出现过滤表达式（出现即说明又复制了一份）
    const panelCode = PANEL.replace(/\/\*[\s\S]*?\*\//g, '').split(String.fromCharCode(10))
      .filter((l) => !l.trim().startsWith('*') && !l.trim().startsWith('//')).join(String.fromCharCode(10));
    expect(panelCode).not.toContain('(f.contribution ?? 0) <= 0');
    expect(panelCode).toContain('yin_xue_lowest_reason');
  });
});
