/**
 * B950 永久测试：七政四余 宿度体系（mansionSystem）配置一致性修复
 *
 * 审计（B949 方法学平移至七政侧）：
 *   项目支持 **5 套宿度体系**（`MANSION_CONFIG`: CLASSICAL_LIMIT / MODERN_ECLIPTIC /
 *   CHINESE_EQUATORIAL / GUOLAO_SONG / SHOUSHI），各体系**宿界与跨度不同**
 *   （总跨度 360 / 360 / 360 / **359.50** / **365.25**；抽样 72 个弧位中 **38 个**的宿位判定不一致）。
 *   但以下四处**硬编码** `MANSION_CONFIG.CLASSICAL_LIMIT` → 非默认体系用户得到**错宿**：
 *     ① `monthly_trigger_engine.ts` 流月太阴宿度查表
 *     ② `processor.ts#testMoonBoundary` 太阴宿界敏感度（同文件 :384 本已用 `config.mansionSystem`，不一致）
 *     ③ `processor_natal.ts#checkStarState` 殿宿「明/半」判定（已加 `mansionSystem` 可选参并贯通调用点）
 *     ④ `qizheng/qizheng_monthly_transit.ts` 模块级 `MANSION_LIST` —— 经查为**未被任何代码引用的死常量**（已删）
 *
 * 修复：三处查表改为 `MANSION_CONFIG[chart.mansionSystem ?? 'CLASSICAL_LIMIT'] ?? CLASSICAL_LIMIT`；
 * `checkStarState` 增末位可选参（缺省 CLASSICAL_LIMIT，保持向后兼容）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { MANSION_CONFIG } from '../../src/engine/mansion_config.ts';
import { checkStarState } from '../../src/engine/processor_natal.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

describe('B950 宿度体系差异事实（硬编码为何有害）', () => {
  it('五套体系均在册且宿数一致（各有差异跨度与宿界）', () => {
    const systems = Object.keys(MANSION_CONFIG);
    expect(systems).toEqual([
      'CLASSICAL_LIMIT', 'MODERN_ECLIPTIC', 'CHINESE_EQUATORIAL', 'GUOLAO_SONG', 'SHOUSHI',
    ]);
    for (const sys of systems) {
      expect(MANSION_CONFIG[sys as keyof typeof MANSION_CONFIG].length, `${sys} 宿数`).toBe(28);
    }
  });

  it('体系间宿位判定确有分歧（抽样统计：≥30 个弧位不同宿）', () => {
    const pick = (sys: string, arc: number) =>
      MANSION_CONFIG[sys as keyof typeof MANSION_CONFIG]
        .find((m) => arc >= m.startArc && arc < m.startArc + m.spanArc)?.name;
    let diffs = 0;
    for (let a = 0; a < 360; a += 5) {
      const set = new Set([
        pick('CLASSICAL_LIMIT', a), pick('MODERN_ECLIPTIC', a), pick('SHOUSHI', a),
      ]);
      if (set.size > 1) diffs++;
    }
    expect(diffs).toBeGreaterThanOrEqual(30);
  });
});

describe('B950 配置一致性修复（源码锁）', () => {
  it('① 流月触发：按 chart.mansionSystem 取表', () => {
    const s = read('src/engine/monthly_trigger_engine.ts');
    expect(s).toContain("MANSION_CONFIG[chart.mansionSystem ?? 'CLASSICAL_LIMIT']");
    expect(s).not.toMatch(/MANSION_CONFIG\.CLASSICAL_LIMIT\.find\(/);
  });

  it('② testMoonBoundary：按 chart.mansionSystem 取表', () => {
    const s = read('src/engine/processor.ts');
    expect(s).toContain("const mansionList = MANSION_CONFIG[chart.mansionSystem ?? 'CLASSICAL_LIMIT']");
  });

  it('③ checkStarState：新增 mansionSystem 形参并贯通调用点', () => {
    const s = read('src/engine/processor_natal.ts');
    expect(s).toContain('mansionSystem?: string,');
    expect(s).toContain("mansionSystem ?? 'CLASSICAL_LIMIT'");
    expect(s).toContain('activeConfig.mansionSystem'); // 调用点透传
  });

  it('④ 死常量 MANSION_LIST 已删且无残留导入', () => {
    const s = read('src/engine/qizheng/qizheng_monthly_transit.ts');
    expect(s).not.toContain('MANSION_LIST');
    expect(s).not.toContain('MANSION_CONFIG');
  });
});

describe('B950 checkStarState 行为：宿度体系影响殿宿判定', () => {
  it('存在经度使不同体系给出不同「明/半」结果（体系差异已真实作用）', () => {
    const stars = ['木星', '火星', '土星', '金星', '水星', '紫气', '月孛', '罗睺', '计都'];
    const jd = 2460000.5;
    let found: string | null = null;
    for (const star of stars) {
      for (let arc = 0; arc < 360; arc += 1) {
        const a = checkStarState(star, arc, true, '命宫', 'x', jd, 'CLASSICAL_LIMIT');
        const b = checkStarState(star, arc, true, '命宫', 'x', jd, 'MODERN_ECLIPTIC');
        if (a !== b) { found = `${star}@${arc}° 古典=${a} 现代=${b}`; break; }
      }
      if (found) break;
    }
    expect(found, '未找到体系差异用例（若宿度体系已合并则本测试需复核）').toBeTruthy();
  });

  it('缺省参数向后兼容（不传 mansionSystem 结果 = 传 CLASSICAL_LIMIT）', () => {
    const jd = 2460000.5;
    for (const arc of [0, 37, 123, 250, 359]) {
      expect(checkStarState('木星', arc, true, '命宫', 'x', jd)).toBe(
        checkStarState('木星', arc, true, '命宫', 'x', jd, 'CLASSICAL_LIMIT'),
      );
    }
  });
});
