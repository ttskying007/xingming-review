/**
 * B4460 —— 半截报告把 `/api/verify` + `/api/diagnose` 打崩（`reading 'join' of undefined`）
 *
 * 取证（2026-11-16 `server_errors-2026-11-16.jsonl`，30 条全来自这两条路由）：
 * ```
 * Verification Error: TypeError: Cannot read properties of undefined (reading 'join')
 *   at serializeBazi (dist/server.cjs) ← buildVerificationPrompt
 * Diagnosis Error:    同上（buildDiagnosisPrompt）
 * req = { path: 'POST /api/verify', probe: true, probeName: 'b4397-mutation' }
 * ```
 * 触发输入：`{ baziScoring: { ok: 1 } }` —— **结构上"有八字体系"、内部缺 `xiElements` 数组**。
 * B4403 给交叉验证加了 `safeCheck`、B4404 把"空 report"拦成 400，但这条**中间地带**没兜住，
 * 而它正是"只跑了部分体系"的正常形态。
 *
 * 判据：
 *  ① 每个体系"有键但内部空"都能出提示词（不抛）；
 *  ② 正常数据仍照常渲染（反证：不许把所有字段都变成空）；
 *  ③ `conflicts` 缺 `systems/descriptions/severity` 也不抛；
 *  ④ 源码不许再出现裸 `.xiElements.join(` / `?.mainStars.join(`（守卫不许被回退）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildVerificationPrompt, buildDiagnosisPrompt } from '../../src/engine/ai_verification/ai_verification_prompt';
import type { FullXMSYReport } from '../../src/engine/types';

const SRC = fs.readFileSync('src/engine/ai_verification/ai_verification_prompt.ts', 'utf8');
const partial = (o: Record<string, unknown>) => o as unknown as FullXMSYReport;
const noCross: never[] = [];

describe('B4460 半截报告不许打崩验证/诊断', () => {
  it('① 各体系"有键、内部空"都能出提示词', () => {
    const cases: Array<Record<string, unknown>> = [
      { baziScoring: { ok: 1 } },
      { baziScoring: {} },
      { ziweiChart: { palaces: [{ name: '命宫' }, { name: '官禄' }] } },
      { ziweiChart: {} },
      { tiebanResult: {} },
      { shaoziResult: {} },
      { huangjiResult: {} },
    ];
    for (const c of cases) {
      const r = partial(c);
      expect(() => buildVerificationPrompt(r, noCross), JSON.stringify(c)).not.toThrow();
      expect(() => buildDiagnosisPrompt(r, []), JSON.stringify(c)).not.toThrow();
    }
    // 缺数组时不再打印 undefined，而是落成"空宫 / 无（中和局）"
    const txt = buildVerificationPrompt(partial({ baziScoring: {} }), noCross);
    expect(txt).toContain('无（中和局）');
    const zw = buildVerificationPrompt(partial({ ziweiChart: { palaces: [{ name: '命宫' }] } }), noCross);
    expect(zw).toContain('空宫');
  });

  it('② 正常数据照常渲染（守卫不许把值吃掉）', () => {
    const ok = partial({
      baziScoring: { xiElements: ['木', '火'], jiElements: ['金'], wangshuaiLevel: '身强', score: 66 },
      ziweiChart: { mingGong: 0, palaces: [{ name: '命宫', dizhi: '子', mainStars: ['紫微'], brightness: '庙' }] },
    });
    const txt = buildVerificationPrompt(ok, noCross);
    expect(txt).toContain('木、火');
    expect(txt).toContain('紫微');
    expect(txt).toContain('身强');
  });

  it('③ conflicts 缺字段也不抛（诊断路径）', () => {
    const conflicts = [{ aspect: '八字', possibleCause: 'x' }] as never;
    expect(() => buildDiagnosisPrompt(partial({ baziScoring: {} }), conflicts)).not.toThrow();
  });

  it('④ 反证：源码不许再出现裸 join（守卫必须用 joinList）', () => {
    expect(SRC).toContain('function joinList(');
    expect(SRC).not.toContain('bazi.xiElements.join(');
    expect(SRC).not.toContain('bazi.jiElements.join(');
    expect(SRC).not.toMatch(/mingPalace\?\.mainStars\.join\(/);
    expect(SRC).not.toMatch(/careerPalace\?\.mainStars\.join\(/);
    // joinList 必须真被用上（不只是定义）
    expect(SRC.match(/joinList\(/g)?.length ?? 0).toBeGreaterThanOrEqual(6);
  });
});
