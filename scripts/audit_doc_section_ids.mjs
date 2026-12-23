#!/usr/bin/env node
/**
 * B4841 —— **文档章节编号不许继续撞号**（AGENTS.md 的 `### 15.x`）
 *
 * 现场（B4840）：我给 AGENTS.md 新增 `### 15.71`，写完才发现**历史里已有 `### 15.71`（B4471）**
 * ⇒ 同一份文档里两节同号，引用「§15.71」时读者不知道指哪个。
 *
 * 普查：`### NN.x` 共 **471 节 / 459 个唯一编号 ⇒ 12 个编号重复 2 次**（历史遗留：多套编号并行；
 * 其中 11 个是 §15.x、1 个是 §13.22）。
 *
 * 处置（**不改历史编号**）：
 * - 重编会打断所有「§15.x」引用（文档也是被锁引用的“代码面”，B3937 同族）；
 * - 改为**棘轮**：重复数只许降不许升；新增章节前先跑本工具，撞号即可发现。
 *
 * 用法：node scripts/audit_doc_section_ids.mjs [--json] [--gate] [--md <path>]
 * 退出码：--gate 且重复编号数 > DOC_SECTION_DUP_BASELINE（默认 12）⇒ 1
 */
import fs from 'node:fs';
import { assertKnownFlags } from './lib/cli_flags.mjs';

assertKnownFlags(process.argv.slice(2), ['--json', '--gate', '--md'], 'audit_doc_section_ids');

import {
  DOC_FILES as FILES, DOC_SECTION_DUP_BASELINE, findDuplicateSectionIds,
} from './lib/doc_section_ids.mjs';

/** 基线可被 env 覆盖（反证演练要把它压到 0 才能验证"闸门会红"） */
const BASELINE = Number(process.env.DOC_SECTION_DUP_BASELINE ?? DOC_SECTION_DUP_BASELINE);

const texts = FILES.filter((f) => fs.existsSync(f)).map((f) => ({ file: f, text: fs.readFileSync(f, 'utf8') }));
const r = findDuplicateSectionIds(texts);

const JSON_OUT = process.argv.includes('--json');
const GATE = process.argv.includes('--gate');
const mdIdx = process.argv.indexOf('--md');
const MD_OUT = mdIdx >= 0 ? process.argv[mdIdx + 1] : null;

if (MD_OUT) {
  const L = ['# 文档章节编号重复普查（B4841）', '',
    `扫描 ${FILES.join(', ')} ｜ 章节 ${r.totalSections} ｜ 唯一编号 ${r.uniqueIds} ｜ **重复编号 ${r.duplicateIdCount}**`, '',
    '> 不改历史编号（重编会打断所有「§15.x」引用；文档也是被锁引用的“代码面”）。',
    '> 新增章节前先跑本工具；新编号撞号会立刻出现在下面。', ''];
  for (const d of r.duplicates) {
    L.push(`## \`§${d.id}\`（${d.occurrences} 处）`);
    for (const s of d.sections) L.push(`- ${s.file}：${s.title}`);
    L.push('');
  }
  fs.writeFileSync(MD_OUT, L.join(String.fromCharCode(10)), 'utf8');
}
if (JSON_OUT) {
  console.log(JSON.stringify({ at: new Date().toISOString(), baseline: BASELINE, ...r }, null, 2));
} else {
  console.log(`文档章节编号：${FILES.join(', ')} ｜ 章节 ${r.totalSections} ｜ 唯一 ${r.uniqueIds} ｜ **重复编号 ${r.duplicateIdCount}**（基线 ${BASELINE}，只许降）`);
  for (const d of r.duplicates) console.log(`  ⚠ §${d.id} ×${d.occurrences}`);
}
if (GATE && r.duplicateIdCount > BASELINE) {
  console.error(`\n❌ 重复章节号 ${r.duplicateIdCount} > 基线 ${BASELINE}（新增章节撞号了：换个号，或加 a/b 后缀）`);
  process.exit(1);
}
process.exit(0);
