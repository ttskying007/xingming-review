/**
 * B938 永久测试：阳宅流派「推算参数」通用显示（用户指令③·风水优先）
 *
 * 背景：22 流派合参（SchoolResult.details 为无类型袋）中，此前仅 yanggong
 * （facingResult）/xingfa（fourSymbols）两处被**定向渲染**（B812），其余派别
 * （河洛/新三合/三合/形法/命理风水/蒋玄空/玄空大卦/峦头…）已算出的 details 参数
 * 在 UI 全部不可见 → SchoolCard 新增通用「推算参数（N）」展开区（数组截 6 项、
 * 对象展一层），一次覆盖全部门派（含未来新增派别）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { analyzeYangHouse } from '../../src/engine/fengshui/yang/index.ts';

function read(p: string): string {
  return readFileSync(resolve(import.meta.dirname, '../../', p), 'utf-8');
}

describe('B938 阳宅通用 details 渲染接线', () => {
  const src = read('src/components/fengshui/SchoolsDetailSection.tsx');

  it('SchoolCard 定义并渲染通用 details 行', () => {
    expect(src).toContain('function formatDetailRows');
    expect(src).toContain('function formatDetailValue');
    expect(src).toContain('推算参数（{detailRows.length}）');
    expect(src).toMatch(/detailRows\.map/);
  });

  it('格式化器覆盖标量/数组/对象/布尔（不因奇形值崩溃或空白）', () => {
    // 静态检查四个分支：布尔「是/否」、数组截断、对象展一层、数字取整
    expect(src).toContain("v ? '是' : '否'");
    expect(src).toMatch(/Array\.isArray\(v\)/);
    expect(src).toMatch(/parts\.slice\(0, 6\)/);
    expect(src).toContain('Number.isInteger(v)');
  });

  it('保留 B812 定向渲染（yanggong 向法 / xingfa 四兽）不被通用块取代', () => {
    expect(src).toContain('向法判定');
    expect(src).toContain('四兽得分');
  });
});

describe('B938 引擎侧证据：此前不可见的 details 键确为真实产出', () => {
  it('多种坐向下，各派 details 键均实际产出（即通用渲染的对象）', () => {
    const produced = new Set<string>();
    const schools: string[] = [];
    for (const [sitting, facing] of [['子', '午'], ['卯', '酉'], ['乾', '巽']] as const) {
      const report = analyzeYangHouse({ sitting, facing, moveInYear: 2024 });
      for (const r of report.results ?? []) {
        schools.push(r.school);
        for (const k of Object.keys((r.details ?? {}) as Record<string, unknown>)) produced.add(k);
      }
    }
    // 22 流派插件体系确实产出多派结果
    expect(new Set(schools).size).toBeGreaterThanOrEqual(10);
    // 此前零消费的键（B938 审计清单）确在真实产出中 → 通用渲染可见
    for (const k of [
      'ninePalaces', 'overallHarmony',            // 河洛
      'bureau', 'twelveStages', 'huangquan',      // 新三合 / 三合
      'totalMatched', 'auspiciousCount',          // 形法
      'ownerWuxing', 'usedBaziEngine',            // 命理风水
      'yiGuaChunQing', 'sittingYinyang',          // 蒋玄空
      'currentPeriod',                            // 玄空大卦
      'buildingShape',                            // 峦头
    ]) {
      expect(produced.has(k), `details.${k} 未见产出（审计清单失准？）`).toBe(true);
    }
  });
});
