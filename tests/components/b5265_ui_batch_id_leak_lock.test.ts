/**
 * B5265 —— **UI 文本里的批次号（`Bxxxx`）也要清**
 *
 * B5264 清的是**引擎报告文本**（32→0）。同一类缺陷在 **组件 JSX** 里也有（实测 9 处）：
 * 八字四个小节标题「…（B1674 接通显示）」、紫微「（B2672 记级…）」、阴宅 3D「B1131 坡度流速模型…」、
 * 阴宅对话框「家族墓真值录入（B1222）」、后台 tooltip「B2598：…」、阴宅「数据完整性」tooltip「B2738 …」。
 * 用户/管理员都能看到 ⇒ 一并清掉，并上闸门防回潮。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const SRC = 'scripts/audit_ui_batch_id_leak.mjs';

describe('B5265 UI 批次号泄漏', () => {
  it('① 真跑：0 处（扫描 ≥200 个 .tsx）', () => {
    const out = execFileSync(process.execPath, [SRC], { encoding: 'utf8', timeout: 120_000 });
    expect(out).toMatch(/\*\*0\*\* 处/);
    const files = Number((/扫描 (\d+) 个/.exec(out) ?? [])[1]);
    expect(files).toBeGreaterThan(200);
  });

  it('② 反证：基线压到 -1 ⇒ 必须红（判据真的会响）', () => {
    let code = 0;
    try {
      execFileSync(process.execPath, [SRC, '--gate'], {
        encoding: 'utf8', timeout: 120_000, env: { ...process.env, UI_BATCH_ID_BASELINE: '-1' },
      });
    } catch (e) {
      code = (e as { status?: number }).status ?? 1;
    }
    expect(code).toBe(1);
  });

  it('③ 只查展示位置：注释里的批次号不算（否则会把 200+ 注释全当缺陷）', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain('isComment');
    expect(src).toContain("kind: 'jsx'");
    expect(src).toContain("kind: 'prop'");
    // 反证：`// B3314` 这种行首注释不得被计入（当前 0 就是证据）
  });

  it('③b 剥注释走单一真源（不写内联 startsWith 判断，B4880 纪律）', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain("from './lib/comment_strip.mjs'");
    expect(src).toContain('stripCommentLines');
    expect(src).not.toContain("startsWith('//')");
  });

  it('③c `--json` 出口可解析（B5238 棘轮口径）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_ui_batch_id_leak.mjs', '--json'], { encoding: 'utf8', timeout: 120_000 });
    const j = JSON.parse(out.slice(out.indexOf('{'))) as { files: number; leaks: number; baseline: number };
    expect(j.leaks).toBe(0);
    expect(j.baseline).toBe(0);
    expect(j.files).toBeGreaterThan(200);
  });

  it('④ 修过的几处仍在（防止被回滚）', () => {
    const bazi = fs.readFileSync('src/components/panels/BaziPanel.tsx', 'utf8');
    expect(bazi).not.toContain('（B1674 接通显示）');
    expect(bazi).toContain('古法富命四库查（渊海子平古法）');
    const yin = fs.readFileSync('src/components/panels/yin/YinToolbar.tsx', 'utf8');
    expect(yin).toContain('家族墓真值录入');
    expect(yin).not.toContain('（B1222）');
  });
});
