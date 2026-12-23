/**
 * B3628 锁：构建前要**提醒顺序**（代码没提交就 build，会让自证判"跑的不是当前代码"）
 *
 * 今天我至少踩了三次同一个顺序问题（B3598 / B3622 / B3626 之后）：
 *   先 build（脏工作区）→ restart → verify 判 `buildId` 晚于代码提交但其实内容就是新代码。
 * 检查本身没错（内容无法反证），错的是**流程**：正确顺序是「提交代码 → build → restart → 提交产物」。
 * 与其反复解释，不如让构建脚本自己喊出来。
 */
import { describe, it, expect } from 'vitest';
import { stripComments } from '../../scripts/lib/comment_strip.mjs';   // B5143 续：反向断言必须剥注释
import { readFileSync } from 'node:fs';
import path from 'node:path';

const SRC = readFileSync(path.resolve(process.cwd(), 'scripts/build_all.mjs'), 'utf8');
/**
 * **B5143 续**：B5138 把"构建输入"正则抽到了 `scripts/lib/build_inputs.mjs`（单一真源），
 * 这两条锁原来从 `build_all.mjs` 里 `find('const codeDirty')` 取正则 —— 抽走后就取不到了。
 * 现：真源就是 lib 里的 `BUILD_INPUT_RE`；`build_all` 只允许**引用**它（下面两条锁都钉住这一点）。
 */
const BUILD_INPUTS = readFileSync(path.resolve(process.cwd(), 'scripts/lib/build_inputs.mjs'), 'utf8');
/** 注释里会提到 `docs/evidence/`（解释为什么要排除它）—— 反向断言必须剥注释后再判（本会话第 N 次同型） */
const BUILD_INPUTS_CODE = String(stripComments(BUILD_INPUTS));

describe('B3628 构建顺序提醒', () => {
  it('锁1：构建前检查"未提交的构建输入"，并给出正确顺序', () => {
    expect(SRC).toContain("git', ['status', '--porcelain', '--untracked-files=no'");
    expect(SRC).toContain('尚未提交');
    expect(SRC).toContain('建议顺序：先提交代码 → npm run build → npm run restart:prod → 再提交产物');
  });

  it('锁2：只对**构建输入**报警（运维/文档/测试改动不该刷警告）', () => {
    // 真源在 lib；build_all 必须引用它而不是自己再写一套（B5138）
    expect(BUILD_INPUTS).toContain('src\/');      // 源码里是转义过的正则
    expect(BUILD_INPUTS).toContain('server\/');
    expect(BUILD_INPUTS).toContain('vite\.config\.ts');
    expect(BUILD_INPUTS).toContain('inject_sw_version');
    // 反证：docs/ 与 tests/ 不在其中
    expect(BUILD_INPUTS_CODE).not.toContain('docs');
    expect(BUILD_INPUTS_CODE).not.toContain('tests');
    // 反证：build_all 不许再内联一份正则
    expect(SRC).toContain('codeDirtyLines(');
  });

  it('锁4（行为）：把脚本里的正则取出来真跑一遍，分类必须对', () => {
    const line = BUILD_INPUTS.split(String.fromCharCode(10)).find((l) => l.includes('export const BUILD_INPUT_RE')) ?? '';
    const m = /\/(.+)\/;/.exec(line);
    expect(m, '正则应从真源里取到').toBeTruthy();
    // eslint-disable-next-line no-new-func
    const re = new Function(`return new RegExp(${JSON.stringify(m![1])})`)() as RegExp;
    expect(re.test(' M src/App.tsx')).toBe(true);
    expect(re.test('M  server/routes/tile_proxy.ts')).toBe(true);
    expect(re.test(' M package.json')).toBe(true);
    expect(re.test(' M scripts/inject_sw_version.ts')).toBe(true);
    expect(re.test(' M scripts/css_color_mix_fix.mjs')).toBe(true);
    // 不该报警的
    expect(re.test(' M docs/问题发现台账.md')).toBe(false);
    expect(re.test(' M AGENTS.md')).toBe(false);
    expect(re.test(' M tests/server/x.test.ts')).toBe(false);
    expect(re.test(' M scripts/restart_prod.mjs')).toBe(false);
  });

  it('锁3：检查失败不许阻断构建（git 不可用也要继续）', () => {
    const idx = SRC.indexOf('git 不可用就不提醒');
    expect(idx).toBeGreaterThan(-1);
    // 兜底是 catch 分支里的注释，说明异常被吞
    expect(SRC.slice(Math.max(0, idx - 200), idx)).toContain('catch');
    // 且这条警告在"版本注入"之前（越早提醒越有用）
    expect(SRC.indexOf('尚未提交')).toBeLessThan(SRC.indexOf('版本注入'));
  });
});
