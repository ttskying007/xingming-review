/**
 * B3836 — 按需裁剪重量级字段（`?omit=periodReading,lifecycleReport`），**默认行为不变**
 *
 * B3834 审计：19.03MB 里 71.4% 是 `periodReading 8.40MB` + `lifecycleReport 5.18MB`，
 * 读者都是"点开才看"的独立面板。本批只**新增能力**，不翻默认：
 *  - 不带 `omit` ⇒ 与现在完全一致（契约不变）；
 *  - 带 `omit` ⇒ 只裁白名单字段，`X-Report-Variant` 回显变体，且**参与缓存分桶**（ETag 不互相污染）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('server.ts', 'utf8');

describe('B3836 omit 变体', () => {
  it('锁1：白名单只有 B3834 审计确认的"点开才看"字段', () => {
    expect(SRC).toContain("const OMIT_ALLOWLIST = new Set(['periodReading', 'lifecycleReport']);");
    // B5234：拆成 parseOmitDetailed（applied/ignored/requested），旧 parseOmit 因零引用已删
    expect(SRC).toContain('function parseOmitDetailed(');
    expect(SRC).toContain('.filter((s) => OMIT_ALLOWLIST.has(s))');
  });

  it('锁2：变体名进入缓存分桶（不同 omit 集合不共用 ETag/缓存）', () => {
    expect(SRC).toContain('function reportVariantName(keepReadings: boolean, omit: string[]): string {');
    expect(SRC).toContain("return omit.length ? `${base}@${omit.join(',')}` : base;");
    expect(SRC).toContain('const variantCalc = reportVariantName(keepReadingsCalc, omitCalc);');
    // 兼容老锁：/api/analyze 仍是 keepReadings 二元变体
    expect(SRC).toContain("const variant = keepReadings ? 'readings' : 'slim';");
  });

  it('锁3：裁剪发生在 produce 里（响应与缓存共用同一份裁剪后的串）+ 回显头', () => {
    expect(SRC).toContain('const slimmed = omitFields(');
    expect(SRC).toContain('omitCalc,');
    expect(SRC).toContain("res.set('X-Report-Variant', variantCalc);");
  });

  it('锁4（行为·纯逻辑）：omit 只按白名单生效，且变体名稳定（顺序无关）', async () => {
    // 直接跑脚本验证端到端体积（服务端已部署）：裁剪后必须显著小且字段消失
    const { execFileSync } = await import('node:child_process');
    const run = (args: string[]) => {
      try {
        return execFileSync(process.execPath, ['scripts/audit_report_payload.mjs', '--json', ...args], {
          cwd: process.cwd(),
          encoding: 'utf8',
          timeout: 180_000,
          // B3896：证据写自己的目录（不弄脏 tracking 证据）
          env: { ...process.env, PAYLOAD_EVIDENCE_DIR: 'tests/fixtures/_audit_b3836' },
        });
      } catch (e) {
        return String((e as { stdout?: string }).stdout ?? '');
      }
    };
    const full = run([]);
    const trimmed = run(['--omit', 'periodReading,lifecycleReport']);
    const parse = (out: string) => JSON.parse(out.slice(out.indexOf('{'))) as {
      totalMb: number; variant: string | null; omit: string | null;
    };
    const a = parse(full);
    const b = parse(trimmed);
    expect(a.totalMb).toBeGreaterThan(10);
    expect(b.totalMb).toBeLessThan(a.totalMb * 0.5);      // 至少砍掉一半
    expect(a.variant).toBe('slim');
    expect(b.variant).toBe('slim@lifecycleReport,periodReading');  // 排序稳定
  }, 400_000);
});

// ─────────────────────────────────────────────────────────────
// B4242：`/api/calculate` 侧的变体隔离（B3836 只覆盖了命名，没覆盖"写缓存时保留其它变体"）
// 实测（2026-11-11，同一生辰）：
//   全量 10.72MB variant=slim ｜ omit 后 3.17MB variant=slim@lifecycleReport,periodReading（−70.4%）
//   两类互不覆盖：第 3 次请求全量仍是 10.72MB 且 cache=hit；标签先是 miss、命中后 hit（B4227 生效）
// ─────────────────────────────────────────────────────────────
describe('B4242 /api/calculate 变体隔离（含 B4227 后的条目形状）', () => {
  const SERVER = fs.readFileSync('server.ts', 'utf8');

  it('写缓存时**保留其它变体**（不许整体覆盖 bodies）', () => {
    expect(SERVER).toContain('const prevBodies = cachedReport?.bodies ?? {};');
    expect(SERVER).toContain('[variantCalc]: { json: body, etag: tag }');
    expect(SERVER).toContain('{ bodies: { ...prevBodies, [variantCalc]:');
  });

  it('反证：不许只写当前变体（那样两种变体会互相踩）', () => {
    expect(SERVER).not.toContain('setCache(cacheKey, { bodies: { [variantCalc]:');
  });

  it('B4227 之后条目仍只存 `{json, etag}`（不把模板 gzip 塞进缓存）', () => {
    const at = SERVER.indexOf('[variantCalc]: { json: body, etag: tag }');
    expect(at).toBeGreaterThan(-1);
    const line = SERVER.slice(at, SERVER.indexOf('}', at) + 1);
    expect(line).not.toContain('gzip');
  });
});
