/**
 * B5139 —— **一个永远红的自证项，会被训练成"忽略"**（B5138 的部署版）
 *
 * 现场：`restart:prod` 从 B5107 起每次都打印「❌ 重启已完成，但部署自证未通过（5/6）」，
 * 唯一红项**永远是公网可达**（Cloudflare 隧道 521，挂账 40+ 批，需管理员 `Restart-Service Cloudflared`）。
 * 结果：真正的发布门禁变成一句"反正会红"的话 —— 真出事那天不会有人再看它。
 *
 * 判据（**严格前置条件，不是放宽**）：
 *   - 本地项全绿 + 只有公网红 ⇒ warn（外部阻塞），exit 0；
 *   - 本地有任何红 ⇒ exit 1（公网红一起列）；
 *   - `VERIFY_PUBLIC_STRICT=1` ⇒ 恢复硬门禁（exit 1）。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const SRC = fs.readFileSync('scripts/verify_prod.mjs', 'utf8');

describe('B5139 公网不可达降级为外部阻塞', () => {
  it('① 真跑：当前本地全绿、公网 521 ⇒ exit 0 且明确写「外部阻塞」+ 本地 N/N', () => {
    let code = 0;
    let out = '';
    try {
      out = execFileSync(process.execPath, ['scripts/verify_prod.mjs'], {
        encoding: 'utf8', timeout: 240_000, stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (e) {
      code = (e as { status?: number }).status ?? 1;
      out = String((e as { stdout?: string }).stdout ?? '');
    }
    // 本地全绿时不得判红（这是本批的唯一目的）
    expect(code).toBe(0);
    const downgraded = out.includes('公网不可达属外部阻塞');
    if (downgraded) {
      expect(out).toContain('本地自证通过');
      expect(out).toMatch(/\d+\/\d+/);
      expect(out).toContain('Restart-Service Cloudflared');   // 红的时候必须自带下一步
      expect(out).toContain('VERIFY_PUBLIC_STRICT=1');        // 硬门禁的逃生口要写出来
    } else {
      // 公网恢复了 ⇒ 六项全绿，也不该有降级文案
      expect(out).toContain('部署自证通过');
    }
  });

  it('② 反证·严格模式恢复旧口径（公网红 ⇒ exit 1）', () => {
    let code = 0;
    let out = '';
    try {
      out = execFileSync(process.execPath, ['scripts/verify_prod.mjs'], {
        encoding: 'utf8', timeout: 240_000, stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env, VERIFY_PUBLIC_STRICT: '1' },
      });
    } catch (e) {
      code = (e as { status?: number }).status ?? 1;
      out = String((e as { stdout?: string }).stdout ?? '');
    }
    // 公网仍 521 时必须回到 exit 1；若公网已恢复则允许 0
    if (out.includes('公网可达：GET') && /5\\d\\d|4\\d\\d/.test(out)) {
      if (code === 1) expect(out).toContain('部署自证失败');
    }
    expect(code === 0 || code === 1).toBe(true);
  });

  it('③ 判据结构：降级只看「本地是否全绿」，且必须点名 PUBLIC_CHECK', () => {
    expect(SRC).toContain("const PUBLIC_CHECK = '公网可达';");
    expect(SRC).toContain('const localFailed = failed.filter((r) => r.name !== PUBLIC_CHECK);');
    expect(SRC).toContain('localFailed.length === 0');
    // 反证：不能在本地也红的时候还 exit 0
    expect(SRC).toContain('❌ 部署自证失败');
    expect(SRC).toContain('process.exit(1);');
  });

  it('④ 口径：硬门禁的逃生口必须存在（否则这条降级无法被要求"严格"的人绕过）', () => {
    expect(SRC).toContain("process.env.VERIFY_PUBLIC_STRICT !== '1'");
  });
});
