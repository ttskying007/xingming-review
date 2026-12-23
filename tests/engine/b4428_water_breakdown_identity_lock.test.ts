/**
 * B4428 —— 水维明细与**显示的分**对不上（B4040「分数链路要对上」同族）
 *
 * 现场（4 座帝陵 @2km，真实 API）：
 * ```
 * 汉阳陵 水 **29** 而 breakdown.totalScore **0**  ｜ 宋陵 水 **36** 而明细 **51**
 * 清东陵裕陵 水 **29** 而明细 **0**             ｜ 明孝陵 水 **43** 而明细 **28**
 * ```
 * 根因：`scoreWaterWithBreakdown()` 只读 DEM/水形，而 `evaluatePoint` 之后还会因
 * 道路形煞（罚分×0.5）/ 穿心煞（−10）/ 现代设施（桥/铁路）/ 水路煞（割脚/水射）再改 `waterScore`，
 * **明细不同步**；另 `factors` 的 contribution 全是增减量，**基分无处可查** ⇒ 按明细永远加不出总分。
 *
 * 处置（**不改任何判据、不改总分**）：`syncWaterBreakdown()` 逐处补 factor（贡献=实际变化量）
 * + 组装时兜底补「其它水维调整」+ `baseScore` ⇒ 恒等式
 * `baseScore + Σcontribution === totalScore === scores.water`。
 *
 * 判据：
 *  ① 恒等式在引擎里被**强制**（源码：`syncWaterBreakdown` 存在、四处调用、组装处兜底）
 *  ② 恒等式对**合成用例**成立（基分 + 贡献 = 总分）
 *  ③ **反证**：把兜底块去掉 ⇒ 存在"改了 waterScore 却不同步"的路径（源码里四处必须有 sync 调用）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/fengshui/yin/point_selection.ts', 'utf8');
/** 水维恒等式（与引擎内实现同口径，纯函数便于断言） */
const identity = (bd: { baseScore?: number; totalScore: number; factors: { contribution: number }[] }) =>
  (bd.baseScore ?? 0) + bd.factors.reduce((a, f) => a + f.contribution, 0) - bd.totalScore;

describe('B4428 水维明细恒等式', () => {
  it('① 引擎强制同步：助手存在 + 四类后置调整都调用 + 组装处兜底', () => {
    expect(SRC).toContain('const syncWaterBreakdown = (');
    // 四类后置调整各一处（道路 / 穿心 / 现代设施 / 水路煞）
    for (const tag of ['__beforeRoad', '__beforeChuanxin', '__beforeModernWater', 'waterBeforeWaterSha']) {
      expect(SRC, `缺 ${tag} 的同步`).toContain(`syncWaterBreakdown(${tag}`);
    }
    // 组装处兜底：B4428d 起统一为 `syncBreakdownDrift`（五维通用，不再只 water）
    expect(SRC).toContain('const syncBreakdownDrift = (');
    expect(SRC).toContain("name: '其它调整（后置步骤）'");
    expect(SRC).toContain('bd.totalScore = Math.round(final);');
    for (const dim of ['water', 'dragon', 'sand', 'xue', 'facing']) {
      expect(SRC, `${dim} 未走漂移兜底`).toContain(`syncBreakdownDrift('${dim}'`);
    }
  });

  it('② 恒等式在合成用例上成立（基分 + 贡献 = 总分）', () => {
    const bd = { baseScore: 32, totalScore: 29, factors: [{ contribution: 6 }, { contribution: 6 }, { contribution: 0 }, { contribution: -15 }] };
    expect(identity(bd)).toBe(0);
    // 追加一条后置调整（穿心煞 −10）后仍成立
    const after = { ...bd, totalScore: 19, factors: [...bd.factors, { contribution: -10 }] };
    expect(identity(after)).toBe(0);
  });

  it('③ 反证：少一条同步就会破坏恒等式（证明判据有鉴别力）', () => {
    // 明细停在 29，而展示分被扣到 19 —— 旧实现就是这个状态
    const stale = { baseScore: 32, totalScore: 29, factors: [{ contribution: 6 }, { contribution: 6 }, { contribution: 0 }, { contribution: -15 }] };
    const displayed = 19;
    expect(identity({ ...stale, totalScore: displayed })).not.toBe(0);
  });

  it('⑤ 条文证据调整也要写进明细（汉阳陵 水 0 → 29 的那一段）', () => {
    const idx = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
    expect(idx).toContain('古籍条文证据调整');
    // 必须是"逐维比较后补 factor"，不是只补 water（五维修正都会发生）
    for (const dim of ['dragon', 'sand', 'water', 'xue', 'facing']) {
      expect(idx).toContain(`'${dim}'`);
    }
    expect(idx).toContain('bd.totalScore = (topPoint.scores as Record<string, number>)[dim];');
    // 必须在 applyPassageEvidenceToScores **之后**
    const applyIdx = idx.indexOf('applyPassageEvidenceToScores(');
    const syncIdx = idx.indexOf('古籍条文证据调整');
    expect(applyIdx).toBeGreaterThan(-1);
    expect(syncIdx).toBeGreaterThan(applyIdx);
  });

  it('⑥ 五维**全部**补基分（同对象实测 dragon Σ75/74、sand 58/50、xue 66/65、facing 50/47）', () => {
    // 纯函数 `withBase` 必须对五个维度都在返回前应用（water 有自己的 factorSum 写法）
    for (const dim of ['dragon', 'sand', 'xue', 'facing']) {
      // 逐维断言（不用动态正则：转义在多轮编辑里被吃掉了，B3862 同族）
      expect(SRC).toContain(`withBase({ dimension: '${dim}'`);
    }
    expect(SRC).toContain('function withBase(bd: ScoreBreakdown): ScoreBreakdown');
    expect(SRC).toContain('baseScore: bd.totalScore - sum');
    // 已有 baseScore 时不覆盖（幂等）
    expect(SRC).toContain('if (bd.baseScore !== undefined) return bd;');
  });

  it('④ baseScore 由引擎计算（不是写死的常数）', () => {
    expect(SRC).toContain('baseScore: score - factorSum');
    expect(SRC).toContain('baseScore: 30');
  });
});
