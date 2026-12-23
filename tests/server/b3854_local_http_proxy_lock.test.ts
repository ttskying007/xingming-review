/**
 * B3854 — 回环请求必须绕过本机代理（否则测到的是代理的 502）
 *
 * 现场：用 `curl http://127.0.0.1:3000/api/dem/copernicus` 得到 **502 / 0.24s / 0 字节**，
 * 一度判断"出站全挂、熔断打开"。实际是本机 `HTTP_PROXY=http://127.0.0.1:7897`（Clash）
 * 把**回环请求**也转给了代理（响应头 `Proxy-Connection: keep-alive` 是线索）。
 * `--noproxy '*'` 后：copernicus **200/0.32s/28KB**、terrarium 瓦片 **200/1.53s/56KB**、
 * `POST /api/dem/elevation` **200/13ms**（`{"source":"cache","cache":"hit"}`）。
 * ⇒ 当时的"出站故障"整条是**我自己的测量方式**造成的假信号。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

describe('B3854 回环 HTTP 与代理', () => {
  it('锁1：脚本里对回环发 curl 必须带 --noproxy（真跑检查器）', () => {
    const out = execFileSync(process.execPath, ['scripts/check_local_http_no_proxy.mjs'], { encoding: 'utf8' });
    expect(out).toContain('✓');
  });

  it('锁2：检查器能抓到违规（**反证**：临时写一个违规文件必须 exit 1）', () => {
    const dir = 'scripts/_tmp_b3854_probe';
    fs.mkdirSync(dir, { recursive: true });
    const bad = `${dir}/bad.mjs`;
    fs.writeFileSync(bad, "execFileSync('curl', ['http://127.0.0.1:3000/api/health']);" + String.fromCharCode(10));
    try {
      let code = 0;
      try {
        execFileSync(process.execPath, ['scripts/check_local_http_no_proxy.mjs'], { stdio: 'pipe' });
      } catch (e) {
        code = (e as { status?: number }).status ?? 1;
      }
      expect(code).toBe(1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('锁3：判定口径写清"义务方"——Node fetch 不读代理 env，curl 必须显式绕过', () => {
    const src = fs.readFileSync('scripts/check_local_http_no_proxy.mjs', 'utf8');
    expect(src).toContain("--noproxy '*'");
    expect(src).toContain('undici');
    expect(src).toContain('Proxy-Connection');
  });
});
