#!/usr/bin/env node
/**
 * 紫微格局语证锚定审计（B3335）
 *
 * 目的：对 `src/engine/ziwei/ziwei_patterns.ts` 内全部格局条目做**语料锚定三态分类**，
 * 输出可复核清单，供「无锚释义」按批换锚（B3333 贪铃格 / B3334 火贪格 同法）。
 *
 * 三态口径：
 *  - verbatim ：格名（去「格」后缀与括注）在语料中逐字出现
 *  - derived  ：格名未逐字出现，但格名中至少一个 ≥3 字片段出现在语料（组合式派生名，
 *               如「巨机居卯甲人破格」由「巨机居卯」+「甲人」拼成）；或至少两个不同 2 字词
 *               各自在语料出现 ≥2 次（如「女命破军夫宫」）
 *  - absent   ：格名任何 ≥3 字片段与高频 2 字词组合均不成立 → 需回原文逐条人工裁定
 *
 * 语料：docs/gj/txt 下紫微系四部（全书整理本 / 维基文库本 / 骨髓赋 / 太微赋）。
 * 用法：node scripts/audit_ziwei_pattern_anchors.mjs [--json]
 * 产物：docs/紫微格局语证审计_20261021.md（默认同时写盘）、stdout 摘要。
 *
 * 红线：本脚本**只审计不改码**；absent 不等于错误——须人工回原文裁定后才可换锚或降级标注。
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'src/engine/ziwei/ziwei_patterns.ts');
const CORPUS_FILES = [
  'docs/gj/txt/ziwei_doushu_quanshu.txt',
  'docs/gj/txt/ziwei_quanshu_wikisource.txt',
  'docs/gj/txt/ziwei_gusui_fu.txt',
  'docs/gj/txt/ziwei_taiwei_fu.txt',
];

function loadCorpus() {
  let text = '';
  for (const f of CORPUS_FILES) {
    try { text += readFileSync(join(ROOT, f), 'utf8'); } catch { /* 缺文件按空计 */ }
  }
  return text.replace(/\s+/g, '');
}

/** 解析源码中的声明式条目（`  { name: "..."）与手工 push（`name: "..."` 单行） */
export function extractPatternNames(src) {
  const names = new Set();
  for (const m of src.matchAll(/^ {2}\{ name: "([^"]+)"/gm)) names.add(m[1]);
  for (const m of src.matchAll(/^ +name: "([^"]+)",$/gm)) names.add(m[1]);
  return [...names];
}

/** 提取释义里的引号段（「」/『』），按省略号/破折号/句读拆分后返回 ≥4 字片段（原句常被拼接引用） */
export function extractQuotedSegments(interpretation) {
  const segs = [];
  for (const m of interpretation.matchAll(/[「『]([^」』]{4,})[」』]/g)) {
    for (const part of m[1].split(/…+|—+|。|；|;/)) {
      const s = part.trim();
      if (s.length >= 4) segs.push(s);
    }
  }
  return [...new Set(segs)];
}

/** 引号段语料核验：返回未命中的引用（防伪造引用） */
export function auditQuotedSegments(src, corpus) {
  const parts = src.split('  { name: "');
  const missing = [];
  let checked = 0;
  for (const p of parts.slice(1)) {
    const name = p.slice(0, p.indexOf('"'));
    const body = p.slice(0, 1600);
    const im = body.match(/interpretation:\s*"((?:[^"\\]|\\.)*)"/);
    if (!im) continue;
    const inter = im[1].replace(/\\"/g, '"');
    for (const seg of extractQuotedSegments(inter)) {
      checked++;
      if (!corpus.includes(seg.replace(/\s+/g, ''))) missing.push({ name, seg });
    }
  }
  return { checked, missing };
}

/** 已解释的引号未命中（非伪造：判据引号 / 别名读本），须逐条注明理由 */
export const EXPLAINED_QUOTE_MISSES = {
  '月生沧海': '「月在子宫守命」为别名读本考（本实装取原文明示守田宅，已在释义登记）',
  '天梁振纲': '「天梁庙旺坐命」为判据描述引号，非语证引用；语证两句已单独引录',
};

/** 三态分类
 *  - verbatim：整名在语料
 *  - derived ：无整名，但（a）存在 ≥3 字片段命中，或（b）至少两个不同的 2 字词各自在语料出现 ≥2 次
 *              （后一条用于「女命破军夫宫」类分解式名字：女命+破军均为高频词，但 3 字窗口跨词切割不命中）
 *  - absent  ：以上都不成立，需人工回原文裁定
 */
export function classifyNameAnchoring(name, corpus) {
  const core = name.replace(/格$/, '').replace(/[（(].*?[)）]$/, '').trim();
  if (!core) return 'absent';
  if (corpus.includes(core)) return 'verbatim';
  for (let i = 0; i + 3 <= core.length; i++) {
    if (corpus.includes(core.slice(i, i + 3))) return 'derived';
  }
  const bigrams = new Set();
  for (let i = 0; i + 2 <= core.length; i++) bigrams.add(core.slice(i, i + 2));
  let solid = 0;
  for (const bg of bigrams) {
    const hits = corpus.split(bg).length - 1;
    if (hits >= 2) solid++;
  }
  return solid >= 2 ? 'derived' : 'absent';
}

