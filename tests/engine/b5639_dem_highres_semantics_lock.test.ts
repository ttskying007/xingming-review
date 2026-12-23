/**
 * B5639 —— 用户实测报告：「高精度（GLO-30）」与「自动」走同一条源链 + 并行竞速先到先得，
 * 所以选了 GLO-30 也照样出 Terrarium 的分（A 组：terrarium 682ms 胜 copernicus 972ms）。
 *
 * 修复规格（用户给的）：
 *  ① highres 独立分支：源链只放 copernicus（失败再降级 terrarium 并在结果里明示降级）；
 *  ② highres 超时与服务端预算匹配（默认 45s，可 env 覆盖），否则冷缓存永远判超时；
 *  ③ fuse 队相关源族的短路维持（本轮不改融合语义，只让 highres 不再"假自动"）；
 *  ④ UI 写明两种模式的语义（自动=竞速；高精度=只走 GLO-30，降级会标注）。
 *
 * 另附：门店效果图常驻挂载（滚动/切视图不销毁 WebGL 上下文 ⇒ 不再黑屏闪一下）、
 * AI 阐释禁止复述具体数字（多个口径的分数被 LLM 复述就会互相矛盾）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { highresTimeoutMs } from '../../src/engine/fengshui/dem_client.ts';

const read = (p: string) => fs.readFileSync(p, 'utf8');
const DEM = 'src/engine/fengshui/dem_client.ts';

describe('B5639 highres 真正钉死 GLO-30 / 门店保活 / AI 不复述数字', () => {
  it('① highres 源链只含 copernicus；auto 才是三源竞速', () => {
    const s = read(DEM);
    // highres 分支：sources 只 push copernicus
    expect(s).toMatch(/sourcePref === 'highres'\) \{[\s\S]{0,500}sources = \[\s*\{ name: 'copernicus-gl30'/);
    // 且 highres 分支里不出现 terrarium / open-meteo 的 push
    const branch = s.slice(s.indexOf("sourcePref === 'highres') {"), s.indexOf("} else {\n    // auto：多源竞速"));
    expect(branch).not.toContain("name: 'open-meteo'");
    expect(branch).not.toContain('tileSources');
    // auto 仍保留三源
    const autoBranch = s.slice(s.indexOf('// auto：多源竞速'), s.indexOf("sourcePref === 'highres'") + 4000);
    expect(autoBranch).toContain('tileSources');
    expect(autoBranch).toContain("name: 'open-meteo'");
    // 降级链只在 highres 才有
    expect(s).toContain('const highresFallback: SourceEntry[] = sourcePref === \'highres\'');
    // 降级要写进 metadata（不静默换源）
    expect(s).toContain('GLO-30 未在 ${Math.round(DEM_HIGHRES_TIMEOUT / 1000)}s 内返回，已降级');
  });

  it('② highres 超时与服务端预算匹配（默认 45s，env 夹在 30–120s）', () => {
    expect(highresTimeoutMs(undefined)).toBe(45_000);
    expect(highresTimeoutMs('')).toBe(45_000);
    expect(highresTimeoutMs('60000')).toBe(60_000);
    expect(highresTimeoutMs('20000')).toBe(45_000);     // 低于 30s ⇒ 不采纳（防"还是 8s 那种"）
    expect(highresTimeoutMs('999999')).toBe(45_000);    // 高于 120s ⇒ 不采纳
    expect(highresTimeoutMs('abc')).toBe(45_000);
    const s = read(DEM);
    expect(s).toContain("const DEM_SOURCE_TIMEOUT = sourcePref === 'highres' ? DEM_HIGHRES_TIMEOUT : 8000;");
  });

  it('③ UI 写明两种模式的语义（自动=竞速 / 高精度=只走 GLO-30）', () => {
    const t = read('src/components/panels/yin/YinToolbar.tsx');
    expect(t).toContain('自动＝多源竞速');
    expect(t).toContain('高精度＝只走 GLO-30');
    expect(t).toContain('降级');
  });

  it('④ 门店效果图常驻挂载（不再卸载 WebGL 上下文）', () => {
    const p = read('src/components/panels/FengshuiStoreLayoutPanel.tsx');
    expect(p).toContain('hasOpenedRender3d');
    expect(p).toContain("(activeView === 'render3d' || hasOpenedRender3d)");
    // 离开时用 hidden 保留，而不是不渲染
    expect(p).toMatch(/className=\{activeView === 'render3d' \? 'contents' : 'hidden'\}/);
  });

  it('⑤ AI 阐释禁止复述具体数字（只引用字段名+结论）', () => {
    const p = read('src/engine/ai_verification/ai_verification_prompt.ts');
    expect(p).toContain('禁止复述具体分数/数字');
    expect(p).toContain('数字由界面呈现');
  });
});
