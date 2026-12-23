/**
 * compile_passages.cjs
 *
 * 将 JSON 源条文编译为运行时优化的 TypeScript 索引文件。
 * 生成带有 keyword 倒排索引和 dimension 分组的高效查询结构。
 *
 * 用法: node scripts/compile_passages.cjs
 * 输入: src/engine/fengshui/passages/json/*.json
 * 输出: src/engine/fengshui/passages/compiled/index.ts
 */

const fs = require('fs');
const path = require('path');

const JSON_DIR = path.join(__dirname, '..', 'src', 'engine', 'fengshui', 'passages', 'json');
const OUTPUT_DIR = path.join(__dirname, '..', 'src', 'engine', 'fengshui', 'passages', 'compiled');

// 确保输出目录存在
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

/**
 * 递归读取 JSON 目录中的所有 .json 文件
 */
function collectJsonFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectJsonFiles(fullPath));
    } else if (entry.name.endsWith('.json')) {
      results.push(fullPath);
    }
  }
  return results;
}

/**
 * 验证 JSON 条文数据
 */
function validateCollection(data, filePath) {
  const errors = [];
  if (!data.meta || !data.passages) {
    errors.push(`${filePath}: 缺少 meta 或 passages 字段`);
    return errors;
  }
  if (!data.meta.source) {
    errors.push(`${filePath}: meta.source 为空`);
  }
  const ids = new Set();
  for (let i = 0; i < data.passages.length; i++) {
    const p = data.passages[i];
    if (!p.id) errors.push(`${filePath}[${i}]: 缺少 id`);
    if (!p.text) errors.push(`${filePath}[${i}]: 缺少 text`);
    if (ids.has(p.id)) errors.push(`${filePath}[${i}]: 重复 id "${p.id}"`);
    ids.add(p.id);
  }
  return errors;
}

// ═══════════════════════════════════════
// 主逻辑
// ═══════════════════════════════════════

console.log('═══════════════════════════════════════');
console.log('风水古籍条文 JSON → TS编译器');
console.log('═══════════════════════════════════════');

const jsonFiles = collectJsonFiles(JSON_DIR);

if (jsonFiles.length === 0) {
  console.log(`[警告] JSON目录为空: ${JSON_DIR}`);
  console.log('请先运行 migrate_passages_to_json.cjs 生成 JSON 源文件');
  console.log('或手动将条文 JSON 文件放入该目录');
  console.log('');
  console.log('当前仍使用原有 TS 条文文件，系统正常运行。');
  process.exit(0);
}

console.log(`发现 ${jsonFiles.length} 个 JSON 源文件`);
console.log('');

// 收集所有条文
const allPassages = [];
const allErrors = [];
const sourceIndex = {}; // source -> passage ids
const keywordIndex = {}; // keyword -> passage ids
const dimensionIndex = {}; // dimension -> passage ids with rules

for (const file of jsonFiles) {
  const content = fs.readFileSync(file, 'utf-8');
  let data;
  try {
    data = JSON.parse(content);
  } catch (e) {
    allErrors.push(`${file}: JSON 解析失败 - ${e.message}`);
    continue;
  }

  const errors = validateCollection(data, file);
  allErrors.push(...errors);
  if (errors.length > 0) continue;

  const source = data.meta.source;
  sourceIndex[source] = sourceIndex[source] || [];

  for (const p of data.passages) {
    const fullPassage = {
      ...p,
      source: source,
      sourceUrl: data.meta.sourceUrl || '',
      school: data.meta.school || '综合',
    };
    allPassages.push(fullPassage);
    sourceIndex[source].push(p.id);

    // 建立关键词倒排索引
    if (p.keywords) {
      for (const kw of p.keywords) {
        keywordIndex[kw] = keywordIndex[kw] || [];
        keywordIndex[kw].push(p.id);
      }
    }

    // 建立维度索引
    if (p.rule) {
      const dim = p.rule.dimension;
      dimensionIndex[dim] = dimensionIndex[dim] || [];
      dimensionIndex[dim].push(p.id);
    }
  }
}

