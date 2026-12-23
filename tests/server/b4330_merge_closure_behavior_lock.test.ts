/**
 * B4330 —— **合并侧闭包的行为锁**（B4329 只有静态断言）
 *
 * 现场（B4329，P0）：保留策略把旧面板 chunk 搬回 dist，而它引用的旧 `index-*.js` 已被淘汰
 * ⇒ 线上阴宅面板整块 `加载失败`（404 chunk）。静态断言只保证"代码里写了闭包"，**不保证它真的按预期工作**。
 *
 * 本锁用隔离目录跑**真实脚本**（`RETAIN_SNAP_DIR` + `DIST_DIR`），构造三份快照文件：
 *  - `panel-AAAAAAAA.js` → 引用不存在的 `index-BBBBBBBB.js` ⇒ **必须被跳过**
 *  - `panel-CCCCCCCC.js` → 引用快照内同样存在的 `index-DDDDDDDD.js` ⇒ **两份都必须被合并**
 *  - `orphan-EEEEEEEE.js` → 不引用任何东西 ⇒ 必须被合并（闭包自洽）
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

describe('B4330 保留合并的行为（闭包不全不合并）', () => {
  it('① 真跑 merge_retained_assets：悬空引用的旧文件被跳过，自洽的被合并', () => {
    const root = 'tests/fixtures/_audit_b4330';
    fs.mkdirSync(root, { recursive: true });
    const work = fs.mkdtempSync(path.join(root, 'case-'));
    const dist = path.join(work, 'dist');
    const snap = path.join(work, 'snap');
    fs.mkdirSync(path.join(dist, 'assets'), { recursive: true });
    fs.mkdirSync(snap, { recursive: true });

    // 新产物：只放 index.html 与一个占位 chunk
    fs.writeFileSync(path.join(dist, 'index.html'), '<script src="/assets/index-FRESH001.js"></script>');
    fs.writeFileSync(path.join(dist, 'assets', 'index-FRESH001.js'), 'export const a=1;');

    // 快照：三份旧文件
    fs.writeFileSync(path.join(snap, 'panel-AAAAAAAA.js'), 'import "./index-BBBBBBBB.js";');
    fs.writeFileSync(path.join(snap, 'panel-CCCCCCCC.js'), 'import "./index-DDDDDDDD.js";');
    fs.writeFileSync(path.join(snap, 'index-DDDDDDDD.js'), 'export const d=1;');
    fs.writeFileSync(path.join(snap, 'orphan-EEEEEEEE.js'), 'export const o=1;');

    execFileSync(process.execPath, ['scripts/merge_retained_assets.mjs'], {
      encoding: 'utf8',
      env: { ...process.env, DIST_DIR: dist, RETAIN_SNAP_DIR: snap, ASSET_RETAIN_DAYS: '7' },
    });

    const assets = new Set(fs.readdirSync(path.join(dist, 'assets')));
    // 悬空引用的 panel 不许进来
    expect(assets.has('panel-AAAAAAAA.js')).toBe(false);
    // 闭包自洽的一对必须都在
    expect(assets.has('panel-CCCCCCCC.js')).toBe(true);
    expect(assets.has('index-DDDDDDDD.js')).toBe(true);
    // 不引用任何东西的也必须合并（别把闭包判据做过头）
    expect(assets.has('orphan-EEEEEEEE.js')).toBe(true);
    // 快照目录被清理（脚本语义）
    expect(fs.existsSync(snap)).toBe(false);

    fs.rmSync(work, { recursive: true, force: true });
  });

  it('② 反证：把闭包校验关掉（模拟 B4329 之前）时，悬空文件会被合并进来', () => {
    // 用"闭包判据不存在"的等价条件演示：把所有引用都当作可满足 ⇒ candidate 全保留
    const snapFiles = ['panel-AAAAAAAA.js', 'index-DDDDDDDD.js'];
    const cur = new Set<string>();
    const candidate = new Set(snapFiles);
    // 旧行为：无校验 ⇒ 直接合并
    expect([...candidate]).toContain('panel-AAAAAAAA.js');
    // 新行为（B4329）：panel 引用缺失 index-BBBBBBBB ⇒ 被剔除
    const refsOf = (n: string) => (n.startsWith('panel') ? new Set(['index-BBBBBBBB.js']) : new Set<string>());
    let changed = true;
    while (changed) {
      changed = false;
      for (const f of [...candidate]) {
        if (![...refsOf(f)].every((r) => cur.has(r) || candidate.has(r))) { candidate.delete(f); changed = true; }
      }
    }
    expect(candidate.has('panel-AAAAAAAA.js')).toBe(false);
    // 反证的另一面：**无引用**的文件必须留下（否则会把"孤立的正常资源"也误删）
    expect(candidate.has('index-DDDDDDDD.js')).toBe(true);
    expect(candidate.size).toBe(1);
  });
});
