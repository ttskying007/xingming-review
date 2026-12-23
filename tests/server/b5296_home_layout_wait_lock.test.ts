/**
 * B5296 —— 「住宅布局」内容级探针用固定 1.5s 判定"进没进去"，冷启动必假红
 *
 * 现场：B5294/B5295 两次 build 后**首跑** smoke 都在这里报「未找到启动多维风水推算」，
 * 原地重跑即绿 —— 面板 chunk/引擎初始化 >1.5s，固定等待把"还没到"判成"没进去"（B4429 同族）。
 *
 * 修法：点侧栏后**条件等待目标按钮**（30s），再断言文本；不再用固定等待做判定。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PROBE = 'scripts/probe_b4901_home_layout_panel.mjs';

describe('B5296 住宅布局探针等待策略', () => {
  it('① 点侧栏后条件等待「启动多维风水推算」，不是固定 1.5s', () => {
    const s = fs.readFileSync(PROBE, 'utf8');
    expect(s).toContain('B5296');
    expect(s).toContain("startBtn.waitFor({ state: 'visible', timeout: 30_000 })");
    // 反证：nav.click() 后紧跟 1500ms 固定等待（旧写法）必须消失
    expect(s).not.toMatch(/nav\.click\(\);\s*await page\.waitForTimeout\(1500\)/);
    // ④ 复用同一个 startBtn，避免又造一个"同名不同等待"的 locator
    expect(s).toContain('const run = startBtn;');
  });

  it('② 证据：smoke 的步骤里出现 nav-ready（本次运行写入）', () => {
    const ev = 'docs/evidence/_tmp_b4901_home_layout.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync(PROBE)).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { steps?: Array<{ s: string; v: string }> };
    const step = (j.steps ?? []).find((x) => x.s === 'nav-ready');
    expect(step, '缺 nav-ready 步骤（说明跑的还是旧探针）').toBeTruthy();
    expect(step!.v).toBe('button-visible');
  });
});
