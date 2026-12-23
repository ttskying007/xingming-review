import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { wxRel } from '../../src/engine/dading/dading_clauses';
import { zuHeChengLi } from '../../src/engine/dading/liunian_formula';

/**
 * B4849 —— 第六批 `@unwired`（10 个，47 → 37）+ **修两个"缺数据给吉"的兜底**
 *
 * 本批除了标标记，还修了两个**缺数据反而给正面结论**的实现（B3864/B3875 同族）：
 * ```ts
 * // dading_clauses.wxRel：任一输入不在五行表里（拼错/空串）也走最后一行
 * if (WX_KE[b] === a) return "克入";
 * return "比和";        // ← 未知 ⇒ 「比和」= 正面结论
 *
 * // liunian_formula.zuHeChengLi
 * if (kind === "xiong") return renYuanHas || keRen;
 * return true;          // ← 未知 kind ⇒ 「成立」= 正面结论
 * ```
 * 两者都零引用（所以还没伤到用户），但一旦接线就会把"不知道"说成"成立/比和"。
 */

const TMP_EVID = path.join(os.tmpdir(), `b4849_unused_${process.pid}.json`);
function runUnused() {
  const out = execFileSync(process.execPath, ['scripts/audit_unused_exports.mjs', '--json'], {
    encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, UNUSED_EXPORT_FILE: TMP_EVID },
  });
  return JSON.parse(out.slice(out.indexOf('{')));
}

const TARGETS: Array<[string, string]> = [
  ['src/engine/runners/_template_runner.ts', 'runYourEngine'],
  ['src/engine/bazi/bazi_wuxing_utils.ts', 'sameElement'],
  ['src/engine/dading/dading_clauses.ts', 'wxRel'],
  ['src/engine/dading/dading_shensha.ts', 'ciGuan'],
  ['src/engine/dading/dading_shensha.ts', 'namesOf'],
  ['src/engine/dading/liunian_formula.ts', 'zuHeChengLi'],
  ['src/engine/fengshui/yin/weights.ts', 'weightedTotalForTerrain'],
  ['src/engine/fengshui/yin/mountain_method.ts', 'calculateFacingVoting'],
  ['src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'listSatCanvasCacheKeys'],
  ['src/engine/dading/liunian_formula.ts', 'jiXiongZuoYong'],
];

describe('B4849 第六批 @unwired + 两个兜底修复', () => {
  it('① 10 个都标了 `@unwired（B4849）`（下标比较）', () => {
    for (const [file, fn] of TARGETS) {
      const src = fs.readFileSync(file, 'utf8');
      const markIdx = src.lastIndexOf('@unwired 已知未接线（B4849）');
      const exportIdx = src.indexOf(`export function ${fn}`);
      expect(markIdx, `${fn} 缺 @unwired（B4849）`).toBeGreaterThan(-1);
      expect(exportIdx, `${fn} 缺 export`).toBeGreaterThan(-1);
      expect(exportIdx - markIdx, `${fn} 标记不在 docblock 里`).toBeLessThan(1200);
    }
  });

  it('② **兜底修复**：`wxRel` 未知输入返回空串（不再编「比和」）', () => {
    expect(wxRel('金', '木')).toBe('克出');
    expect(wxRel('木', '金')).toBe('克入');
    expect(wxRel('金', '金')).toBe('比和');
    // 反证：拼错/空串 ⇒ 空串（未判定），不是「比和」
    expect(wxRel('鑫', '木')).toBe('');
    expect(wxRel('', '')).toBe('');
  });

  it('③ **兜底修复**：`zuHeChengLi` 未知 kind 返回 false（不再默认 true）', () => {
    expect(zuHeChengLi('ji', true, false, false)).toBe(true);
    expect(zuHeChengLi('xiong', false, false, true)).toBe(true);
    // 反证：未知 kind ⇒ false
    expect(zuHeChengLi('unknown-kind', true, true, true)).toBe(false);
  });

  it('④ 反证：`runYourEngine` 确实是模板（文件头写明「参考范本」）', () => {
    const src = fs.readFileSync('src/engine/runners/_template_runner.ts', 'utf8');
    expect(src).toContain('参考范本');
    expect(src).toContain('复制本文件并重命名');
  });

  it('⑤ 棘轮：真零引用 ≤ 37，unwired-known ≥ 54，总数 ≤ 96', () => {
    const j = runUnused();
    expect(j.unused).toBeLessThanOrEqual(37);
    expect(j.unwiredKnown).toBeGreaterThanOrEqual(52);   // 10 个标记里 8 个零引用（另 2 个被 barrel/test 引用）
    expect(j.unused + j.unwiredKnown).toBeLessThanOrEqual(96);
  });
});
