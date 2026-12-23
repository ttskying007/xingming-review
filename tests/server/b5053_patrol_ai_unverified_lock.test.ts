import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B5053 —— **"配了 + 没记录失败" ≠ "验证过可用"**
 *
 * 现场：新进程刚起 `aiLlm = {configured:true, ready:true, lastSuccessAt:null, lastFailureAt:null}`，
 * 巡检直接打 `✓ AI 文本通道就绪` —— 而首次调用很可能 402（免费模型每日需签到）。
 * 与 B4983（`satelliteIndex.reported:false` 必须判 NA）同一条：**未测不许报绿**。
 */

const SRC = 'scripts/health_patrol.mjs';

describe('B5053 巡检的 AI 通道"未测"三态', () => {
  const s = fs.readFileSync(SRC, 'utf8');

  it('① 有 `ai_llm_unverified` 这一档（na，不是 ok）', () => {
    expect(s).toContain("'ai_llm_unverified'");
    expect(s).toContain("add('na', 'ai_llm_unverified'");
  });

  it('② 判据是"两个时间戳都为空"（从未调用）', () => {
    expect(s).toContain('const neverTried = ai.lastSuccessAt == null && ai.lastFailureAt == null;');
  });

  it('③ 已调用过 ⇒ 仍报 ok（不许把所有情况都降成 na）', () => {
    const i = s.indexOf('const neverTried');
    /**
     * B5167：B5148/B5152 把 na 分支的注释与文案写长了，700 字符窗已经装不下后面的 else 分支
     * ⇒ 按"到下一个 `it(` 之前"取样，而不是写死字符数。
     */
    const end = s.indexOf("'ai_llm_ready'", i);
    expect(end, '没找到 ai_llm_ready 分支').toBeGreaterThan(-1);
    const block = s.slice(i, end + 40);
    expect(block).toContain("add('ok', 'ai_llm_ready'");
  });

  it('④ 反证：未配置 / 已失败两档仍在（三态齐全，不许被这次改动吃掉）', () => {
    expect(s).toContain("'llm_not_configured'");
    expect(s).toContain("'ai_llm_not_ready'");
  });

  it('⑤ 文案要点明"如何变成可判定"（签到动作），否则 na 只是噪音', () => {
    const i = s.indexOf("'ai_llm_unverified'");
    const end = s.indexOf('ai_llm_ready', i);
    const block = s.slice(i, end > i ? end : i + 1200);
    expect(block).toContain('签到');
  });

  /**
   * **B5167 —— "测过并且失败了"更不许报绿。**
   *
   * 现场：`lastSuccessAt=null` 而 `lastFailureAt` 有值（我打过的 chat 全 503），
   * 原判据 `neverTried = 两个都空` ⇒ 落进 else ⇒ 打出 **`✓ AI 文本通道就绪`**，
   * 而该通道 0/13 可用。三态必须三段判定：都空 ⇒ na；只有成功 ⇒ ok；只有失败 ⇒ **warn**。
   */
  it('⑥ 只有失败记录 ⇒ warn（不是 ok）', () => {
    const i = s.indexOf("'ai_llm_unverified'");
    const end = s.indexOf('B4203', i);
    const block = s.slice(i, end > i ? end : i + 2400);
    expect(block).toContain('ai.lastSuccessAt != null');
    expect(block).toContain("add('warn', 'ai_llm_not_ready'");
  });
});
