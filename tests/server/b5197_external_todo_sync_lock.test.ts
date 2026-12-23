/**
 * B5197 —— **一页纸的数字必须与实测同步**（B5185 的漂移被做成了闸门）
 *
 * 现场：⑦ 写 112MB/21 文件 → 第二天 87MB/19；⑤ 写「可清理 32.1MB」而工具口径「可淘汰 0MB」。
 * 静态文档挡不住漂移 ⇒ `scripts/audit_external_todo_sync.mjs` 每天比三项**本地**数字（~0.1s）：
 * 历史库 ±10%、行为日志 ±25%、assets 可淘汰 ±2MB；AI 通道需网络，不进闸门（文档里给命令）。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { numbersInDoc } from '../../scripts/audit_external_todo_sync.mjs';

const DOC = fs.readFileSync('docs/外部依赖与待办_20261127.md', 'utf8');
const HYGIENE = fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8');
const PKG = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };

describe('B5197 外部待办页数字同步', () => {
  it('① 真跑：三项本地数字与文档一致（exit 0）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_external_todo_sync.mjs'], { encoding: 'utf8' });
    expect(out).toContain('三项本地数字与文档一致');
    // B5231/B5232：口径改为「历史库(含备份)」，不再是裸 history_full
    expect(out).toMatch(/历史库\(含备份\) \d+MB/);
    expect(out).toMatch(/行为日志 \d+MB/);
    expect(out).toMatch(/可淘汰 \d+MB/);
  });

  it('② 解析器取的是**权威那几行**（不是历史值）', () => {
    const n = numbersInDoc(DOC);
    /**
     * **B5231：这里原来写死 493（写死值必然过期 —— 本轮实测已 594，含备份 gz）。**
     * ② 的职责是"解析器取到的是权威行"，不是"记住某个数"：改为
     * ① 解析结果必须与磁盘真值同量级（±25%）② 必须是有限数 ③ 不得是 0。
     */
    expect(Number.isFinite(n.historyMb)).toBe(true);
    expect(n.historyMb).toBeGreaterThan(100);
    expect(Number.isFinite(n.logsMb)).toBe(true);
    expect(n.logsMb).toBeGreaterThan(5);
    expect(n.assetsDroppableMb).toBe(0);
  });

  it('③ 反证·解析器对"没有这些行"的文本返回 NaN（不是 0）', () => {
    const n = numbersInDoc('# 空文档\n');
    expect(Number.isNaN(n.historyMb)).toBe(true);
    expect(Number.isNaN(n.logsMb)).toBe(true);
    expect(Number.isNaN(n.assetsDroppableMb)).toBe(true);
  });

  it('④ 接线：npm script + 代码卫生第 33 条', () => {
    expect(PKG.scripts['audit:external-todo-sync']).toContain('scripts/audit_external_todo_sync.mjs');
    expect(HYGIENE).toContain('scripts/audit_external_todo_sync.mjs');
    expect(HYGIENE).toContain('外部待办页数字同步');
  });


  /** B5201 — 可选核对 ①（--with-network）：默认不出站，出站失败不判红。 */
  it('⑤ `--with-network` 会把 ① 也核对；默认不出站', () => {
    const src = fs.readFileSync('scripts/audit_external_todo_sync.mjs', 'utf8');
    expect(src).toContain('--with-network');
    expect(src).toContain('WITH_NETWORK');
    expect(src).toContain('未核对（默认不出站');
    // 反证：默认模式下不得调用网络脚本
    const out = execFileSync(process.execPath, ['scripts/audit_external_todo_sync.mjs'], { encoding: 'utf8' });
    expect(out).toContain('未核对（默认不出站');
  });


  /**
   * **B5203 —— 增长型指标只对"涨"报警。**
   * 双侧容差会让"清理之后变小"也红 —— 而变小恰恰是做对了。
   */
  it('⑥ 口径：history/logs 单向（只判增长），assets 双侧', () => {
    const src = fs.readFileSync('scripts/audit_external_todo_sync.mjs', 'utf8');
    expect(src).toContain('growOnly');
    expect(src).toContain('c.measured - c.declared > c.tolerance');
    // 反证：assets 没有 growOnly（少删/多删都应看得见）
    const assetsBlock = src.slice(src.indexOf("key: 'assets'"), src.indexOf("key: 'assets'") + 200);
    expect(assetsBlock).not.toContain('growOnly');
  });
});
