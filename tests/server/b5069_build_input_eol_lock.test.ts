/**
 * B5069 —— **构建输入的行尾必须是 LF**（B5012 的同一根因，第二个受害者）
 *
 * 现场（2026-11-25）：为改 `build:inplace` 跑了一次 `git checkout -- package.json`，
 * 新鲜度闸门立刻红：`dist 的输入指纹与当前源码不一致（变化 1；例：package.json）`。
 * 查证：
 * ```
 * git show HEAD:package.json 的 sha1 = 1ba7a40c…  ← 与 dist/build-inputs.json 记录**完全一致**
 * 工作区 package.json 的 sha1     = 256c3b90…  ← 只差在**行尾**（CRLF）
 * ```
 * 根因：`core.autocrlf=true` 会在 checkout 时把 LF 写成 CRLF，而新鲜度闸门比的是**工作区字节**（B4335：mtime 不是内容）。
 * 而反过来把工作区改回 LF 后，`git status` 又报 M（git 期待 CRLF）—— **两者不能同时满足**。
 *
 * 处置：在 SCM 层钉死构建输入的行尾（`.gitattributes` → `text eol=lf`），只钉最常被重写的两个
 * （`package.json` / `package-lock.json`；其余输入当前是 CRLF 且与构建一致，一次性全改会让 1,588 个指纹全红）。
 *
 * 本锁同时守住**真正的不变量**：**所有构建输入的工作区都必须与 index 一致**（`git status` 干净），
 * 否则"同一次提交、checkout 前后指纹不同"这类假红会再次出现。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const git = (args: string[]) =>
  execFileSync('git', args, { encoding: 'utf8', timeout: 120_000 });

describe('B5069 构建输入行尾必须 LF（否则新鲜度闸门假红）', () => {
  it('锁1：`.gitattributes` 把 package.json / package-lock.json 钉成 eol=lf', () => {
    const attr = fs.readFileSync('.gitattributes', 'utf8');
    expect(attr).toContain('package.json text eol=lf');
    expect(attr).toContain('package-lock.json text eol=lf');
    expect(attr).toContain('B5069');
  });

  it('锁2：git 真的认（check-attr 返回 lf，且工作区是 lf）', () => {
    expect(git(['check-attr', 'eol', '--', 'package.json']).trim()).toContain('lf');
    const eol = git(['ls-files', '--eol', '--', 'package.json', 'package-lock.json']);
    // 形如 `i/lf    w/lf    attr/text eol: lf` —— 工作区必须 lf（若 w/crlf 就说明 checkout 会再翻）
    expect(eol).toMatch(/w\/lf/);
    expect(eol).not.toMatch(/w\/crlf/);
  });

  it('锁3（真不变量）：**全部构建输入**的工作区都与 index 一致', () => {
    // 直接问 git：这些文件有没有未暂存的改动。非空 ⇒ 下一次 checkout 就会改变指纹。
    const dirty = git(['status', '--porcelain', '--', 'package.json', 'package-lock.json', 'tsconfig.json', 'vite.config.ts', 'server.ts', 'index.html', 'src', 'server']).trim();
    expect(dirty, `构建输入有未暂存改动（会让指纹假红）：\n${dirty}`).toBe('');
  });

  it('锁4（反证）：去掉 eol 属性 ⇒ 同一个文件在 autocrlf 下会「脏」—— 这就是为什么要钉', () => {
    // 用 `git check-attr` 对**未钉**的文件做对照：它没有 eol 属性（attr 为空），
    // 于是 autocrlf 决定工作区行尾 ⇒ 一旦被 checkout/工具重写就会漂移。
    const attr = git(['check-attr', 'eol', '--', 'tsconfig.json']).trim();
    expect(attr).toContain('unspecified');
  });

  it('锁5：新鲜度闸门本身必须通过（这条才是用户感知）', () => {
    const out = execFileSync(process.execPath, ['scripts/check_build_freshness.mjs'], {
      encoding: 'utf8',
      timeout: 180_000,
    });
    expect(out).toContain('内容指纹一致');
  });
});
