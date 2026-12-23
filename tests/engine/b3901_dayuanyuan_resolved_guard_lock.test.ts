/**
 * B3901 — 大三元：**坐山不认识时不许排出"先天后天同位 +15"**
 *
 * 旧代码三级兜底：`MOUNTAIN_TO_GUA[sitting] || '坎'` → `HOUTIAN_POSITION[sitGua] || '北'`
 * → `… || sitGua`，再拿结果去比「先后天同位」「体生用」等关系并加分；
 * 同一函数附近还有 `MOUNTAIN_WUXING[sitting] || '水'`（凭空判 ±10 生克）。
 * 也就是说：**一个拼错的坐山名，会得到一套像模像样的评分与吉凶文案。**
 *
 * 本批同时删掉本文件里**第 4 份** 24 山→卦复制表（B3858 收口时漏网），统一走 `fengshui/constants.ts`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { dayuanyuanPlugin } from '../../src/engine/fengshui/yang/dayuanyuan.ts';

const SRC = fs.readFileSync('src/engine/fengshui/yang/dayuanyuan.ts', 'utf8');

function run(sitting: string, facing: string) {
  return dayuanyuanPlugin.analyze({ sitting, facing, moveInYear: 2024 } as never) as unknown as {
    score: number;
    details: Record<string, Record<string, unknown>>;
  };
}

describe('B3901 大三元缺数据不产生结论', () => {
  it('锁1：非法坐山 ⇒ 先天后天「无法判定」且不计分（不是"先后天同位 +15"）', () => {
    const r = run('不存在山', '子');
    const xt = r.details.xiantian as { relation: string; score: number; resolved: boolean };
    expect(xt.resolved).toBe(false);
    expect(xt.score).toBe(0);
    expect(xt.relation).toContain('无法判定');
    expect(JSON.stringify(r)).not.toContain('先后天同位');
  });

  it('锁2：合法坐山仍然算（子山午向：先天后天有解析结果）', () => {
    const r = run('子', '午');
    expect((r.details.xiantian as { resolved: boolean }).resolved).toBe(true);
  });

  it('锁2b：入口默认值留痕（没给坐向时 details.inputDefaults 必须出现）', () => {
    const r = dayuanyuanPlugin.analyze({ moveInYear: 2024 } as never) as unknown as {
      details: Record<string, Record<string, unknown>>;
    };
    const d = r.details.inputDefaults as { sitting: string | null; facing: string | null; note: string };
    expect(d.sitting).toBe('子');
    expect(d.facing).toBe('午');
    expect(d.note).toContain('默认值');
  });

  it('锁3：源码里没有三级兜底与 `|| \'水\'`，且不再自带复制表', () => {
    expect(SRC.includes("MOUNTAIN_TO_GUA[sitting] || '坎'")).toBe(false);
    expect(SRC.includes("HOUTIAN_POSITION[sitGua] || '北'")).toBe(false);
    expect(SRC.includes("MOUNTAIN_WUXING[sitting] || '水'")).toBe(false);
    // 复制表已删：本文件不应再定义 MOUNTAIN_TO_GUA
    expect(/const\s+MOUNTAIN_TO_GUA\s*:/.test(SRC)).toBe(false);
    expect(SRC).toContain("from '../constants'");
    // 未解析时必须留一条可读说明（不是静默少一条）
    expect(SRC).toContain('本条不计分');
  });
});
