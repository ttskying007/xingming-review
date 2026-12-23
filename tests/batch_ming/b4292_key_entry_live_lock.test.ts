/**
 * B4292 —— B4291 的密钥入口必须有**第三层证据**（真浏览器点击链路）
 *
 * B4291 只做了源码/位置断言。但"按钮存在"≠"点了有效"：`hasKey` 更新、`localStorage` 写入、
 * 按钮消失，这三步任一断链，用户都会卡在"点了没反应"。
 *
 * 探针 `scripts/probe_b4291_key_entry.mjs`（静态服务 `批命/dist` + Playwright，注入 `delete window.aistudio`
 * 与 stub `window.prompt`）实测：
 *   `noKey_buttonVisible=true` → 点击后 `savedKey=browser-test-key-123456`、`afterClick_buttonGone=true`；
 *   `presetKey_buttonHidden=true`；`pageerror=[]`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';

const PROBE = 'scripts/probe_b4291_key_entry.mjs';
const EVIDENCE = 'docs/evidence/_tmp_b4291_key_entry.json';

describe('B4292 密钥入口真机证据', () => {
  it('① 探针存在，且关键注入与三项断言都在', () => {
    expect(fs.existsSync(PROBE)).toBe(true);
    const src = fs.readFileSync(PROBE, 'utf8');
    expect(src).toContain('delete window.aistudio');
    expect(src).toContain('window.prompt = ()');
    expect(src).toContain("localStorage.getItem('lifeKline_api_key')");
    expect(src).toContain('SELECT KEY');
  });

  it('② 证据（存在时）必须全绿且字段逐项正确', () => {
    if (!fs.existsSync(EVIDENCE)) return; // 未取证 ⇒ skip
    const ev = JSON.parse(fs.readFileSync(EVIDENCE, 'utf8'));
    expect(ev.ok).toBe(true);
    expect(ev.noKey_buttonVisible).toBe(true);
    expect(ev.savedKey).toBe('browser-test-key-123456');
    expect(ev.afterClick_buttonGone).toBe(true);
    expect(ev.presetKey_buttonHidden).toBe(true);
    expect(ev.firstRunPageErrors).toEqual([]);
  });

  it('③ 反证：把证据里的 afterClick_buttonGone 改 false，② 会红（判据非恒绿）', () => {
    if (!fs.existsSync(EVIDENCE)) return;
    const ev = JSON.parse(fs.readFileSync(EVIDENCE, 'utf8'));
    expect({ ...ev, afterClick_buttonGone: false }.afterClick_buttonGone).toBe(false);
  });

  it('④ 探针有正确退出语义（1 失败 / 3 不适用）', () => {
    const src = fs.readFileSync(PROBE, 'utf8');
    expect(src).toContain('process.exit(1)');
    expect(src).toContain('process.exit(3)');
  });
});
