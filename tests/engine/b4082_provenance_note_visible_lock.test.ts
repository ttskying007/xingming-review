/**
 * B4082 — provenance **必须有一条"人能看到"的通道**（B4032 老问题：数据到了但没人看）
 *
 * B4080/B4081 给四个插件加了结构化 `*Provenance`，但 `grep src/components/` 显示**只有
 * `mingGuaProvenance` 有读者**（通过「宅盘速览」）。其余三个字段 0 消费者。
 *
 * 处置：给三个插件加**人类可读的 `provenanceNote`** —— 「流派详情」是通用展开
 * （`Object.entries(details)`，B3843 的 generic 面）⇒ 备注能被直接看到，零 UI 改动。
 */
import { describe, it, expect } from 'vitest';
import { ALL_PLUGINS } from '../../src/engine/fengshui/yang/index';

const run = (school: string, input: any) => {
  const p = ALL_PLUGINS.find((x) => x.school === school)!;
  return p.analyze({ sitting: '子', facing: '午', ...input } as any) as any;
};

describe('B4082 provenance 可读通道', () => {
  it('锁1：xuankong 缺入住年 → provenanceNote 存在且说明"当运起点"', () => {
    const note = run('xuankong', {}).details.provenanceNote;
    expect(typeof note).toBe('string');
    expect(note).toContain('未提供入住年');
  });

  it('锁2：xuankong 给了入住年 → 无备注（不乱报推定）', () => {
    expect(run('xuankong', { moveInYear: 2015 }).details.provenanceNote).toBeUndefined();
  });

  it('锁3：mingli 缺输入 → 备注逐项列出推定了什么', () => {
    const note = run('mingli', {}).details.provenanceNote;
    expect(note).toContain('出生年按 1990');
    expect(note).toContain('出生月按 1');
    expect(note).toContain('楼层按 5');
    expect(note).toContain('未提供性别');
  });

  it('锁4：mingli 输入齐 → 无备注', () => {
    expect(run('mingli', { ownerBirthYear: 1985, ownerBirthMonth: 6, floor: 12, gender: 'female' })
      .details.provenanceNote).toBeUndefined();
  });

  it('锁5：xuankongdagua 缺入住年 → 备注在位', () => {
    expect(run('xuankongdagua', {}).details.provenanceNote).toContain('元运按当前年份');
    expect(run('xuankongdagua', { moveInYear: 2015 }).details.provenanceNote).toBeUndefined();
  });

  it('锁6：通用展开能读到（details 是普通对象，非 class/Map）', () => {
    const d = run('xuankong', {}).details as Record<string, unknown>;
    expect(Object.getPrototypeOf(d)).toBe(Object.prototype);
    expect(Object.entries(d).some(([k]) => k === 'provenanceNote')).toBe(true);
  });
});
