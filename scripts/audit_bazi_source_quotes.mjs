/**
 * B3351 八字域 source 引文审计（全 377 文件）
 *
 * 目标：把 B3337/B3338 的「引号段语料核验」从 `bazi_patterns.ts` 扩到 `src/engine/bazi/**` 全域，
 * 找出 source 字段中**带引号但语料无逐字出处**的引用（防伪造引证，红线 1）。
 *
 * 实现要点：
 *  - 只校 source 字段（其余字段现代改写噪声大，B3338 已定谳）
 *  - 「」/『』内按省略号/破折号/句读拆分，≥8 字才校（短句误报率高）
 *  - 语料 = docs/gj/txt/*.txt 去空白拼接
 *  - 命中失败 ≠ 伪造：古文语料存在**繁体/异体/OCR 差异**（見/见、爲/为、覊/羁、曰/日），
 *    故设 `TRIAGE` 人工裁定表；未在表中的未命中会出现在报告里 → 必须逐条裁定后才算闭环。
 *
 * 用法：node scripts/audit_bazi_source_quotes.mjs [--json]
 * 产物：docs/八字格局出处引文审计_20261021.md
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC_DIR = join(ROOT, 'src/engine/bazi');
const CORPUS_DIR = join(ROOT, 'docs/gj/txt');

export function loadCorpus() {
  return readdirSync(CORPUS_DIR)
    .filter((f) => f.endsWith('.txt'))
    .map((f) => readFileSync(join(CORPUS_DIR, f), 'utf8'))
    .join('')
    .replace(/\s+/g, '');
}

/** 提取 source 字段引号段（≥8 字，按标点拆分） */
export function extractSourceQuotes(src) {
  const out = [];
  for (const m of src.matchAll(/source:\s*['"]([^'"]{6,})['"]/g)) {
    for (const q of m[1].matchAll(/[「『]([^」』]{4,})[」』]/g)) {
      for (const seg of q[1].split(/…+|—+|。|；|;|：|，/)) {
        const s = seg.trim();
        if (s.length >= 8) out.push(s);
      }
    }
  }
  return [...new Set(out)];
}

/** 已裁定未命中（异体/标点/历史注记），键=片段前 12 字 */
export const TRIAGE = {
  '从势不分财官食伤': 'B3338 历史注记中的旧引（现 source 已改为滴天髓原句），非现行引证',
  '庚辛日见巳酉丑局': 'B3338 历史注记中的旧引（现 source 已改为滴天髓「金日或方或局全」），非现行引证',
  '若有丑羁绊子去贪合不能冲': '原文作「覊绊」（覊/羁异体），实存于三命通会',
  '有寅羁绊则亥贪合不能冲巳': '原文作「覊绊」（覊/羁异体），实存于三命通会',
  '日时支拱出日干禄神': 'B3338 已标注为「通行解归纳，非原书逐字」',
  '壬戌、庚辰、丙辰、甲寅、戊': '命海全编卷八原文无顿号（壬戌庚辰丙辰甲寅戊辰），标点差异',
  '忌见刑冲破害之乡': '命海全编卷八原文作繁体「忌刑衝破害」等，繁体/异体差异',
  '此格以壬癸二日为主': '原文作「以壬癸二日爲主」（爲/为异体）',
  '辰戌丑未为官是也': '原文作「辰戌丑未爲官是也」（爲/为异体）',
  '此格乃谓年月日时连占两': '原文作「此格乃謂年月曰時連占兩干」（繁体+曰/日 OCR）',
  '此格年月日时四位': '原文作「此格年月曰時四位」（繁体+曰/日 OCR）',
  '不杂者为贵之命也': '原文作「不雜者爲貴之命也」（繁体异体）',
  '若於年月日時上得之': '该段为繁体原文（若於年月日時上得之），繁简差异',
};

export function auditBaziSources(corpus) {
  const files = readdirSync(SRC_DIR).filter((f) => f.endsWith('.ts'));
  const hits = [];
  let checked = 0;
  for (const f of files) {
    const src = readFileSync(join(SRC_DIR, f), 'utf8');
    for (const q of extractSourceQuotes(src)) {
      checked++;
      if (!corpus.includes(q.replace(/\s+/g, ''))) hits.push({ file: f, seg: q });
    }
  }
  const unexplained = hits.filter((h) => {
    const key = Object.keys(TRIAGE).find((k) => h.seg.startsWith(k));
    return !key;
  });
  return { files: files.length, checked, hits, unexplained };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const result = auditBaziSources(loadCorpus());
  const lines = [
    '# 八字域 source 引文审计（B3351，2026-10-21）',
    '',
    '> 生成：`node scripts/audit_bazi_source_quotes.mjs`。只审计不改码。',
    '',
    `**扫描文件**：${result.files}　**校验引号段（≥8 字）**：${result.checked}　**未命中**：${result.hits.length}　**未解释**：${result.unexplained.length}`,
    '',
    '## 未命中清单（异体/标点/历史注记，已逐条裁定）',
    '',
    ...result.hits.map((h) => {
      const key = Object.keys(TRIAGE).find((k) => h.seg.startsWith(k));
      return `- ${h.file}：「${h.seg.slice(0, 26)}」→ ${key ? TRIAGE[key] : '**未解释，待裁**'}`;
    }),
    '',
    '## 结论',
    '',
    result.unexplained.length === 0
      ? '- 八字域 source 引文**无伪造引用**：全部未命中均可归因于繁简/异体/标点差异或已被 B3338 明确标注的历史注记。'
      : '- **存在未解释引用，需人工回原文裁定后再放行**。',
    '',
  ];
  writeFileSync(join(ROOT, 'docs/八字格局出处引文审计_20261021.md'), lines.join('\n'), 'utf8');
  console.log(JSON.stringify({ files: result.files, checked: result.checked, hits: result.hits.length, unexplained: result.unexplained.length }));
}
