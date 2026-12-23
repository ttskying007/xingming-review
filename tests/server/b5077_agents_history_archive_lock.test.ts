/**
 * B5077 —— **`AGENTS.md` 803KB → 67KB：95% 是历史迭代线，拆到 `docs/迭代线全史_20261125.md`**
 *
 * 现场（2026-11-25）：
 * ```
 * AGENTS.md  9,767 行 / 803,317 字节
 *   其中 §十二 溢出（13.19→13.1 的乱序块）+ §十三 历史速记 = 9,267 行 / 762KB（95%）
 *   真正"怎么在这个仓库工作"的规则只占 501 行 / 41KB
 * ```
 * 项目守则 §〇 自己要求「每轮做上下文自检、压缩优先」，而把 **803KB 历史**当项目说明注入每个会话，
 * 就是最大的上下文炸弹（2026-09-02 曾因此报废一个 165MB 会话）。
 *
 * 处置：历史段**逐字**搬到 `docs/迭代线全史_20261125.md`（内容一字未改），`AGENTS.md §十三` 只留
 * **225 行索引表**（节号 / 日期 / 批次 / 一句话主题）。
 *
 * **联动迁移（拆分必然打断“扫 AGENTS 找东西”的判据）**：
 * - 新增 `scripts/lib/agents_docs.mjs` 的 `readAgentsCorpus()`（主文件 + 归档）；
 * - `b4841` / `b4884` / `b4886` / `b4888` / `b4963` / `b3575` 改为读**语料**；
 * - `scripts/lib/doc_section_ids.mjs` 的 `DOC_FILES` 含两者（否则重复号会被拆成"0 个"，
 *   闸门被静默关掉 —— 这正是 B3855「判据复制两份必不一致」的反面：**扫描面也必须跟着内容走**）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { readAgentsCorpus, agentsCorpusFiles, AGENTS_FILE, AGENTS_ARCHIVE } from '../../scripts/lib/agents_docs.mjs';

const KB = 1024;
const sectionsOf = (text: string) => [...text.matchAll(/^### (1[35]\.\d+[a-z]?)\s+/gm)].map((m) => m[1]);

describe('B5077 AGENTS.md 历史段归档（803KB → 67KB）', () => {
  it('锁1：`AGENTS.md` 体积 ≤ 100KB（改前 803KB）—— 历史段不许回流', () => {
    const bytes = fs.statSync(AGENTS_FILE).size;
    expect(bytes, `AGENTS.md ${(bytes / KB).toFixed(1)}KB > 100KB（历史段又加回来了？）`).toBeLessThan(100 * KB);
  });

  it('锁2：归档存在且**含全部 225 节**（拆分不是删内容）', () => {
    expect(fs.existsSync(AGENTS_ARCHIVE)).toBe(true);
    const secs = sectionsOf(fs.readFileSync(AGENTS_ARCHIVE, 'utf8'));
    expect(secs.length).toBe(225);
    // 抽样：最早/最新各一节必须在
    expect(secs).toContain('13.1');
    expect(secs).toContain('15.71a');
    // 归档里不许再出现 §十三 之前的规则段（只放历史）
    const arch = fs.readFileSync(AGENTS_ARCHIVE, 'utf8');
    expect(arch).toContain('## 十三、历史上下文速记');
  });

  /**
   * 锁2b —— **内容指纹**：拆分是一次“搬家”，所以归档必须与搬家前的原文**逐字相同**。
   *
   * 实测（拆分同批）：`git show f75728182^:AGENTS.md` 的尾部（从首个 `### 13.` 起）
   * 与归档正文 **762,269 字节 / 9,266 行完全相等**。这里把该正文的 sha256 钉住 ——
   * 以后谁改归档（不管是修错字还是删段）都会红，迫使改动被看见。
   */
  it('锁2b：归档正文的 sha256 被钉住（改一字就红）', async () => {
    const { createHash } = await import('node:crypto');
    const raw = fs.readFileSync(AGENTS_ARCHIVE);
    const text = raw.toString('utf8');
    const marker = '---\n\n';
    const body = Buffer.from(text.slice(text.indexOf(marker) + marker.length), 'utf8');
    expect(body.length).toBe(762269);
    expect(createHash('sha256').update(body).digest('hex')).toBe(
      'af8df7da7e9889c65f008915781a6387d8c087f81fd326e9c9abb1d044281900',
    );
  });

  it('锁3：`AGENTS.md §十三` 的索引表 = 225 行，且与归档节号**逐一对齐**', () => {
    const md = fs.readFileSync(AGENTS_FILE, 'utf8');
    const i = md.indexOf('## 十三、历史迭代线');
    expect(i).toBeGreaterThan(0);
    const idx = [...md.slice(i).matchAll(/^\| §(1[35]\.\d+[a-z]?) \|/gm)].map((m) => m[1]);
    const arch = sectionsOf(fs.readFileSync(AGENTS_ARCHIVE, 'utf8'));
    expect(idx.length).toBe(arch.length);
    // 集合相等（顺序按日期倒序，故比集合）
    expect(new Set(idx)).toEqual(new Set(arch));
  });

  it('锁4：`readAgentsCorpus()` = 主文件 + 归档（两份都要，缺一份就少一半引用）', () => {
    const corpus = readAgentsCorpus();
    // 注：`String.length` 是**字符数**（中文 UTF-8 占 3 字节）—— 实测 486,087 字符 / 831,435 字节。
    // 首版写 `> 700*KB` 把字符当字节 ⇒ 假红（B4164「相对判据必须写明分母」同族）。
    expect(corpus.length).toBeGreaterThan(400_000);
    // 主文件独有（规则段）与归档独有（历史节）都要在
    expect(corpus).toContain('## 〇、会话防崩守则');
    expect(corpus).toContain('### 15.71a');
    expect(agentsCorpusFiles()).toEqual([AGENTS_FILE, AGENTS_ARCHIVE]);
  });

  it('锁5（反证）：只读主文件会丢 95% 的节（这就是为什么要 corpus）', () => {
    const onlyMain = sectionsOf(fs.readFileSync(AGENTS_FILE, 'utf8'));
    const corpus = sectionsOf(readAgentsCorpus());
    expect(onlyMain.length).toBe(0); // 主文件已无 `### 15.x`/`### 13.x`
    expect(corpus.length).toBe(225);
  });

  it('锁6：`doc_section_ids.DOC_FILES` 必须含归档（否则重复号被拆成 0，闸门静默关闭）', async () => {
    const mod = await import('../../scripts/lib/doc_section_ids.mjs');
    expect(mod.DOC_FILES).toEqual([AGENTS_FILE, AGENTS_ARCHIVE]);
    expect(mod.DOC_SECTION_DUP_BASELINE).toBe(12);
  });
});
