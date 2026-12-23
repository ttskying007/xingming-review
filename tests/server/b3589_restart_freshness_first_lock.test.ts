/**
 * B3589 锁：`restart:prod` **必须先检查新鲜度、再停进程**
 *
 * 事故（我自己踩的）：B3588 提交后我直接 `npm run restart:prod`，而那时还没 `npm run build`。
 * 原实现是「先 SIGTERM 停掉线上进程 → 再交给 start_prod 做新鲜度闸门」→ start 拒绝启动 →
 * **站点直接下线**（`3000=000`），而且 pid 文件已删，再跑一次只会得到"找不到 prod.pid"。
 * 也就是说：一个本该"什么都不做"的检查，把线上停了。
 *
 * 现在：新鲜度检查前置于任何 kill 动作，不新鲜就当场退出并说明"线上未被动过"。
 */
import fs from 'node:fs';
import { describe, it, expect } from 'vitest';
import { execFileSync, spawn } from 'node:child_process';
import { readFileSync, existsSync, writeFileSync, rmSync, statSync, utimesSync } from 'node:fs';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import net from 'node:net';

const ROOT = process.cwd();
const SRC = readFileSync(path.join(ROOT, 'scripts', 'restart_prod.mjs'), 'utf8');

describe('B3589 restart:prod 新鲜度前置', () => {
  it('锁1：新鲜度检查出现在 SIGTERM 之前（顺序即语义）', () => {
    const freshAt = SRC.indexOf('checkBuildFreshness');
    const killAt = SRC.indexOf("process.kill(pid, 'SIGTERM')");
    expect(freshAt).toBeGreaterThan(-1);
    expect(killAt).toBeGreaterThan(-1);
    expect(freshAt).toBeLessThan(killAt);
    expect(SRC).toContain('已放弃重启');
  });

  it('锁2：构建陈旧时真跑一次——退出码 1、提示"线上未被动过"，且**假生产进程仍然活着**', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'b3589-'));
    const pidFile = path.join(dir, 'prod.pid');
    // 假生产进程：**必须真的监听端口**——B3613 起，restart 会先探端口：
    // 端口无人监听 = "站点已下线" → 走恢复分支（不再拒绝），那就测不到"保护线上"的语义了。
    // B3632：**端口动态分配**（原来硬编码 3199——整域串行时与别的用例抢端口，抢输了假进程直接退出，
    // 于是 restart 走"站点已下线"恢复分支 exit 0，用例变成假红）。子进程 listen(0) 后把端口打印出来。
    const fake = spawn(
      process.execPath,
      ['-e', "const s=require('net').createServer();s.listen(0,()=>console.log(s.address().port));"],
      { stdio: ['ignore', 'pipe', 'ignore'], detached: false },
    );
    const fakePort = await new Promise<number>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('假生产进程 5s 内未打印端口')), 5000);
      fake.stdout.once('data', (d) => { clearTimeout(timer); resolve(Number(String(d).trim())); });
    });
    // 等它真的 accept（最多 5s），否则测的就不是"有进程"这一分支
    let listening = false;
    for (let i = 0; i < 50; i += 1) {
      const ok = await new Promise((resolve) => {
        const s = net.connect({ port: fakePort, host: '127.0.0.1' });
        s.once('connect', () => { s.destroy(); resolve(true); });
        s.once('error', () => resolve(false));
      });
      if (ok) { listening = true; break; }
      await new Promise((r) => setTimeout(r, 100));
    }
    expect(listening, '假生产进程必须真的在监听（否则测的是"站点已下线"分支）').toBe(true);
    writeFileSync(pidFile, String(fake.pid));
    const alive = () => { try { process.kill(fake.pid!, 0); return true; } catch { return false; } };

    // B3728 起，**只推 mtime 不再算"陈旧"**（内容级兜底会判新鲜：git 重写文件也会刷新 mtime，
    // 用它当"改没改"的证据会天天假红）。所以这里改成"真改内容"——构建输入变脏，才必须拒绝重启。
    const input = path.join(ROOT, 'src', 'App.tsx');
    const original = statSync(input);
    const originalSource = fs.readFileSync(input, 'utf8');
    let code = 0;
    let out = '';
    try {
      fs.writeFileSync(input, originalSource + String.fromCharCode(10) + '// b3589 staleness probe' + String.fromCharCode(10), 'utf8');
      const future = new Date(Date.now() + 10 * 60_000);
      utimesSync(input, future, future);
      try {
        out = execFileSync(process.execPath, ['scripts/restart_prod.mjs'], {
          cwd: ROOT, encoding: 'utf8', timeout: 60_000,
          env: { ...process.env, PROD_PID_FILE: pidFile, PORT: String(fakePort) },
        });
      } catch (e) {
        code = (e as { status?: number }).status ?? -1;
        out = `${(e as { stdout?: string }).stdout ?? ''}${(e as { stderr?: string }).stderr ?? ''}`;
      }
      expect(code).toBe(1);
      expect(out).toContain('已放弃重启');
      expect(out).toContain('未被动过');
      expect(alive(), '陈旧时不得停掉线上进程').toBe(true);
      expect(existsSync(pidFile), '不得删 pid 文件').toBe(true);
    } finally {
      try { fs.writeFileSync(input, originalSource, 'utf8'); } catch { /* 忽略 */ }
      try { utimesSync(input, original.atime, original.mtime); } catch { /* 忽略 */ }
      try { process.kill(fake.pid!, 'SIGKILL'); } catch { /* 已退出 */ }
      rmSync(dir, { recursive: true, force: true });
    }
  }, 120_000);
});
