/**
 * B3725 锁：**"我们自己写的中文引导"原样显示，"上游/库的异常原文"走指纹**
 *
 * 前端原有 18 处 `setError(err.message)`。不能一刀切换成"已记录"——
 * 多数是我们主动抛的中文校验语（"请先选择坐山"），那正是用户最需要看的；
 * 但引擎抛的 `TypeError: Cannot read properties of undefined` 不该上屏。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { softErrorMessage, fingerprintError } from '../../src/utils/error_fingerprint.ts';

describe('B3725 软错误文案', () => {
  it('锁1：中文引导**原样保留**（不吞掉用户能行动的提示）', () => {
    expect(softErrorMessage('住宅布局', new Error('请先选择坐山'))).toBe('请先选择坐山');
    expect(softErrorMessage('户型识别', new Error('图片里没有识别到墙体，请换一张'))).toBe('图片里没有识别到墙体，请换一张');
  });

  it('锁2：英文/库异常 → 通用文案 + 错误码，**不含原文**', () => {
    const msg = softErrorMessage('住宅布局', new TypeError("Cannot read properties of undefined (reading 'schools')"));
    expect(msg).toContain('过程出现异常');
    expect(msg).toContain('错误码');
    expect(msg).not.toContain('Cannot read');
  });

  it('锁3：带路径/栈帧的消息一律指纹化（防泄露）', () => {
    const withPath = softErrorMessage('阴宅分析', new Error('ENOENT: open ' + String.fromCharCode(68,58,92) + 'data' + String.fromCharCode(92) + 'x.tif'));
    expect(withPath).not.toContain('D:');
    expect(withPath).toContain('错误码');
    const withFrame = softErrorMessage('分析', new Error('at foo (bar.js:1:2)'));
    expect(withFrame).toContain('过程出现异常');
  });

  it('锁4：上游状态码保留（多少号），但不显示内部细节', () => {
    const msg = softErrorMessage('阳宅分析', new Error('HTTP 429'));
    expect(msg).toContain('HTTP 429');
    expect(msg).toContain('错误码');
    const e500 = softErrorMessage('阳宅分析', new Error('500 Internal Server Error'));
    expect(e500).toContain('HTTP 500');
    expect(e500).not.toContain('Internal Server Error');
  });

  it('锁5：前端不再有裸 `setError(err.message)`（除 2 处有意保留）', () => {
    const root = path.join(process.cwd(), 'src');
    const ALLOW = ['components/admin/AdminPage.tsx', 'components/panels/yin/useCesiumScene.ts'];
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const name of fs.readdirSync(dir)) {
        const p = path.join(dir, name);
        const st = fs.statSync(p);
        if (st.isDirectory()) { walk(p); continue; }
        if (!/\.(ts|tsx)$/.test(name)) continue;
        const rel = path.relative(root, p).split(path.sep).join('/');
        if (rel === 'utils/error_fingerprint.ts' || ALLOW.includes(rel)) continue;
        const src = fs.readFileSync(p, 'utf8');
        if (/setError(Status)?\([^)]*\.message/.test(src)) offenders.push(rel);
      }
    };
    walk(root);
    expect(offenders).toEqual([]);
  });
});
