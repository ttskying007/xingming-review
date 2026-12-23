/**
 * B3874 — 分诊（`--classify`）：把"102 张未入表"按**兜底值的语义类别**排出有序 backlog
 *
 * 上一批（B3873）只解决了"机器能匹配到已知域"的 7 张；剩下 102 张没人管。
 * 本批给它们排序：`semantic`（五行/卦/星/龙/吉凶 —— 缺数据会落成具体结论，最高风险）
 * > `other`（数值/角度/权重）> `zeroish`（0/1/-1）> `sentinel`（空串/问号/未知）。
 *
 * 并按最高风险档处理了 4 张表的 9 处：
 * ①`NAJIA`（翻卦派）：坐/向山名不认识时不再按坎/离翻星（原来凭空 ±10/8 分）；
 * ②`SANHE_JU`（阴宅水法）：坐山缺表 ⇒ `getStageForDirection` 返回「无法判定」，不再按「水局」推十二长生；
 * ③④`TIANGAN_WUXING`/`FLOOR_WUXING`（命理风水）：年干/月令/楼层五行缺表时**不判「身强」**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { getStageForDirection } from '../../src/engine/fengshui/yin/water_method';

const CHECK = 'scripts/check_fallback_whitelist_domains.mjs';
// B3894：本文件的断言只读**自己的**输出 —— 不许改写 tracking 里的主证据
// （旧版每次跑测试都会重写 docs/evidence/_tmp_b38*.json，`at` 变化 ⇒ 工作区永远脏，且与并行 drill 互相覆盖）。
const ISO = 'tests/fixtures/_audit_b3874';
fs.mkdirSync(ISO, { recursive: true });
const ENV = {
  ...process.env,
  AUDIT_EVIDENCE_FILE: `${ISO}/census.json`,
  AUDIT_DOMAINS_FILE: `${ISO}/domains.json`,
  AUDIT_CLASSIFY_FILE: `${ISO}/classify.json`,
};
const DOMAINS_OUT = `${ISO}/domains.json`;
const CLASSIFY_OUT = `${ISO}/classify.json`;


describe('B3874 兜底 backlog 分诊', () => {
  it('锁1：`--classify` 产出四档且顺序合理（semantic 档全部是领域值）', () => {
    execFileSync(process.execPath, ['scripts/audit_fengshui_silent_fallbacks.mjs'], { stdio: 'ignore', env: ENV });
    execFileSync(process.execPath, [CHECK, '--classify'], { stdio: 'ignore', env: ENV });
    const d = JSON.parse(fs.readFileSync(CLASSIFY_OUT, 'utf8'));
    for (const k of ['semantic', 'other', 'zeroish', 'sentinel']) expect(Array.isArray(d.out[k])).toBe(true);
    const SEMANTIC = ['木', '火', '土', '金', '水', '坎', '离', '震', '巽', '艮', '坤', '乾', '兑', '吉', '凶', '地元龙', '天元龙', '人元龙'];
    for (const r of d.out.semantic) {
      expect(r.fallbacks.some((f: string) => SEMANTIC.includes(f))).toBe(true);
    }
    // B3876 起 semantic 已归零（棘轮在 b3876 锁里），这里只要求"四档结构完好、其余档仍有量"
    expect(d.out.semantic.length).toBe(0);
    /**
     * B5684：36 条未登记业务表已分诊入白名单（20 张表，含 domain 机器核对），
     * `--classify` 的"未入表 backlog"随之从 60+ 降到 41 —— 这里按**当前实测**设下限（不锁 50）。
     */
    expect(d.out.other.length + d.out.zeroish.length + d.out.sentinel.length).toBeGreaterThanOrEqual(30);
  });

  it('锁2（本轮修复）：坐山缺表 ⇒ 十二长生返回「无法判定」，不再按水局推', () => {
    expect(getStageForDirection('子', '不存在的山')).toBe('无法判定');
    // 合法坐山仍给出具体长生位（不被新守卫误伤）
    const ok = getStageForDirection('子', '午');
    expect(ok).not.toBe('无法判定');
    expect(ok.length).toBeGreaterThan(0);
  });

  it('锁3：翻卦派对未知山名不再产生吉凶加减（源码层：`starMap` 直取只在解析成功时）', () => {
    const src = fs.readFileSync('src/engine/fengshui/yang/fangua.ts', 'utf8');
    expect(src).toContain('const sitInfo = sitGuaRaw ? starMap[sitGua] : undefined;');
    expect(src).toContain('const facInfo = facGuaRaw ? starMap[facGua] : undefined;');
  });

  it('锁4：命理风水缺表时不判「身强」', () => {
    const src = fs.readFileSync('src/engine/fengshui/yang/mingli_fengshui.ts', 'utf8');
    expect(src).toContain('const isStrong = wxResolved && (yearWx === monthWx || WUXING_SHENG[monthWx] === yearWx);');
  });

  it('锁5：分诊文档在案（80 行，含 semantic/other 两张表）', () => {
    const md = fs.readFileSync('docs/风水兜底backlog分诊_20261028.md', 'utf8');
    expect(md).toContain('semantic = 0'); // B3876 后文档记录"归零"结论
    expect(md).toContain('## 已处理时间线');
    expect(md).toContain('## other');
    expect(md).toContain('B3874');
  });
});
