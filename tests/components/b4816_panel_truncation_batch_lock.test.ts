import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { EXEMPT_MARKERS, findUnmarkedSlices } from '../../scripts/lib/truncation_visibility.mjs';

/**
 * B4816 —— 面板截断可见性第二批（择日 / 命例对比）
 *
 * 背景：B4815 把「等 N 项 / 另有 N 条」做成正则标记后，棘轮 91 → 82。
 * 本批清 5 处（82 → 77），其中**两处是"标题已给总数但列表静默截断"**：
 * - 择日「流派 Tab」只列前 10 个候选日；
 * - 命例对比「大运序列」只列前 8 步、「相关古籍原文」只列前 5 条。
 *
 * 另外抓到一条**重复渲染**缺陷：第一版把「另有 N 个候选日」写在
 * `mr.candidates.map(...)` 的**回调内部**（`auspiciousFactors` 那个 div 里）
 * ⇒ 10 个候选各渲染一遍，用户看到 10 条一模一样的提示。
 * 现在移到**列表上方**（map 之外），锁 ② 用位置断言钉住。
 */

const read = (p: string) => fs.readFileSync(p, 'utf8');

describe('B4816 面板截断可见性第二批', () => {
  it('① 四处新增提示都在（择日 ×2 / 命例对比 ×2）', () => {
    const zeri = read('src/components/panels/FengshuiOpenDatePanel.tsx');
    expect(zeri).toContain('data-testid="zeri_conflicts_more"');
    expect(zeri).toContain('data-testid="zeri_school_candidates_more"');

    const caseView = read('src/components/panels/case/CaseComparisonView.tsx');
    expect(caseView).toContain('data-testid="case_majorluck_more"');
    expect(caseView).toContain('data-testid="case_passages_more"');
  });

  it('② 反证：流派候选日的提示必须在 `mr.candidates.map(` **之外**（否则每张卡各渲染一遍）', () => {
    const src = read('src/components/panels/FengshuiOpenDatePanel.tsx');
    const mapAt = src.indexOf('{mr.candidates.slice(0, 10).map((c, i) => (');
    const noteAt = src.indexOf('data-testid="zeri_school_candidates_more"');
    expect(mapAt).toBeGreaterThan(-1);
    expect(noteAt).toBeGreaterThan(-1);
    // 提示必须在列表起点之前（= 在 map 回调之外）
    expect(noteAt).toBeLessThan(mapAt);
  });

  it('③ 反证：命例对比的两处提示必须在各自 `.map(` 之后（列表下方，同样不在回调内）', () => {
    const src = read('src/components/panels/case/CaseComparisonView.tsx');
    const luckMap = src.indexOf('{chart.majorLucks.slice(0, 8).map((l, i) => (');
    const luckNote = src.indexOf('data-testid="case_majorluck_more"');
    expect(luckMap).toBeGreaterThan(-1);
    expect(luckNote).toBeGreaterThan(luckMap);

    const passMap = src.indexOf('{passages.slice(0, 5).map((p, i) => (');
    const passNote = src.indexOf('data-testid="case_passages_more"');
    expect(passMap).toBeGreaterThan(-1);
    expect(passNote).toBeGreaterThan(passMap);
  });

  it('④ 标记表支持 JSX 计数表达式 `{expr}`（B4815 只认 `\\d+` / `${…}`）', () => {
    // 正例：JSX 里最常见的就是 `等 {list.length} 条`
    expect(findUnmarkedSlices('{list.slice(0, 3).map((x) => x)}\n<span>等 {list.length} 条</span>')).toHaveLength(0);
    // 反证 1：空表达式 / 纯数字字面量表达式不算计数（`等 { } 条` 不是"已给总数"）
    expect(findUnmarkedSlices('{list.slice(0, 3).map((x) => x)}\n<span>等 { } 条</span>')).toHaveLength(1);
    // 反证 2：裸「等」仍不算（会命中"等到""等于"）
    expect(findUnmarkedSlices('{list.slice(0, 3).map((x) => x)}\n<span>等 待 条</span>')).toHaveLength(1);
  });

  it('⑤ 标记表里 JSX 计数的三条正则都在（等 / 另有 / 共）', () => {
    const jsxCountMarkers = EXEMPT_MARKERS.filter((m) => m instanceof RegExp && String(m).includes('[A-Za-z_$]'));
    expect(jsxCountMarkers.length).toBeGreaterThanOrEqual(3);
  });

  it('⑥ 棘轮：三处基线同步到 31（只许降）', () => {
    expect(read('scripts/preflight_code_hygiene.mjs')).toContain("PANEL_TRUNC_BASELINE: '0'");
    expect(read('tests/utils/b4791_truncation_precision_lock.test.ts')).toContain("PANEL_TRUNC_BASELINE: '0'");
    expect(read('tests/components/b4790_case_panel_truncation_lock.test.ts')).toContain('toBeLessThanOrEqual(0)');
    expect(read('tests/components/b4815_truncation_marker_regex_lock.test.ts')).toContain('toBeLessThanOrEqual(0)');
  });

  it('⑦ 真跑审计：未标注 = 0', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_panel_truncation.mjs'], { encoding: 'utf8' });
    const m = out.match(/未标注列表截断\s*(\d+)/);
    expect(m).not.toBeNull();
    expect(Number(m![1])).toBeLessThanOrEqual(0);
  });
});
