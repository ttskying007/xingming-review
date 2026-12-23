/**
 * B4202 — 巡检必须报「AI 配了但用不了」（用户反馈驱动的观测补齐）
 *
 * 现场：`/api/health.aiLlm` = `{configured:true, ready:false, lastFailureStatus:402, …}`，
 * 而 `patrol:health` 原有判据**只看 `configured === false`**（没配）⇒ 一句话都不说。
 * 结果："AI 视觉辅助坏了"只能靠用户报。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = 'scripts/health_patrol.mjs';

describe('B4202 巡检的 AI 三态', () => {
  it('锁1：三态齐全（未配置 / 配了不可用 / 就绪）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain("'llm_not_configured'");
    expect(s).toContain("'ai_llm_not_ready'");
    expect(s).toContain("'ai_llm_ready'");
  });

  it('锁2：不可用时把 lastFailureStatus/Reason 打出来（402 要能看出是签到）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    const i = s.indexOf("'ai_llm_not_ready'");
    const block = s.slice(i - 400, i + 300);
    expect(block).toContain('lastFailureStatus');
    expect(block).toContain('lastFailureReason');
    expect(block).toContain('402');
    expect(block).toContain('签到');
  });

  it('锁3：不判 fail（AI 是可选增强，站点主功能不受影响）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    const i = s.indexOf("'ai_llm_not_ready'");
    const line = s.slice(i, s.indexOf('\n', i));
    expect(line).not.toContain("'fail'");
  });

  it('锁4：`ai` 变量只声明一次（不允许出现重复 const）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    const n = (s.match(/^  const ai = h\.aiLlm \|\| \{\};$/gm) ?? []).length;
    expect(n).toBe(1);
  });
});
