/**
 * B3676 锁：**发布物自洽**——`dist/index.html` 引用的每个本地资源都必须真的存在
 *
 * 缺口：B3608/B3634 的发布顺序是「先拷非指针文件 → 最后原子替换指针 → 再清理旧文件」。
 * 顺序本身对，但它意味着 index.html 可能**先于某个 chunk 生效**（或清理阶段误删），
 * 后果是**白屏**：浏览器拿到 index.html，却 404 掉它引用的 `assets/*.js`。
 * 现有闸门只检查「index.html 存在且 >200B」，**没有任何一步检查"它引用的东西在不在"**。
 *
 * 本锁：①真跑脚本（对当前 dist 必须 0）；②**反证**：造一个临时 dist（index.html 引用不存在的 chunk）
 * 必须退出码 1 且报缺失；③脚本已接进 preflight（门禁的一部分，不是"建议跑一下"）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const SCRIPT = path.join(ROOT, 'scripts', 'check_dist_assets.mjs');
const PRE = fs.readFileSync(path.join(ROOT, 'scripts', 'preflight.mjs'), 'utf8');

const runScript = (dir: string) => {
  try {
    const out = execFileSync(process.execPath, [SCRIPT, '--json'], {
      cwd: ROOT, encoding: 'utf8', env: { ...process.env, DIST_DIR: dir },
    });
    return { code: 0, json: JSON.parse(out.trim()) };
  } catch (e) {
    const err = e as { status?: number; stdout?: string };
    let json: unknown = null;
    try { json = JSON.parse(String(err.stdout ?? '').trim()); } catch { /* 保留 null */ }
    return { code: err.status ?? -1, json: json as Record<string, unknown> | null };
  }
};

describe('B3676 发布物自洽', () => {
  it('锁1：当前 dist 自洽（真跑，退出码 0，引用数 > 0）', () => {
    const r = runScript('dist');
    expect(r.code).toBe(0);
    expect(Number((r.json as { checked?: number })?.checked ?? 0)).toBeGreaterThan(0);
  });

  it('锁2（反证）：index.html 引用不存在的 chunk → 必须失败并列出缺失项', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b3676-'));
    fs.mkdirSync(path.join(dir, 'assets'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'assets', 'ok.js'), '// ok', 'utf8');
    fs.writeFileSync(path.join(dir, 'index.html'),
      '<html><head><script src="/assets/ok.js"></script><script src="/assets/missing-xyz.js"></script></head></html>', 'utf8');
    const r = runScript(dir);
    expect(r.code).toBe(1);
    const missing = (r.json as { missing?: string[] })?.missing ?? [];
    expect(missing).toContain('/assets/missing-xyz.js');
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('锁3：外链与 /api/ 不算缺失（不许把接口地址当静态文件）', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b3676b-'));
    fs.mkdirSync(path.join(dir, 'assets'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'assets', 'ok.js'), '// ok', 'utf8');
    fs.writeFileSync(path.join(dir, 'index.html'),
      '<link href="https://cdn.example.com/x.css"><script src="/assets/ok.js"></script><img src="/api/whatever.png">', 'utf8');
    expect(runScript(dir).code).toBe(0);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('锁4：已接进 preflight（门禁的一部分）', () => {
    expect(PRE).toContain('check_dist_assets.mjs');
    expect(PRE).toContain('发布物自洽');
  });
});
