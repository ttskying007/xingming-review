/**
 * B3708 锁：**同一套上游失败语义**（chat / roundtable 与 B3695 的 interpret/verify/diagnose 对齐）
 *
 * 由来：同一个上游状况（402 免费模型需签到 / 429 限流 / 401 鉴权）在五个端点给出五种答复：
 *   - interpret/verify/diagnose（B3695）：402 → 503 retryable:false；429 → 503 + retryAfterSec
 *   - chat（旧词表）：402 → 503「额度不足」；**429 → 429**（调用方以为是我们限流）；401/403 → **502**
 *   - roundtable：**一律 502**「圆桌会议失败：…」（运维会去查网络，而实际该去签到）
 * 用户和日志都没法横向比较，也没法说清"该修代码还是该去签到"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { classifyLlmFailure } from '../../server/ai_failure.ts';

const ROOT = process.cwd();
const serverSrc = () => fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf8');
const roundSrc = () => fs.readFileSync(path.join(ROOT, 'server', 'routes', 'roundtable.ts'), 'utf8');

/** 从 server.ts 里抠出 chat 的分类器源码（只做静态能力核对） */
function chatClassifierSource(): string {
  const src = serverSrc();
  const i = src.indexOf('function classifyLlmError');
  const j = src.indexOf('/** 构建审计摘要', i);
  return src.slice(i, j);
}

describe('B3708 上游失败语义统一', () => {
  it('锁1：chat 分类器把上游判定交给 classifyLlmFailure（不再自带第二套词表）', () => {
    const c = chatClassifierSource();
    expect(c).toContain('classifyLlmFailure(err, "AI 对话")');
    // 旧词表的特征写法必须消失
    expect(c).not.toContain('kind: "quota"');
    expect(c).not.toContain('kind: "upstream_auth"');
    expect(c).not.toContain('status: 429');
  });

  it('锁2：chat 保留聊天独有的两类（too_large 413 / 自家 TypeError 500）', () => {
    const c = chatClassifierSource();
    expect(c).toContain('too_large');
    expect(c).toContain('413');
    expect(c).toContain('err instanceof TypeError');
  });

  it('锁3：roundtable 不再一律 502，改走同一词表且保留 degraded', () => {
    const r = roundSrc();
    expect(r).toContain('classifyLlmFailure(err, \'圆桌会议\')');
    expect(r).toContain('degraded: true');
    expect(r).not.toContain('res.status(502).json({ error: `圆桌会议失败');
  });

  it('锁4：同一个上游错误 → 同一状态码口径（402/429/401/5xx）', () => {
    const at = (status: number) => classifyLlmFailure(Object.assign(new Error(`HTTP ${status}`), { status }), 'X');
    expect(at(402).status).toBe(503);
    expect(at(402).body.retryable).toBe(false);
    expect(at(401).status).toBe(503);
    expect(at(403).status).toBe(503);
    expect(at(429).status).toBe(503);
    expect(at(429).body.retryable).toBe(true);
    expect(at(429).body.retryAfterSec).toBeGreaterThan(0);
    expect(at(500).status).toBe(502);
    expect(at(503).status).toBe(502);
  });

  it('锁5：断言与真实代码路径一致——五个端点都引用 classifyLlmFailure', () => {
    const src = serverSrc();
    const hits = src.match(/classifyLlmFailure\(/g) ?? [];
    // interpret / verify / diagnose 三处 + chat 一处 = 4（roundtable 在独立路由文件）
    expect(hits.length).toBeGreaterThanOrEqual(4);
    expect(roundSrc()).toContain('classifyLlmFailure');
  });

  it('锁6：402 的文案要点明真实原因（免费模型需每日签到），而不是「额度不足」', () => {
    const r = classifyLlmFailure(Object.assign(new Error('HTTP 402'), { status: 402 }), 'X');
    expect(r.body.error).toMatch(/账号侧未就绪/);
    expect(r.body.error).not.toMatch(/充值|余额/);
  });
});