export function auditPatterns(src, corpus) {
  const names = extractPatternNames(src);
  const buckets = { verbatim: [], derived: [], absent: [] };
  for (const n of names.sort()) buckets[classifyNameAnchoring(n, corpus)].push(n);
  return { total: names.length, buckets };
}

const ABSENT_TRIAGE = {
  '极向离明': '通义派生（B2975：骨髓赋「紫微居午」通义守命；名号非语料逐字）——维持 traditional',
  '昌曲阳地': '语证在库（616 篇戊段「文昌文曲于巳亥为阳地，不贵即富」）——名系概括',
  '铃昌陀武': '语料作「铃昌罗武」（骨髓赋 zw_gsf_073）——B3335 已换锚纠偏（原误述「因财被劫」）',
  '科星煞凑': '语证「科名陷于凶神，苗而不秀」（禄权科 quanshu L5411）——B3335 已换锚纠正归属（原误标《太微赋》）',
  '贞烈贤淑格': '女命引申格——已在 UNVERIFIED_PATTERN_SET，强制 systematic_extrapolation',
  '天梁振纲': '判据「天梁庙旺坐命」有据（天梁庙旺表），但「振纲」名号零命中——B3336 已换锚：标 systematic_extrapolation + 近证（天梁文曲居庙旺位至台纲 / 天梁庙午化禄清高），旧断降为现代引申',
  '桃花滚浪': '名号借兰台妙选语；紫微义以「红鸾与贪狼同宫则男女品行不端」（quanshu L1370）为锚——B3336 已换锚（「煞」为判例加重条件，已诚实登记原句无煞字）',
};

function toMarkdown({ total, buckets }, quoteAudit) {
  const unexplained = quoteAudit.missing.filter((m) => !(m.name in EXPLAINED_QUOTE_MISSES));
  const lines = [
    '# 紫微格局语证锚定审计（B3335，2026-10-21）',
    '',
    '> 生成：`node scripts/audit_ziwei_pattern_anchors.mjs`。只审计不改码——absent ≠ 错误，须回原文人工裁定。',
    '',
    `**条目总数**：${total}　**逐字命名(verbatim)**：${buckets.verbatim.length}　**组合派生(derived)**：${buckets.derived.length}　**零命中(absent)**：${buckets.absent.length}`,
    '',
    '## 口径',
    '- verbatim：格名（去「格」后缀与括注）在语料逐字出现',
    '- derived：格名未逐字出现，但含 ≥3 字片段见于语料（组合式派生名），或含 ≥两个高频 2 字词（女命破军夫宫类）',
    '- absent：以上均不成立 → 待人工裁定（引申格/臆造名）',
    '',
    '## absent 清单（7 项，已逐项裁定）',
    '',
    ...buckets.absent.map((n) => `- **${n}**：${ABSENT_TRIAGE[n] ?? '（未登记）'}`),
    '',
    '## 已知推演格（`UNVERIFIED_PATTERN_SET` 强制标注 systematic_extrapolation）',
    '',
    '- 天府朝垣 / 明珠出海 / 雄宿朝元 / 文星拱命 / 廉府同临 / 天府化科 / 左辅化科 / 右弼化科',
    '',
    '## 换锚先例（可复用法）',
    '',
    '- B3333 贪铃格：铃星卷一歌曰（wikisource L357）三面 → 庙地/陷地/羊陀凑合',
    '- B3334 火贪格：火星卷一歌曰（wikisource L350-351）全段 → 旺地贵/三方无杀破晚成',
    '- 方法：先在语料 grep 候选断语 → 再查重（条文面/流年面/注记面层次）→ 换锚后跑 detectPatterns 族回归',
    '',
    '## 释义引号核验（B3337）',
    '',
    `**校验引号段**：${quoteAudit.checked} 条（「」/『』 内按省略号、破折号、句读拆分，≥4 字）`,
    `**语料未命中**：${quoteAudit.missing.length} 条（其中已解释 ${quoteAudit.missing.length - unexplained.length}、未解释 ${unexplained.length}）`,
    '',
    ...(quoteAudit.missing.length
      ? quoteAudit.missing.map(
          (m) => `- **${m.name}**：引「${m.seg}」${EXPLAINED_QUOTE_MISSES[m.name] ? `——已解释：${EXPLAINED_QUOTE_MISSES[m.name]}` : '——**未解释，待核**'}`,
        )
      : ['- （无）']),
    '',
  ];
  return lines.join('\n');
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const src = readFileSync(SRC, 'utf8');
  const corpus = loadCorpus();
  const result = auditPatterns(src, corpus);
  const quoteAudit = auditQuotedSegments(src, corpus);
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify({ ...result, quotes: quoteAudit }, null, 1));
  } else {
    console.log(
      `patterns=${result.total} verbatim=${result.buckets.verbatim.length} ` +
      `derived=${result.buckets.derived.length} absent=${result.buckets.absent.length} ` +
      `quotes=${quoteAudit.checked} missing=${quoteAudit.missing.length}`,
    );
    const out = join(ROOT, 'docs/紫微格局语证审计_20261021.md');
    writeFileSync(out, toMarkdown(result, quoteAudit), 'utf8');
    console.log(`report=${out}`);
  }
}
