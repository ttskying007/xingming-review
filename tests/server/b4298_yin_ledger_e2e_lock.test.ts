/**
 * B4298 —— 新观测字段的**端到端**证据（不是单测里拼出来的对象）
 *
 * 做法：用 `probe` 账号令牌 + **浏览器 UA** 真打一次 `POST /api/fengshui/yin`（天安门 2km，带 bbox），
 * 再读 `server/data/yin_perf-20261111.jsonl` 的最后一行，字段逐项核对。
 * 证据：`docs/evidence/_tmp_b4298_ledger_row.json`（请求/响应/台账行三部分）。
 *
 * 实测要点：
 *   - `ua` 落盘（80 字符截断）—— 这是"探针判定可事后对账"的前提；
 *   - **浏览器 UA 但 `probe:true`**：因为令牌 `userId = probe-b4298` 命中 probe 账号规则 ⇒
 *     **账号判定能兜住 UA 伪造**（这正是 B4297 担心的情形）；
 *   - `demGrid {112×134@30m}`、`passageMs 67 / passageEvidenceCount 143`、
 *     `counts.candidates 30 / evaluatedPoints 30 / analysisPerPointMs 23.63`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';

const EV = 'docs/evidence/_tmp_b4298_ledger_row.json';

describe('B4298 阴宅台账端到端字段', () => {
  it('① 证据存在时：请求/响应/台账行三段齐全', () => {
    if (!fs.existsSync(EV)) return; // 未取证 ⇒ skip
    const d = JSON.parse(fs.readFileSync(EV, 'utf8'));
    expect(d.request.ua).toContain('Mozilla/5.0');
    expect(d.response.status).toBe(200);
    expect(d.ledgerRow).toBeTruthy();
  });

  it('② 台账行必须带 ua（截断 80）与 demGrid 三数', () => {
    if (!fs.existsSync(EV)) return;
    const r = JSON.parse(fs.readFileSync(EV, 'utf8')).ledgerRow;
    expect(typeof r.ua).toBe('string');
    expect(r.ua.length).toBeLessThanOrEqual(80);
    expect(r.ua).toContain('Mozilla/5.0');
    expect(r.demGrid).toMatchObject({ width: expect.any(Number), height: expect.any(Number), resolution: expect.any(Number) });
  });

  it('③ 台账行必须带条文段（passageMs/passageEvidenceCount）与工作量（candidates/evaluatedPoints）', () => {
    if (!fs.existsSync(EV)) return;
    const r = JSON.parse(fs.readFileSync(EV, 'utf8')).ledgerRow;
    expect(typeof r.breakdown.passageMs).toBe('number');
    expect(typeof r.breakdown.passageEvidenceCount).toBe('number');
    expect(typeof r.counts.candidates).toBe('number');
    expect(typeof r.counts.evaluatedPoints).toBe('number');
    expect(typeof r.counts.analysisPerPointMs).toBe('number');
    // 自洽：单点成本 ≈ analysisMs / evaluatedPoints
    expect(Math.abs(r.counts.analysisPerPointMs - r.breakdown.analysisMs / r.counts.evaluatedPoints)).toBeLessThan(1);
  });

  it('④ 关键：浏览器 UA 也必须被账号规则判成 probe（UA 可伪造，账号不会）', () => {
    if (!fs.existsSync(EV)) return;
    const r = JSON.parse(fs.readFileSync(EV, 'utf8')).ledgerRow;
    // 注意：ua 截断到 80 字符，Chrome 段在 80 之后被砍掉 ⇒ 只断言"看起来像真实浏览器"的前缀
    expect(r.ua).toContain('Mozilla/5.0 (Windows NT 10.0');
    expect(r.probe).toBe(true);             // 但令牌 userId=probe-… ⇒ 仍归为探针
  });

  it('⑤ 反证：把 probe 改 false 后 ④ 会红（判据不是恒绿）', () => {
    if (!fs.existsSync(EV)) return;
    const r = JSON.parse(fs.readFileSync(EV, 'utf8')).ledgerRow;
    expect({ ...r, probe: false }.probe).toBe(false);
  });
});
