import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B3513 — 本轮头条结论的合并复核锁
 *
 * 背景：B3482–B3512 里写进台账的每个数字都是「当时那一刻」实测；之后又改过依赖（B3507）、
 * 构建链（B3508）、前端入口（B3509）。为避免台账与当前代码脱节，用
 * `scripts/verify_claims_b3513.mjs` 对当前 dist 一次性复核 6 条主张并落证据。
 *
 * 实测（dist :3123）：
 *   analyze 200 / 18,595,540 字符 / 7-7 板块 / 分析期间 health 3–6ms
 *   server_errors 4 行：JSON 解析失败、413 entity too large、[engine_worker] 计算失败 均在
 *   响应头 X-Build-Id 在
 */
const root = resolve(__dirname, '../..');
const EVIDENCE = resolve(root, 'docs/evidence/_tmp_b3513_claim_audit.json');

describe('B3513 头条结论合并复核', () => {
  it('锁1：复核脚本在库（可随时重跑）', () => {
    expect(existsSync(resolve(root, 'scripts/verify_claims_b3513.mjs'))).toBe(true);
    const s = readFileSync(resolve(root, 'scripts/verify_claims_b3513.mjs'), 'utf8');
    // 必须真的起 dist 服务、且用 ERROR_LOG_FILE 隔离错误日志
    expect(s).toContain("spawn(process.execPath, ['dist/server.cjs']");
    expect(s).toContain('ERROR_LOG_FILE');
  });

  it('锁1b：错误日志原始证据也在库（4 行：JSON 解析失败 / 413 / [engine_worker] …）', () => {
    const raw = resolve(root, 'docs/evidence/_tmp_b3513_server_errors.jsonl');
    expect(existsSync(raw)).toBe(true);
    const lines = readFileSync(raw, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
    expect(lines.length).toBeGreaterThanOrEqual(3);
    const texts = lines.map((l) => l.text).join('\n');
    expect(texts).toContain('请求体 JSON 解析失败');
    expect(texts).toContain('413 entity too large');
    expect(texts).toContain('[engine_worker] 计算失败');
  });

  it('锁2：证据在案——6 条主张全部 pass', () => {
    expect(existsSync(EVIDENCE)).toBe(true);
    const j = JSON.parse(readFileSync(EVIDENCE, 'utf8'));
    expect(j.ok).toBe(true);
    expect(j.claims.analyze.status).toBe(200);
    expect(j.claims.analyze.sections).toBe(7);
    // 响应体积落在「已瘦身」区间（未瘦身是 ~25.8M）
    expect(j.claims.analyze.chars).toBeGreaterThan(15_000_000);
    expect(j.claims.analyze.chars).toBeLessThan(21_000_000);
    // 分析期间主线程仍可用（B3483 worker 池）
    expect(Math.max(...j.claims.analyze.healthDuringMs)).toBeLessThan(500);
    // 错误留痕三层都在
    expect(j.claims.errorLog.hasJsonParse).toBe(true);
    expect(j.claims.errorLog.has413).toBe(true);
    expect(j.claims.errorLog.hasWorker).toBe(true);
    // 陈旧构建自证头
    expect(j.claims.buildHeader.pass).toBe(true);
  });
});
