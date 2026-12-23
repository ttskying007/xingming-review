/**
 * B5184 —— **把"只剩外部动作"的 7 件事压成一页**（`docs/外部依赖与待办_20261127.md`）
 *
 * 由来：126 批之后，剩余工作全部需要用户/账号/管理员动手，但它们散在：台账 1.6 万行、
 * 两份交接、`docs/待裁定_六项产品决定_20261124.md`、`docs/性能基线报告.md §0`…
 * 接手者要翻 5 个文件才知道"下一步到底做什么"。
 *
 * 本文件是**唯一入口**：每条都有 现象 → 证据命令 → 谁来做 → 做完怎么确认。
 * 锁保证：① 7 条都在；② 每条的证据命令**真实存在**；③ 文件在 AGENTS 有入口。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const DOC = fs.readFileSync('docs/外部依赖与待办_20261127.md', 'utf8');
const AGENTS = fs.readFileSync('AGENTS.md', 'utf8');
const PKG = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };

const HEADINGS = [
  '## ① AI 通道',
  '## ② 公网 521',
  '## ③ 待裁定',
  '## ④ 五不葬',
  '## ⑤ `dist/assets`',
  '## ⑥ 历史库',
  '## ⑦ 行为日志',
];

describe('B5184 外部依赖一页纸', () => {
  it('① 7 条一个不少', () => {
    const missing = HEADINGS.filter((h) => !DOC.includes(h));
    expect(missing, `缺：${missing.join(' / ')}`).toEqual([]);
  });

  it('② 每条都要有"谁来做"（否则读者不知道球在谁那边）', () => {
    const sections = DOC.split(/^## /m).slice(1);
    expect(sections.length).toBeGreaterThanOrEqual(7);
    for (const sec of sections) {
      if (!/①|②|③|④|⑤|⑥|⑦/.test(sec.slice(0, 3))) continue;
      expect(sec, `缺"谁来做"：${sec.slice(0, 20)}`).toContain('谁来做');
    }
  });

  it('③ 文档里提到的 npm 命令都真实存在', () => {
    const cmds = [...DOC.matchAll(/npm run ([\w:-]+)/g)].map((m) => m[1]);
    const uniq = [...new Set(cmds)];
    expect(uniq.length).toBeGreaterThanOrEqual(5);
    const missing = uniq.filter((c) => !PKG.scripts[c]);
    expect(missing, `文档提到但 package.json 没有：${missing.join(', ')}`).toEqual([]);
  });

  it('④ 提到的脚本文件都真实存在', () => {
    const files = [...new Set([...DOC.matchAll(/scripts\/[\w./-]+\.mjs/g)].map((m) => m[0]))];
    expect(files.length).toBeGreaterThanOrEqual(6);
    const missing = files.filter((f) => !fs.existsSync(f));
    expect(missing, `文档提到但不存在：${missing.join(', ')}`).toEqual([]);
  });

  it('⑤ 在 AGENTS 有入口（否则它自己也成了"找不到"）', () => {
    expect(AGENTS).toContain('docs/外部依赖与待办_20261127.md');
  });


  /**
   * **B5185 —— 一页纸上的数字必须带核对日期，且"工具口径"与"分组口径"不许混。**
   *
   * 现场：⑤ 原文写「可清理 32.1MB」并引 \`prune_retained_assets.mjs\`——但那个工具实测
   * **可淘汰 0 个 0MB**（它按"保留最近 N 次构建"算）。32.1MB 是 B5145 手工按 basename 分组统计的，
   * 里面大部分是**保留策略内**的合法副本。引错工具 = 让人去做一件工具说"没什么可做"的事。
   */
  it('⑥ ⑤ 必须两个口径都写、且带核对日期；⑦ 的日志数字也必须带实测时间', () => {
    expect(DOC).toContain('保留策略口径');
    expect(DOC).toContain('按文件名分组口径');
    expect(DOC).toContain('可淘汰 0 个 0MB');
    expect(DOC).toContain('数字核对');
    // B5230：⑦ 的数字改为「活跃 + 归档」合计
    // B5308：11-30 复跑后日志合计 106MB（活跃 + 归档）
    expect(DOC).toMatch(/106MB/);
    expect(DOC).toContain('log-archive');
  });


  /**
   * **B5186 —— ⑤ 要给出"保留 N"的取舍表**，否则用户无从选。
   * 实测（347 文件 62.0MB / 188 基名组）：N=1 → 30.3MB（省 31.8）｜N=2 → 47.3MB（省 14.7）｜N=3 → 61.7MB（省 0.3）。
   */
  it('⑦ ⑤ 必须给保留 N 的取舍表（三个档位 + 代价说明）', () => {
    expect(DOC).toContain('保留 N 的取舍表');
    for (const v of ['30.3MB', '47.3MB', '61.7MB', '31.8MB', '14.7MB']) expect(DOC).toContain(v);
    expect(DOC).toMatch(/旧页面|刷新即恢复/);
  });


  /**
   * B5187 — 6 也要取舍表（只给"你定 N"等于把决定踢回去）。
   * 实测 22 文件 493MB：keep=5→99MB（省 394）|10→196（省 297）|15→294（省 198）|20→449（省 44）。
   */
  it('8 6 必须给保留 N 的取舍表 + 代价（跨设备恢复受影响）', () => {
    // B5221：历史库从 493MB/22 涨到 532MB/24 ⇒ 可省数字随之变（99 / 433 / 420）
    expect(DOC).toContain('99MB');
    expect(DOC).toContain('433MB');
    expect(DOC).toContain('420MB');
    expect(DOC).toMatch(/跨设备恢复/);
  });


  /** B5189 — 6 条待办各给"推荐默认值"，让操作者回一句"按建议全做"即可。 */
  it('⑨ 必须有「推荐默认」区（按建议全做 + 需确认两项）', () => {
    expect(DOC).toContain('按建议全做');
    expect(DOC).toContain('推荐默认');
    expect(DOC).toMatch(/apinex/);
    expect(DOC).toMatch(/N=2/);
    expect(DOC).toMatch(/已自动化/);
  });


  /** B5190 — ③/⑤ 要给出"批一句就能改"的落地清单（文件:行 + 一行命令）。 */
  it('⑩ ③ 有落地清单（含 analysis_gateway.ts:314 与面板文件），⑤ 有 N=2 命令', () => {
    expect(DOC).toContain('analysis_gateway.ts:314');
    expect(DOC).toContain('ReportDataExplorerSection.tsx:31');
    expect(DOC).toContain('ASSET_RETAIN_MAX_PER_BASE=2');
    expect(DOC).toContain('MAX_PER_BASE');
  });


  /** B5191 — C 方案的数字必须与实测一致（10.64→6.45MB，−39.4%），不许沿用估算的 −44%。 */
  it('⑪ C 的降幅必须是实测值（6.45MB / −39.4%）', () => {
    expect(DOC).toContain('6.45MB');
    expect(DOC).toContain('39.4%');
    expect(DOC).not.toContain('−44%');
  });


  /** B5199 — ① 必须写明"本机也没有本地兜底"（5 个端口全 000），避免下一个人重复找免费路径。 */
  it('⑫ ① 写明本地无兜底（端口全 000 + ollama 不存在）', () => {
    expect(DOC).toContain('11434');
    expect(DOC).toContain('http 000');
    expect(DOC).toMatch(/本地模型兜底|没有任何"免费切换"/);
  });


  /** B5200 — ① 的三条免费路径都要写明已排除（本地模型 / 旧版 Gemini / 现网端点）。 */
  it('⑬ ① 写明三条免费路径全排除', () => {
    expect(DOC).toContain('三条免费路径');
    expect(DOC).toContain('GEMINI_API_KEY');
    expect(DOC).toContain('legacy');
  });


  /** B5222 — ⑥ 必须写明"今天增长来自真实用户"，否则裁 N 的决定会误以为在清探针垃圾。 */
  it('⑭ ⑥ 写明今日 +39MB 来自真实用户（非探针）', () => {
    expect(DOC).toContain('u_13738318316');
    expect(DOC).toMatch(/真实保存|真实用户/);
    expect(DOC).toContain('104 行');
  });


  /** B5223 — ② 要有"应用侧正常"的实测证据，避免把 521 当成应用故障。 */
  it('⑮ ② 写明真实用户在本机 0 错误（故障只在隧道）', () => {
    expect(DOC).toContain('59 次请求');
    expect(DOC).toMatch(/0 个 4xx-5xx/);
    expect(DOC).toContain('故障点确实在隧道');
  });
});
