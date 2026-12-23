/**
 * B3879 — 面板冒烟必须按"失败文案"判红（P0 漏检收口）
 *
 * B3878 的教训：阳宅面板抛出 `Cannot access 'qt' before initialization` 后，主区还剩
 * `⚠️ fengshuiYang加载失败 … 重试加载 刷新页面`（≈40 字符），而当年判据是 `mainText.length > 20`
 * ⇒ **白屏被判成"渲染成功"**，`verify:prod` 6/6 一路绿灯。
 *
 * 现在判据抽成纯函数 `isPanelHealthy(text)`：失败文案标记优先，其次长度下限 60。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { isPanelHealthy, PANEL_FAIL_MARKERS } from '../../scripts/lib/panel_health.mjs';

describe('B3879 面板健康度判据', () => {
  it('锁1（P0 回归）：白屏 + 加载失败横幅必须判红（旧判据会放过）', () => {
    const whiteScreen = '⚠️ fengshuiYang加载失败 Cannot access \'qt\' before initialization 重试加载 刷新页面';
    const r = isPanelHealthy(whiteScreen);
    expect(r.ok).toBe(false);
    expect(r.reason).toContain('失败文案');
    // 旧判据（length > 20）确实会放过它 —— 这就是漏检的机制
    expect(whiteScreen.length).toBeGreaterThan(20);
  });

  it('锁2：内容过短也判红（防"空白但有边框"）', () => {
    expect(isPanelHealthy('总览').ok).toBe(false); // 2 字符 = 空白
    // 实测「姓名学」面板正常态 58 字符 ⇒ 下限 30 不能误伤它
    expect(isPanelHealthy('姓名'.repeat(29)).ok).toBe(true);
    expect(isPanelHealthy('总览'.repeat(20)).ok).toBe(true); // 40 字符 > 下限 30
  });

  it('锁3：正常面板文本判绿（不误伤）', () => {
    const normal = '阳宅风水分析 输入设置 分析结果 宅盘速览 坐向：坐丑 向未（35.4°） 宅卦：艮 命卦：坎 河洛卦线：艮（坐）→ 坤（向） 八宅派 71 玄空飞星 54 蒋氏玄空 88';
    expect(isPanelHealthy(normal).ok).toBe(true);
  });

  it('锁4：判据表里必须包含 TDZ 关键词（chunk 类故障的直接证据）', () => {
    expect(PANEL_FAIL_MARKERS).toContain('before initialization');
    expect(PANEL_FAIL_MARKERS).toContain('加载失败');
  });

  it('锁5：面板冒烟探针已接线（不再只比长度）', () => {
    const src = fs.readFileSync('scripts/probe_vite7_panel_smoke.mjs', 'utf8');
    expect(src).toContain("import { isPanelHealthy } from './lib/panel_health.mjs';");
    /**
     * B5063c：实现从"固定 1.8s 睡完读一次（`const health = …`）"改成"每 150ms 轮询直到就绪
     * （`health = …`，`let health` 先声明）" ⇒ 判据按**能力**迁移：
     * 仍然要求"用 isPanelHealthy 判健康度"，只放宽声明形式。
     */
    expect(src).toContain('health = isPanelHealthy(mainText);');
    /**
     * B4811：判据升级为 **健康度 + 真的切换过去了**（`health.ok && switched`）。
     * 只判健康度会漏掉"点击失败但读的是上一个面板"这种假绿。
     */
    expect(src).toContain('ok: health.ok && switched,');
    expect(src).toContain(".nav-item-active");
    expect(src).not.toContain('ok: mainText.length > 20,');
  });
});
