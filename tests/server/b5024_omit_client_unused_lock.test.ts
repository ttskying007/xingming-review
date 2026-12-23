import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * B5024 —— **`?omit=` 目前"客户端 0 引用"**，这个事实要钉住
 *
 * 由来（B5022 校验决策页时顺手查的）：决策页 ① 说"能力已实现并可缓存，**默认仍是全量**"。
 * 实测全仓 `src/**` 搜 `omit=` **0 命中** ⇒ 真实用户从未用过这条裁剪（10.72MB → 3.17MB 的收益**目前拿不到**）。
 *
 * 这条锁的意义**不是防 bug**，而是"结论不许悄悄过期"：
 * 一旦有人启用裁剪（客户端开始传 `omit=`），本锁会红 ⇒ 强制同步更新决策页 ① 与 ⑥ 的实测数字。
 * 与 `b3833`（UI 长出"重新排盘"入口时会红）是同一种用法。
 */

const walk = (dir: string, out: string[] = []): string[] => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { walk(p, out); continue; }
    if (/\.(ts|tsx)$/.test(e.name)) out.push(p.split(path.sep).join('/'));
  }
  return out;
};

describe('B5024 ?omit= 的客户端使用状态', () => {
  it('① 服务端能力就绪：白名单两字段 + 不传即不裁剪', () => {
    const s = fs.readFileSync('server.ts', 'utf8');
    expect(s).toContain("const OMIT_ALLOWLIST = new Set(['periodReading', 'lifecycleReport'])");
    expect(s).toContain('if (!omit.length) return obj;');
  });

  it('② **当前**客户端 0 引用（默认全量 ⇒ 用户在拿 10.72MB）', () => {
    const hits = walk('src').filter((f) => /omit=/.test(fs.readFileSync(f, 'utf8')));
    expect(hits, `已有人启用裁剪：${hits.join(', ')} —— 请同步更新决策页 ① 与实测数字，然后放宽本锁`).toEqual([]);
  });

  it('③ 决策页如实写着"默认仍是全量"（与 ② 一致）', () => {
    const s = fs.readFileSync('docs/待裁定_六项产品决定_20261124.md', 'utf8');
    expect(s).toContain('默认仍是全量');
  });

  it('④ 反证：判据不是恒真 —— 造一个含 omit= 的字符串必须被识别', () => {
    const fake = "fetch('/api/calculate?omit=periodReading')";
    expect(/omit=/.test(fake)).toBe(true);
  });
});
