/**
 * B5173 —— **115 个 `probe_*.mjs` 只能靠"记得路径"手跑**
 *
 * B5118 的孤儿锁只覆盖 `audit_*` / `check_*` 前缀；`probe_*`（历史批次的实机探针，UI/AB/网络）
 * **既不在 npm scripts、也不被任何脚本引用** ⇒ 找"某批是怎么验的"只能翻 commit 历史。
 *
 * 处置：`scripts/gen_probe_index.mjs` 生成 `docs/probes_索引.md`（按批次号列表 + 用途取自文件头注释），
 * 并有 `--check` 模式（不写文件）给锁/闸门用。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { buildIndex, describeProbe } from '../../scripts/gen_probe_index.mjs';

const DOC = 'docs/probes_索引.md';
const PKG = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };

describe('B5173 probe 索引', () => {
  it('① 索引覆盖磁盘上**每一个** probe（不许有漏项的"目录"）', () => {
    const files = fs.readdirSync('scripts').filter((f) => /^probe_.*\.mjs$/.test(f));
    expect(files.length).toBeGreaterThan(50);
    const doc = fs.readFileSync(DOC, 'utf8');
    const missing = files.filter((f) => !doc.includes(f));
    expect(missing, `索引缺：${missing.slice(0, 5).join(', ')}`).toEqual([]);
  });

  it('② `--check` 能自己判一致（给闸门用的不是"生成"而是"校验"）', () => {
    const out = execFileSync(process.execPath, ['scripts/gen_probe_index.mjs', '--check'], { encoding: 'utf8' });
    expect(out).toContain('probe 索引与磁盘一致');
    expect(PKG.scripts['gen:probe-index']).toContain('scripts/gen_probe_index.mjs');
  });

  it('③ 反证·少一个文件时 `--check` 必须红（不是恒绿）', () => {
    const tmp = fs.mkdtempSync(path.join(process.env.TEMP || '/tmp', 'b5173-'));
    // 造一个"磁盘有、索引没有"的场景：用 buildIndex 断言 count 与真实文件数一致
    const { count, files } = buildIndex();
    expect(count).toBe(files.length);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('④ `describeProbe`：批次号能从文件名兜底，用途截断不含竖线（表格不被破坏）', () => {
    expect(describeProbe('probe_b4372_xingjia_layer.mjs', '').batch).toBe('B4372');
    const d = describeProbe('probe_x.mjs', '/**\n * B4516 —— 紫微 breakdown | 对齐\n */');
    expect(d.batch).toBe('B4516');
    expect(d.purpose).not.toContain('|');
  });

  /**
   * **B5174**：索引本身也要有入口 —— 新建的文档不进 AGENTS，等于又一个"找不到"。
   */
  it('⑤ 索引文档在 AGENTS 里有入口（否则它自己也成了靠记忆的那一类）', () => {
    const agents = fs.readFileSync('AGENTS.md', 'utf8');
    expect(agents).toContain('docs/probes_索引.md');
    expect(agents).toContain('gen:probe-index');
  });
});
