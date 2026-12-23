/**
 * B1012 永久测试：七政四余「真实星度命例」语料缺口**登记锁**
 *
 * 背景（承接 `docs/古籍对拍报告_B428_七政星度命例_20260914.md`）：
 * 七政侧缺少**可复算**的真实星度命例（含生年 + 命宫/入宿度数 + 各星宫度），
 * 以致七政流曜/宿度层无法用「地面真值」端到端验证（八字侧已有 B1010 的 A/B 案例）。
 *
 * 本批（B1012）复核：
 *   ① 本地语料再扫（93 文件中「宿名+度数」句式 Top：灵台秘苑 275 / 开元占经 192 / 星学大成 125 /
 *      张果星宗 50 …）——多数为**星占/星官语境**，非命例；
 *   ② 找到**唯一形态接近的盘例**《张果星宗》：「**立命，木星在子，水星在戌，命躔壁度，坐天门之上**」
 *      —— 有星位与宿度，但**无生年月日时** ⇒ **不可复算**（登记为参考，不作断言）；
 *   ③ 联网补充：检索到《七政四余演命式例范本（星度指南）》等候选，但**本环境出站被 SSRF 守护拦截**
 *      （DNS 解析落入 198.18.0.0/15 fake-IP 段，工具拒绝访问）⇒ 无法取证，**如实登记为环境阻塞**。
 *
 * 本测试锁定：缺口状态、已发现的非可复算参考例、以及「不得以未取证的网络来源写断言」。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const CORPUS = 'docs/gj/txt/';

describe('B1012 七政星度命例语料缺口登记锁', () => {
  it('已登记的参考盘例存在且为「不可复算」形态（无生年月日时）', () => {
    const s = read(CORPUS + 'zhangguo_xingzong.txt');
    expect(s).toContain('木星在子，水星在戌，命躔壁度');
    // 该句附近不得出现可复算所需的完整生辰（年月日时）
    const idx = s.indexOf('木星在子，水星在戌，命躔壁度');
    const around = s.slice(Math.max(0, idx - 120), idx + 120);
    expect(/[〇零一二三四五六七八九十百千0-9]{1,4}年[^。]{0,10}[月日]/.test(around)).toBe(false);
  });

  it('B428 报告仍在册（缺口结论的可追溯依据）', () => {
    const p = 'docs/古籍对拍报告_B428_七政星度命例_20260914.md';
    expect(existsSync(new URL('../../' + p, import.meta.url))).toBe(true);
    const s = read(p);
    expect(s).toContain('星度');
    // 报告明确「示意盘对拍失败是语料问题而非引擎问题」
    expect(s).toContain('语料问题');
  });

  it('缺口状态快照：七政侧仍无可复算命例测试（不得静默新增未取证断言）', () => {
    // 已登记的七政端到端/对拍测试（若新增可复算命例，需在此登记并附语料出处）
    const known = [
      'tests/engine/b1011_ziwei_qizheng_palace_names_crosssystem_lock.test.ts',
      'tests/engine/b1007_qizheng_role_style_single_source_lock.test.ts',
      'tests/engine/b1008_qizheng_panel_constants_single_source_lock.test.ts',
    ];
    for (const p of known) expect(existsSync(new URL('../../' + p, import.meta.url)), p).toBe(true);
    // 张果星宗语料仍在册（登记来源）
    expect(existsSync(new URL('../../' + CORPUS + 'zhangguo_xingzong.txt', import.meta.url))).toBe(true);
  });

  it('环境阻塞如实登记：本仓文档记录「联网取证不可用」而非伪造网络引证', () => {
    const ledger = read('docs/问题发现台账.md');
    expect(ledger).toContain('B1012');
    expect(ledger).toContain('SSRF');
    // 不得出现伪造的「星度指南」网络引证（未取证前仅记为候选）
    expect(ledger).toContain('未取证');
  });
});
