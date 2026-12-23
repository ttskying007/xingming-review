import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { normalizeBaseUrl } from '../../server/llm_client.ts';

/**
 * B3519 — AI 链路三处修复（这才是「AI 解读失败」的真因链）
 *
 * 实测发现（2026-10-23 凌晨）：
 *   ① `/api/interpret`（前端 `useAiInterpretation` 在用）与 `/api/verify` 的请求体是整份报告（15.5MB）
 *      → 全局 10MB parser 下**永远 413**（用户看到「AI 命理大模型解读失败」）；
 *   ② 放宽后暴露出上游问题：主端点 apinex 免费模型 **402「Daily check-in required」**、备端点 xkiro 因
 *      **`http://` 写成明文** 直接拿到 Cloudflare **301 HTML**；且其登记模型在该站全部 404/403；
 *   ③ 故障转移只对 429 生效，401/402/403 直接抛给用户。
 *
 * 修复：路由级 40mb（`/api/interpret`、`/api/verify`）+ baseUrl 归一化（非本机 http→https）+
 *      401/402/403 也参与跨端点故障转移 + config 里 xkiro 改 https 并换上实测可用的 `mistralai/ministral-14b`。
 *
 * 实测结果（dist :3133）：payload 15,512,187B → `/api/interpret` **200 / 11,551ms / 569 字符解读正文**。
 */
const root = resolve(__dirname, '../..');
const read = (p: string) => readFileSync(resolve(root, p), 'utf8');
const EVIDENCE = resolve(root, 'docs/evidence/_tmp_b3519_interpret_after_fix.json');

describe('B3519 AI 链路韧性', () => {
  it('锁1：baseUrl 归一化——外部 http 升级 https，本机保持原样', () => {
    expect(normalizeBaseUrl('http://api.xkiro.com/v1')).toBe('https://api.xkiro.com/v1');
    expect(normalizeBaseUrl('http://localhost:11434/v1')).toBe('http://localhost:11434/v1');
    expect(normalizeBaseUrl('http://127.0.0.1:8080/v1/')).toBe('http://127.0.0.1:8080/v1');
    expect(normalizeBaseUrl('https://api.apinex.bond/v1')).toBe('https://api.apinex.bond/v1');
  });

  it('锁2：401/402/403/404 也触发跨端点故障转移（两条重试路径都要有）', () => {
    const s = read('server/llm_client.ts');
    expect(s).toContain('const ENDPOINT_SWITCH_STATUS = [401, 402, 403, 404]');
    expect(s).toContain('function isEndpointBlocked');
    // 流式 + 非流式（withRetry）两条路径
    const hits = (s.match(/isRateLimited\(err\) \|\| isEndpointBlocked\(err\)/g) ?? []).length;
    expect(hits).toBeGreaterThanOrEqual(2);
  });

  it('锁3：config 里不得再出现「外部明文 http」baseUrl（301 事故根因）', () => {
    const cfg = JSON.parse(read('server/data/config.json'));
    const urls: string[] = [];
    if (cfg.llm?.baseUrl) urls.push(cfg.llm.baseUrl);
    for (const e of cfg.llm?.endpoints ?? []) if (e.baseUrl) urls.push(e.baseUrl);
    for (const u of urls) {
      const isLocal = /localhost|127\.0\.0\.1|::1/.test(u);
      if (!isLocal) expect(u.startsWith('http://'), `外部端点不得用明文 http：${u}`).toBe(false);
    }
  });

  it('锁4：/api/interpret 与 /api/verify 在 40mb 清单内（B3520 起为 REPORT_BODY_ROUTES 统一挂载）', () => {
    const s = read('server.ts');
    const listIdx = s.indexOf('const REPORT_BODY_ROUTES = [');
    expect(listIdx).toBeGreaterThan(-1);
    const list = s.slice(listIdx, listIdx + 400);
    expect(list).toContain('"/api/interpret"');
    expect(list).toContain('"/api/verify"');
    expect(s).toContain('app.use(route, express.json({ limit: "40mb" }))');
  });

  it('锁5：端到端证据在案——interpret 现在真的返回解读正文', () => {
    expect(existsSync(EVIDENCE)).toBe(true);
    const j = JSON.parse(readFileSync(EVIDENCE, 'utf8'));
    expect(j.status).toBe(200);
    expect(j.payloadChars).toBeGreaterThan(15_000_000);
    expect(j.interpretationChars).toBeGreaterThan(100);
    expect(j.ok).toBe(true);
  });
});
