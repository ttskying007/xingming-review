/**
 * B5637 —— 八字第二批（按用户裁定）+ 紫微全读审计
 *
 * 用户裁定：
 *  ① 大运/流年两套分 **俩全留**（不做统一，但必须写明是哪一套）；
 *  ② 生育评估 **不动**；
 *  ③ 八维"两次不同"继续查：AI 阐释与缓存；
 *  ④ 开始紫微全读审计（宫位/主星/四化/分数口径逐块对拍）。
 *
 * 本批实测结论：
 *  - **引擎是确定性的**：同输入连跑两次，全部数值/八维一致（差异只剩 `generatedTime` 与 `timing`）；
 *    八维 character/marriage/career/wealth/health/family/education/work 两次全等；
 *  - **紫微结构 10 盘全绿**（12 宫 / 14 主星各一次 / 四化表按 `sihuaVersion` 对拍 / 命身宫独立重算 /
 *    五行局↔起运岁 / 大限方向 / 分数范围）；
 *  - **顺手修掉一个真 bug**：铁板 `xianTianMing` 只归一 n≤0、不归一 n>12 ⇒ `wuYin[14]` undefined ⇒
 *    `[B214] 天四声流年计算失败，通道缺省`（该盘铁板流年整段静默缺失）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { auditZiweiChart, SIHUA_TABLE, expectedMingShen } from '../../scripts/lib/ziwei_invariants.mjs';
import { xianTianMing, wuYinMing } from '../../src/engine/dading/dading_tieban.ts';
import { DADING_TIEBAN_DEFAULT_TB as TB } from '../../src/engine/dading/dading_tieban_data.ts';
import { getSihuaTable } from '../../src/engine/ziwei/ziwei_stars.ts';

const runCompile = (() => {
  let mod: typeof import('../../src/engine/processor.ts') | null = null;
  return async () => (mod ??= await import('../../src/engine/processor.ts'));
})();

describe('B5637 八字确定性 / 两套分标注 / 紫微结构审计 / 铁板命数上界', () => {
  it('① 确定性：同一输入两次编译，除时间戳/耗时外逐叶相等；八维全等', async () => {
    const { compileFullReport } = await runCompile();
    const args = ['2000-01-01T12:00:00', 116.4, 39.9, {}, 'Asia/Shanghai', '女', '未婚'] as const;
    const a = compileFullReport(...(args as unknown as Parameters<typeof compileFullReport>));
    const b = compileFullReport(...(args as unknown as Parameters<typeof compileFullReport>));
    const keys = ['character', 'marriage', 'career', 'wealth', 'health', 'family', 'education', 'work'];
    for (const k of keys) {
      expect(a.comprehensiveBaziReport?.lifeAnalysis?.[k]?.score, `八维 ${k} 不稳定`).toBe(b.comprehensiveBaziReport?.lifeAnalysis?.[k]?.score);
    }
    expect(a.baziScoring?.score).toBe(b.baziScoring?.score);
    expect(a.synthesisScore).toBe(b.synthesisScore);
    expect(JSON.stringify(a.baziScoring?.dayunScores)).toBe(JSON.stringify(b.baziScoring?.dayunScores));
    // 脚本本身也是入口（可直接给运维/用户跑）
    const out = execFileSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/audit_bazi_determinism.mjs', '--json'], { encoding: 'utf8', timeout: 240_000 });
    const j = JSON.parse(out.slice(out.indexOf('{'))) as { determinismOk: boolean; diffs: unknown[] };
    expect(j.determinismOk, `确定性脚本报差异：${JSON.stringify(j.diffs)}`).toBe(true);
  }, 300_000);

  it('② 两套分都在、但各自写明是哪一套（用户裁定"俩全留"）', () => {
    const panel = fs.readFileSync('src/components/panels/BaziPanel.tsx', 'utf8');
    expect(panel).toContain('喜忌匹配分（扶抑/喜忌加权，0-100）');
    expect(panel).toContain('详批分');
    const report = fs.readFileSync('src/components/report/sections/BaziSection.tsx', 'utf8');
    expect(report).toContain('大运详批分');
    expect(report).toContain('喜忌匹配分');
    expect(report).toContain('两套算法不同、不可互推');
  });

  it('③ 紫微：结构不变量 3 盘全绿（含壬年多版本四化）', async () => {
    const { compileFullReport } = await runCompile();
    const cases: Array<[string, 'male' | 'female']> = [
      ['2000-01-01T12:00:00', 'female'],
      ['1962-04-18T14:20:00', 'female'],   // 壬年：壬干化科有"左辅/天府"两版
      ['1984-02-29T03:00:00', 'male'],
    ];
    for (const [birth, gender] of cases) {
      const r = compileFullReport(birth, 116.4, 39.9, {}, 'Asia/Shanghai', gender === 'male' ? '男' : '女', '未婚');
      const { ok, checks } = auditZiweiChart({ chart: r.ziweiChart, sihuaTableFor: getSihuaTable });
      const bad = checks.filter((c) => !c.ok);
      expect(bad, `${birth} 红项：${JSON.stringify(bad)}`).toEqual([]);
      expect(ok).toBe(true);
    }
    // 脚本 sweep 也能跑（10 盘）
    const out = execFileSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/audit_ziwei_invariants.mjs', '--sweep'], { encoding: 'utf8', timeout: 600_000 });
    expect(out).toContain('10/10');
  }, 300_000);

  it('④ 反证：故意破坏一张盘（换宫名 / 删主星 / 四化改字）⇒ 审计必红', async () => {
    const { compileFullReport } = await runCompile();
    const r = compileFullReport('2000-01-01T12:00:00', 116.4, 39.9, {}, 'Asia/Shanghai', '女', '未婚');
    const base = r.ziweiChart;

    const clone1 = { ...base, palaces: base.palaces.map((p, i) => (i === 0 ? { ...p, name: base.palaces[1].name } : p)) };
    expect(auditZiweiChart({ chart: clone1, sihuaTableFor: getSihuaTable }).ok).toBe(false);

    const clone2 = { ...base, palaces: base.palaces.map((p, i) => (i === 0 ? { ...p, mainStars: [] } : p)) };
    expect(auditZiweiChart({ chart: clone2, sihuaTableFor: getSihuaTable }).ok).toBe(false);

    const clone3 = { ...base, sihua: { ...base.sihua, ke: '天府' } };   // 北派/中州表都不是天府 ⇒ 必红
    expect(auditZiweiChart({ chart: clone3, sihuaTableFor: getSihuaTable }).ok).toBe(false);
  }, 120_000);

  it('⑤ 铁板先天命数必须落在 1..12（此前 n>12 会崩在 wuYin[14]）', () => {
    const months = ['正月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];
    const zhis = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    let count = 0;
    for (const m of months) {
      for (const z of zhis) {
        const xt = xianTianMing(m, z, TB as never);
        expect(xt.num, `${m}月${z}时 命数越界=${xt.num}`).toBeGreaterThanOrEqual(1);
        expect(xt.num).toBeLessThanOrEqual(12);
        // 越界时这里会抛 TypeError（读 undefined 的属性）
        const wy = wuYinMing(xt.num, '乙', TB as never);
        expect(['宫', '商', '角', '征', '羽']).toContain(wy.yin);
        count += 1;
      }
    }
    expect(count).toBe(144);
  });

  it('⑥ 十干四化表：三版本都在且键完整（北派/中州/钦天；差异只在个别干）', () => {
    for (const ver of ['beipai', 'zhongzhou', 'qintian'] as const) {
      const t = getSihuaTable(ver);
      expect(Object.keys(t).length, `${ver} 缺干`).toBe(10);
      for (const g of Object.keys(SIHUA_TABLE)) {
        expect(t[g]?.lu && t[g]?.quan && t[g]?.ke && t[g]?.ji, `${ver} ${g} 四化不全`).toBeTruthy();
      }
    }
    // 命宫公式独立验算（子时=0）
    expect(expectedMingShen(11, 6)).toEqual({ ming: 6, shen: 6 });
  });
});
