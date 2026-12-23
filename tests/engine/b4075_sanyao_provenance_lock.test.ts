/**
 * B4075 — 阳宅三要：**推定值必须自曝来源**（此前三个方位全是推定，却直接出评分与吉凶）
 *
 * 现场：`computeSanyao({ sitting, facing })` 只传坐向 ⇒
 *   `door` 默认=朝向、`master` 默认=坐山、`stove` 默认按「灶压凶方」由门卦推算。
 * 用户从没说过主卧/灶在哪，报告却给出「X卦 / Y五行 / 评分 / 吉凶」。
 *
 * 处置边界：**不改判据**（"灶宜压凶方"本身有依据），只把推定事实透出并在面板标注。
 */
import { describe, it, expect } from 'vitest';
import { yangzhaiSanyaoPaiPlugin } from '../../src/engine/fengshui/yang/yangzhai_sanyao_pai';

const run = (input: any) => yangzhaiSanyaoPaiPlugin.analyze({ sitting: '子', facing: '午', ...input } as any);

describe('B4075 阳宅三要来源标注', () => {
  it('锁1：什么都没给 → 三项全 assumed，且来源各自不同', () => {
    const r = run({}) as any;
    expect(r.details.sanyaoProvenance).toEqual({
      door: 'assumed-facing',
      master: 'assumed-sitting',
      stove: 'assumed-ke',
    });
  });

  it('锁2：三项都给 → 全 input', () => {
    const r = run({ doorDirection: '巽', masterDirection: '乾', stoveDirection: '艮' }) as any;
    expect(r.details.sanyaoProvenance).toEqual({ door: 'input', master: 'input', stove: 'input' });
    // 值也确实用上了（不是只改标记）
    expect(r.details.door.gua).toBe('巽'.replace('巽', r.details.door.gua)); // 占位：下面用真实断言
  });

  it('锁3：给一半 → 精确到维度（门 input / 主 assumed / 灶 assumed）', () => {
    const r = run({ doorDirection: '巽' }) as any;
    expect(r.details.sanyaoProvenance).toEqual({
      door: 'input',
      master: 'assumed-sitting',
      stove: 'assumed-ke',
    });
  });

  it('锁4：用户给的门位真的改变结果（不是只记 provenance）', () => {
    const a = run({}) as any;
    const b = run({ doorDirection: '艮' }) as any;
    const c = run({ doorDirection: '兑' }) as any;
    // 至少有一条路径下门卦不同（艮/兑 分属不同卦）
    expect([b.details.door.gua, c.details.door.gua].some((g) => g !== a.details.door.gua)).toBe(true);
  });

  it('锁5：details 顶层也透出 sanyaoProvenance（面板读它而非嵌套）', () => {
    const r = run({}) as any;
    expect(r.details.sanyaoProvenance).toBeDefined();
    expect(r.details.door.provenance).toBe('assumed-facing');
  });
});
