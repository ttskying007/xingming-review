import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4857 —— 5 个"已被替代/物理量不同"的导出标 `@unwired`：**真零引用 7 → 2**
 *
 * 本批的共同特征是：**它们都不是"没做完的功能"，而是"有更合适的替代品"**
 * （与 B4852 的"重复实现"、B4853 的"空壳"同族，但替代关系各不相同）：
 *
 * | 导出 | 替代者 | 关键理由 |
 * |---|---|---|
 * | `selectBestXuePointsSoft` | `selectBestXuePoints(..., mode)` | 一行别名，注释自己写着"供演示对比使用" |
 * | `simulateLightEnvironment` | `digital_twin_engine.setLightField` | **物理量不同**：人工光源辐射度 ≠ 四面窗自然光 |
 * | `simulateWindEnvironment` | `qi_flow_physics` + `qi_flow_worker` | 气流主链已是另一套引擎 |
 * | `recognizeFloorPlan` | `recognizeFloorPlanAsync`（Worker + AI 混合） | 旧主线程整体入口，依赖 DOM，Worker 不可复用 |
 * | `rectifyHandDrawn` | 无（无 UI 入口） | 与面板"手绘风"渲染风格**不是同一件事** |
 *
 * 剩余 **2 个**（`delineateMountainRange` / `generateLimitReport`）确是**新能力**，需产品拍板。
 */

const TARGETS: Array<[string, string]> = [
  ['src/engine/fengshui/yin/point_selection.ts', 'selectBestXuePointsSoft'],
  ['src/engine/fengshui/yang/light_radiosity.ts', 'simulateLightEnvironment'],
  ['src/engine/fengshui/yang/wind_simulation.ts', 'simulateWindEnvironment'],
  ['src/engine/fengshui/yang/floorplan_recognition.ts', 'recognizeFloorPlan'],
  ['src/engine/fengshui/yang/floorplan_recognition.ts', 'rectifyHandDrawn'],
];

describe('B4857 五个"已被替代"的导出标 @unwired', () => {
  it('① 5 个都标了 `@unwired（B4857）`（下标比较）', () => {
    for (const [file, fn] of TARGETS) {
      const src = fs.readFileSync(file, 'utf8');
      const markIdx = src.lastIndexOf('@unwired 已知未接线（B4857）');
      expect(markIdx, `${fn} 缺标记（${file}）`).toBeGreaterThan(-1);
      const exportIdx = Math.max(
        src.indexOf(`export function ${fn}`),
        src.indexOf(`export async function ${fn}`),
      );
      expect(exportIdx, `${fn} 缺 export`).toBeGreaterThan(-1);
      expect(exportIdx - markIdx, `${fn} 标记不在 docblock 里`).toBeLessThan(1600);
    }
  });

  it('② **反证**：每个替代者都真实存在（否则"已被替代"是编的）', () => {
    const cases: Array<[string, string]> = [
      ['src/engine/fengshui/yin/point_selection.ts', 'export function selectBestXuePoints('],
      ['src/engine/fengshui/yang/digital_twin_engine.ts', 'setLightField(data: LightFieldData)'],
      ['src/engine/fengshui/yang/qi_flow_physics.ts', 'export'],
      ['src/engine/fengshui/yang/floorplan_worker_client.ts', 'export async function recognizeFloorPlanAsync'],
      ['src/engine/fengshui/yang/floorplan_worker_client.ts', 'function recognizeFloorPlanLegacy'],
    ];
    for (const [f, needle] of cases) expect(fs.readFileSync(f, 'utf8'), `${f} 缺 ${needle}`).toContain(needle);
  });

  it('③ **反证**：`selectBestXuePointsSoft` 只是 soft 模式的一行别名（不是独立算法）', () => {
    const src = fs.readFileSync('src/engine/fengshui/yin/point_selection.ts', 'utf8');
    const idx = src.indexOf('export function selectBestXuePointsSoft');
    const body = src.slice(idx, idx + 260);
    expect(body).toContain("selectBestXuePoints(candidates, topN, 'soft')");
    // 反证：它体内不许出现算法细节（循环/阈值）
    expect(body).not.toContain('for (');
    expect(body).not.toContain('if (');
  });

  it('④ **反证**：光/风两个"物理量不同"有据可查', () => {
    const light = fs.readFileSync('src/engine/fengshui/yang/light_radiosity.ts', 'utf8');
    expect(light).toContain('辐射度');   // 人工光模型
    const twin = fs.readFileSync('src/engine/fengshui/yang/digital_twin_engine.ts', 'utf8');
    expect(twin).toContain('窗户');      // 消费方期望的是自然光
    // 风：主链是另一套
    expect(fs.existsSync('src/engine/fengshui/yang/qi_flow_physics.ts')).toBe(true);
    expect(fs.existsSync('src/engine/fengshui/yang/qi_flow_worker.ts')).toBe(true);
  });

  it('⑤ **里程碑**：真零引用 = 0（B4858 接线 + B4859 剥注释修正）', () => {
    const { execFileSync } = require('node:child_process') as typeof import('node:child_process');
    const out = execFileSync(process.execPath, ['scripts/audit_unused_exports.mjs', '--json'], {
      encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
      env: { ...process.env, UNUSED_EXPORT_FILE: require('node:path').join(require('node:os').tmpdir(), `b4857_${process.pid}.json`) },
    });
    const j = JSON.parse(out.slice(out.indexOf('{')));
    /**
     * B4858：`delineateMountainRange` 已接线（星峰"山体范围"）⇒ 剩 `generateLimitReport`。
     * B4859：`generateLimitReport` 也标了 `@unwired`（ASCII 文本版无展示位），
     * 同时**审计脚本改剥注释**（原先把注释里的 `xxx(` 也算调用）⇒ 真零引用 **= 0**。
     */
    expect(j.unused).toBeLessThanOrEqual(0);
    const names = (j.unusedList as string[]).map((s) => s.split(' @ ')[0]);
    expect(names).toEqual([]);
  });
});
