/**
 * B1526 永久锁：覆盖第六十二波——同构生成条文幽灵 rule 批量撤除（64 条，C 档）。
 *
 * - genHetuLuoshu.ts 整文件 61 条（河图/洛书数理 token：hetu_* 与 luoshu_*，引擎无观测路径，
 *   同构程序生成错误挂载的机械化修正）：撤 rule，条文文本保留供检索。
 * - genFacingA.ts GEN_FACINGA_009 空亡线 / GEN_FACINGA_030 七星打劫：理气玄空无 token。
 * - shenshi_xuankong.ts SSXK_033 反背尖射：registry 无尖射砂 token（多行 rule 格式撤除）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

describe('B1526 覆盖第六十二波（同构幽灵 rule 批量撤除）', () => {
  it('genHetuLuoshu 全文件无 rule（61 条数理幽灵撤除），条文保留', () => {
    expect(read('src/engine/fengshui/passages/generated/genHetuLuoshu.ts').includes('rule: {')).toBe(false);
    for (const id of ['GEN_HETULUOSHU_001', 'GEN_HETULUOSHU_026', 'GEN_HETULUOSHU_040']) {
      const p = getAllPassages().find((x) => x.id === id);
      expect(p).toBeDefined();
      expect(p!.rule).toBeUndefined();
    }
  });

  it('GEN_FACINGA_009/030 与 SSXK_033 rule 撤除、条文保留', () => {
    for (const id of ['GEN_FACINGA_009', 'GEN_FACINGA_030', 'SSXK_033']) {
      const p = getAllPassages().find((x) => x.id === id);
      expect(p).toBeDefined();
      expect(p!.rule).toBeUndefined();
    }
  });

  it('幽灵 token 不回潮（本波代表）', () => {
    expect(read('src/engine/fengshui/passages/generated/genHetuLuoshu.ts').includes("'hetu_1_6'")).toBe(false);
    expect(read('src/engine/fengshui/passages/generated/genFacingA.ts').includes("'void_line_facing'")).toBe(false);
    expect(read('src/engine/fengshui/passages/generated/genFacingA.ts').includes("'seven_star_robbery'")).toBe(false);
    expect(read('src/engine/fengshui/passages/shenshi_xuankong.ts').includes("'pointed_shooting'")).toBe(false);
  });
});
