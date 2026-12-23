/**
 * B5105 —— **批命 ⇄ 主应用 的 HTTP 契约，从来没被锁过**
 *
 * 台账 2026-08-03 那条（B3）是**人工核对**过一次：“批命 fetch `/api/customer-profile?phone=` +
 * `X-Profile-Token` ≡ `server/routes/customer_profile.ts` 路由路径+鉴权头 ✓” ——
 * 但**没有任何锁**。而这类契约最容易单边改：改个路径或换个头名，两边都"自己编译通过"，
 * 运行时只是静默 404/401（B5104 刚证明这条链的失败长什么样）。
 *
 * 本锁把四件事对到一起：
 * 1. 路径：`/api/customer-profile`、`/api/knowledge/identify` —— server 侧 `router.get(...)` 与批命侧 `fetch(...)` 必须一致；
 * 2. 鉴权头：server 读 `x-profile-token`，批命发 `X-Profile-Token`（HTTP 头大小写不敏感，但字面必须能对上）；
 * 3. 9 位以上：**两边都得承认“未配置时会 401/404”**，由批命本地拦（B5104）；
 * 4. 反证：这些字面量不是“随便一个字符串”——它们必须真的出现在各自的实现文件里（不是只在文档里）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const read = (p: string) => fs.readFileSync(p, 'utf8');

const SERVER_PROFILE = read('server/routes/customer_profile.ts');
const SERVER_KB = read('server/routes/knowledge_base.ts');
const APP = read('批命/App.tsx');
const KB_CLIENT = read('批命/services/knowledgeService.ts');

describe('B5105 批命 ⇄ 主应用 HTTP 契约', () => {
  it('① 路径两端一致：`/api/customer-profile` 与 `/api/knowledge/identify`', () => {
    // server 侧注册
    expect(SERVER_PROFILE).toContain("'/api/customer-profile'");
    expect(SERVER_KB).toContain("'/api/knowledge/identify'");
    // 批命侧调用
    expect(APP).toContain('/api/customer-profile?phone=');
    expect(KB_CLIENT).toContain('/api/knowledge/identify?text=');
  });

  it('② 鉴权头两端一致：`X-Profile-Token`（server 按小写读，HTTP 头大小写不敏感）', () => {
    expect(SERVER_PROFILE.toLowerCase()).toContain("['x-profile-token']".toLowerCase());
    expect(APP).toContain("'X-Profile-Token'");
    expect(KB_CLIENT).toContain("'X-Profile-Token'");
    /**
     * 反证：不许偷偷换成别的头名。
     * 注意：`'Profile-Token'` 是 `'X-Profile-Token'` 的**子串** ——
     * 直接 `not.toContain` 会永远失败（B5086 的 `inauspicious.push` 同一个坑）。
     * 所以改成：①头名必须**恰好**是 `X-Profile-Token`（带 X- 前缀、闭合引号）；②不许出现别的鉴权头名。
     */
    expect(APP).toContain("'X-Profile-Token': PROFILE_TOKEN");
    expect(KB_CLIENT).toContain("'X-Profile-Token': token");
    for (const src of [APP, KB_CLIENT]) {
      expect(src).not.toMatch(/'X-(Profile-Key|Api-Key|Auth-Token)'/);
      expect(src).not.toMatch(/'Authorization'\s*:/);
    }
  });

  it('③ 未配置时的语义两端一致：server 会 401/404，批命必须本地先拦（B5104）', () => {
    // server：令牌不符 → 401；生产未配置 → 路由 404（注释与实现都在）
    expect(SERVER_PROFILE).toMatch(/401/);
    expect(SERVER_KB).toMatch(/404/);
    // 批命：未配置 token 时不发请求（守卫在 fetch 之前）
    const iGuard = APP.indexOf('profileChannelEnabled(PROFILE_TOKEN)');
    const iFetch = APP.indexOf('/api/customer-profile?phone=');
    expect(iGuard).toBeGreaterThan(-1);
    expect(iFetch).toBeGreaterThan(iGuard);
  });

  it('④ 反证·不是只在文档里：两个路径在实现文件里真出现（而不是仅注释）', () => {
    // 去掉行注释后仍必须有注册语句
    const strip = (s: string) => s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('*') && !l.trim().startsWith('//')).join(String.fromCharCode(10));
    expect(strip(SERVER_PROFILE)).toContain("get('/api/customer-profile'");
    expect(strip(SERVER_KB)).toContain("get('/api/knowledge/identify'");
  });
});
