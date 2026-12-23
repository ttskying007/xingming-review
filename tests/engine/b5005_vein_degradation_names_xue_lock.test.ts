import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { describeVeinDegradation } from '../../src/engine/fengshui/yin/vein_contract';

/**
 * B5005 —— **分辨率降级提示必须点明"穴场/朝向也受影响"**
 *
 * 实测（B5004，同一座秦始皇陵、只改半径）：
 *   2km / DEM **30m**：`dragon 99 ｜ xue 100 ｜ facing 100 ｜ overall 87`
 *   10km / DEM **101m**：`dragon 100 ｜ xue 52 ｜ facing 70.4 ｜ overall 69`
 * ⇒ **龙脉反而更完整，塌的是穴场与朝向**。
 * 而原提示只说「龙脉走向与节点定位置信下降」——
 * 用户会读成"躯干准了、穴也准"，与实测正好相反。
 */

// 入参字段名照 `VeinDegradationInput`：有效分辨率是 `demEffectiveResolutionM`（首版写成 effRes ⇒ 恒 ok、假红）
const BASE = {
  realVeinCount: 3, hasVeinFallback: false, demSynthetic: false, demDegraded: false,
  nonStrictRetry: false, reqRes: 30, demResolution: 30, gridCap: 256, bboxSpanM: 20_000,
};

describe('B5005 分辨率降级要覆盖穴场维度', () => {
  const coarse = describeVeinDegradation({ ...BASE, demEffectiveResolutionM: 101 } as never);

  it('① 粗网格（101m）⇒ level degraded 且 causes 里两条都在（龙脉 + 穴场）', () => {
    expect(coarse.level).toBe('degraded');
    const all = coarse.causes.join(' ');
    expect(all).toContain('龙脉走向');            // 原有那条
    expect(all).toContain('穴场');                // B5005 新增
    expect(all).toContain('砂法');                // B5017：sand 81→36 是实测最大降幅，必须点名
    expect(all).toContain('此地无砂');             // 与"此处无穴"并列，防把尺度问题读成"没砂"
    expect(all).toContain('不是"此处无穴"');       // 必须排除"误读成没穴"
  });

  it('② actions 里必须有**两段式**建议（大范围定局 + 小范围精算）', () => {
    const all = coarse.actions.join(' ');
    expect(all).toContain('两段式');
    expect(all).toContain('大局');
    expect(all).toMatch(/≤\d+km/);
  });

  it('②b B5006：建议必须同时给「跨度」和「半径」，且半径 = 跨度 ÷ 2（实测 7km 半径仍拿 68m）', () => {
    const all = coarse.actions.join(' ');
    expect(all).toContain('跨度');
    expect(all).toContain('半径');
    // 30m × 256 grid ≈ 7.68km 跨度 ⇒ 半径 ≤3km
    const span = all.match(/跨度 ≤(\d+)km/);
    const radius = all.match(/半径(?:缩到)?\s*≤(\d+)km/g) ?? [];
    expect(span, '缺"跨度 ≤Nkm"').toBeTruthy();
    expect(radius.length, '缺"半径 ≤Nkm"（两处：缩小范围 + 两段式）').toBeGreaterThanOrEqual(2);
    const spanKm = Number(span![1]);
    const r1 = Number(radius[0].match(/\d+/)![0]);
    expect(spanKm).toBeGreaterThanOrEqual(7);
    expect(spanKm).toBeLessThanOrEqual(8);
    expect(r1).toBe(Math.max(1, Math.floor(spanKm / 2))); // 半径是跨度的一半（取整）
  });

  it('③ 反证：精细网格（30m）时**不许**出现这两条提示（否则正常地块被误报）', () => {
    const fine = describeVeinDegradation({ ...BASE, demEffectiveResolutionM: 30 } as never);
    expect(fine.level).toBe('ok');
    expect(fine.causes.join(' ')).not.toContain('穴场');
    expect(fine.actions.join(' ')).not.toContain('两段式');
  });

  it('④ 反证（文案不许凭空出现）：源码里两段式只在"分辨率不足"分支内赋值', () => {
    const s = fs.readFileSync('src/engine/fengshui/yin/vein_contract.ts', 'utf8');
    expect(s).toContain('let twoStageAction: string | null = null;');
    expect(s).toContain('if (twoStageAction) actions.push(twoStageAction);');
    // 不许出现"块内 const + 块外 typeof"的写法（B5005 首版就这样报 TS1128）
    expect(s).not.toContain('typeof __twoStage');
  });
});