// 报告错误
if (allErrors.length > 0) {
  console.log(`[警告] 发现 ${allErrors.length} 个校验问题:`);
  allErrors.slice(0, 20).forEach(e => console.log(`  ⚠️ ${e}`));
  if (allErrors.length > 20) console.log(`  ... 还有 ${allErrors.length - 20} 个问题`);
  console.log('');
}

console.log(`总计: ${allPassages.length} 条条文, ${Object.keys(sourceIndex).length} 部古籍`);
console.log(`关键词索引: ${Object.keys(keywordIndex).length} 个关键词`);
console.log(`维度索引: ${Object.keys(dimensionIndex).length} 个维度`);
console.log('');

// ═══════════════════════════════════════
// 生成 TypeScript 编译文件
// ═══════════════════════════════════════

const tsLines = [];
tsLines.push('/**');
tsLines.push(' * 编译生成的风水条文索引 — 请勿手动修改');
tsLines.push(` * 生成时间: ${new Date().toISOString()}`);
tsLines.push(` * 条文总数: ${allPassages.length}`);
tsLines.push(` * 来源古籍: ${Object.keys(sourceIndex).length} 部`);
tsLines.push(' *');
tsLines.push(' * 此文件由 scripts/compile_passages.cjs 自动生成');
tsLines.push(' * 源文件位于 src/engine/fengshui/passages/json/');
tsLines.push(' */');
tsLines.push('');
tsLines.push("import type { FengshuiPassage } from '../types';");
tsLines.push('');

// 导出所有条文
tsLines.push(`export const compiledPassages: FengshuiPassage[] = ${JSON.stringify(allPassages, null, 2)};`);
tsLines.push('');

// 导出索引
tsLines.push('/** 按古籍来源索引 (source -> 条文ID数组) */');
tsLines.push(`export const sourceIndex: Record<string, string[]> = ${JSON.stringify(sourceIndex)};`);
tsLines.push('');

tsLines.push('/** 关键词倒排索引 (keyword -> 条文ID数组) */');
tsLines.push(`export const keywordIndex: Record<string, string[]> = ${JSON.stringify(keywordIndex)};`);
tsLines.push('');

tsLines.push('/** 维度索引 (dimension -> 含规则的条文ID数组) */');
tsLines.push(`export const dimensionIndex: Record<string, string[]> = ${JSON.stringify(dimensionIndex)};`);
tsLines.push('');

// 查询工具函数
tsLines.push('/** 按ID查找条文 */');
tsLines.push('const _idMap = new Map(compiledPassages.map(p => [p.id, p]));');
tsLines.push('export function getPassageById(id: string): FengshuiPassage | undefined {');
tsLines.push('  return _idMap.get(id);');
tsLines.push('}');
tsLines.push('');
tsLines.push('/** 按关键词查找条文 */');
tsLines.push('export function searchByKeyword(keyword: string): FengshuiPassage[] {');
tsLines.push('  const ids = keywordIndex[keyword] || [];');
tsLines.push('  return ids.map(id => _idMap.get(id)!).filter(Boolean);');
tsLines.push('}');
tsLines.push('');
tsLines.push('/** 按维度获取所有含规则的条文 */');
tsLines.push('export function getByDimension(dim: string): FengshuiPassage[] {');
tsLines.push('  const ids = dimensionIndex[dim] || [];');
tsLines.push('  return ids.map(id => _idMap.get(id)!).filter(Boolean);');
tsLines.push('}');
tsLines.push('');

// 写入文件
const outputPath = path.join(OUTPUT_DIR, 'index.ts');
fs.writeFileSync(outputPath, tsLines.join('\n'), 'utf-8');

console.log(`[OK] 编译输出: ${outputPath}`);
console.log('═══════════════════════════════════════');
console.log('编译完成！运行时可通过以下方式引用:');
console.log('');
console.log("  import { compiledPassages, searchByKeyword, getByDimension }");
console.log("    from './passages/compiled';");
console.log('');
console.log('注意: 当前系统仍兼容使用原有 TS 条文文件');
console.log('可逐步迁移到 JSON → 编译索引的双轨架构');
console.log('═══════════════════════════════════════');
