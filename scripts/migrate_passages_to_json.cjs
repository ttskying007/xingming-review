/**
 * migrate_passages_to_json.cjs
 *
 * 将现有 TS 条文文件批量转换为 JSON 源文件。
 * 不删除原始 TS 文件，仅生成对应 JSON。
 *
 * 用法: node scripts/migrate_passages_to_json.cjs
 * 输出: src/engine/fengshui/passages/json/ 目录
 */

const fs = require('fs');
const path = require('path');

const PASSAGES_DIR = path.join(__dirname, '..', 'src', 'engine', 'fengshui', 'passages');
const OUTPUT_DIR = path.join(PASSAGES_DIR, 'json');
const GENERATED_DIR = path.join(PASSAGES_DIR, 'generated');

// 确保输出目录存在
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

// 跳过的文件
const SKIP_FILES = new Set(['index.ts', 'types.ts']);

// 已知古籍元数据（用于丰富 JSON 的 meta 字段）
const KNOWN_META = {
  zangshu: { author: '郭璞', dynasty: '晋', school: '形势派', description: '风水形势派祖典' },
  hanlongjing: { author: '杨筠松', dynasty: '唐', school: '形势派', description: '龙法经典' },
  qingnang_aoyu: { author: '杨筠松', dynasty: '唐', school: '形势派', description: '风水理论总纲' },
  qingnangjing: { author: '黄石公(传)', dynasty: '秦汉', school: '形势派', description: '风水第一经' },
  tianyu_jing: { author: '杨筠松', dynasty: '唐', school: '三合派', description: '天玉经·理气正宗' },
  xuexin_fu: { author: '蔡元定', dynasty: '南宋', school: '理气派', description: '穴位法度经典' },
  shuilong_jing: { author: '蒋大鸿(编)', dynasty: '清', school: '形势派', description: '水法经典' },
  yilongjing: { author: '缪希雍', dynasty: '明', school: '形势派', description: '疑龙经' },
  dili_zhengzong: { author: '蒋大鸿', dynasty: '清', school: '三元派', description: '地理正宗' },
  feixing_fu: { author: '佚名', dynasty: '清', school: '玄空派', description: '飞星赋' },
  shenshi_xuankong: { author: '沈竹礽', dynasty: '清', school: '玄空派', description: '沈氏玄空学' },
  yangzhai_sanyao: { author: '赵九峰', dynasty: '清', school: '八宅派', description: '阳宅三要' },
  yangzhai_jicheng: { author: '佚名', dynasty: '清', school: '综合', description: '阳宅集成' },
  rudiyuan: { author: '徐善继', dynasty: '明', school: '形势派', description: '入地眼全书' },
  zibai_jue: { author: '佚名', dynasty: '清', school: '玄空派', description: '紫白诀' },
};

/**
 * 从 TS 文件内容中提取条文数组
 * 使用正则匹配 + JSON-like 解析
 */
function extractPassagesFromTS(content, filePath) {
  const passages = [];

  // 提取 source 常量
  const sourceMatch = content.match(/const\s+source\s*=\s*['"](.+?)['"]/);
  const source = sourceMatch ? sourceMatch[1] : path.basename(filePath, '.ts');

  // 提取 sourceUrl 常量
  const urlMatch = content.match(/const\s+sourceUrl\s*=\s*['"](.+?)['"]/);
  const sourceUrl = urlMatch ? urlMatch[1] : '';

  // 匹配每个条文对象（简化正则，逐个提取花括号块）
  const arrayMatch = content.match(/:\s*FengshuiPassage\[\]\s*=\s*\[([\s\S]*)\];?\s*$/m);
  if (!arrayMatch) {
    // 尝试另一种模式: export const xxxPassages = [...]
    const altMatch = content.match(/=\s*\[([\s\S]*)\]\s*;?\s*$/m);
    if (!altMatch) return { passages: [], source, sourceUrl };
  }

  // 用更健壮的方式：逐个匹配对象字面量
  const objectRegex = /\{\s*\n?\s*id:\s*['"]([^'"]+)['"]\s*,\s*text:\s*['"](.+?)['"]\s*,/g;
  let match;

  // 更完整的对象提取
  const blockContent = arrayMatch ? arrayMatch[1] : content;

  // 逐行解析策略：找到每个 { id: ... } 对象
  const lines = blockContent.split('\n');
  let currentObj = null;
  let braceDepth = 0;
  let objStr = '';

  for (const line of lines) {
    const trimmed = line.trim();
    if (!currentObj && trimmed.startsWith('{') && trimmed.includes('id:')) {
      currentObj = true;
      braceDepth = 0;
      objStr = '';
    }

    if (currentObj) {
      objStr += line + '\n';
      for (const ch of trimmed) {
        if (ch === '{') braceDepth++;
        if (ch === '}') braceDepth--;
      }
      if (braceDepth <= 0 && objStr.trim().length > 5) {
        // 尝试解析这个对象
        const parsed = parsePassageObject(objStr, source, sourceUrl);
        if (parsed) passages.push(parsed);
        currentObj = null;
        objStr = '';
      }
    }
  }

  return { passages, source, sourceUrl };
}

/**
 * 解析单个条文对象字符串
 */
function parsePassageObject(objStr, defaultSource, defaultUrl) {
  try {
    // 提取各字段
    const id = extractField(objStr, 'id');
    const text = extractField(objStr, 'text');
    if (!id || !text) return null;

    const chapter = extractField(objStr, 'chapter');
    const sv = extractField(objStr, 'sourceVerification') || 'verified_original';
    const keywordsMatch = objStr.match(/keywords:\s*\[([^\]]*)\]/);
    const keywords = keywordsMatch
      ? keywordsMatch[1].split(',').map(k => k.trim().replace(/['"]/g, '')).filter(Boolean)
      : [];

    // 提取 rule（如果有）
    let rule = null;
    const ruleMatch = objStr.match(/rule:\s*(\{[\s\S]*?applicableTo:\s*\[.*?\]\s*\})/);
    if (ruleMatch) {
      rule = parseRuleObject(ruleMatch[1]);
    }

    const passage = { id, text, sourceVerification: sv };
    if (chapter) passage.chapter = chapter;
    if (keywords.length > 0) passage.keywords = keywords;
    if (rule) passage.rule = rule;

    return passage;
  } catch {
    return null;
  }
}

function extractField(str, field) {
  const regex = new RegExp(`${field}:\\s*['"](.+?)['"]`);
  const m = str.match(regex);
  return m ? m[1] : null;
}

function parseRuleObject(ruleStr) {
  try {
    const dimension = extractField(ruleStr, 'dimension');
    const applicableMatch = ruleStr.match(/applicableTo:\s*\[([^\]]*)\]/);
    const applicableTo = applicableMatch
      ? applicableMatch[1].split(',').map(s => s.trim().replace(/['"]/g, '')).filter(Boolean)
      : ['yin'];

    // 简化：提取 effect
    const scoreDelta = ruleStr.match(/scoreDelta:\s*(-?\d+)/);
    const confidence = ruleStr.match(/confidence:\s*([\d.]+)/);
    const aspect = extractField(ruleStr, 'aspect');
    const recommendation = extractField(ruleStr, 'recommendation');

    // 提取 condition type
    const condType = extractField(ruleStr, 'type');

    if (!dimension || !condType) return null;

    const condition = { type: condType };
    const featuresMatch = ruleStr.match(/features:\s*\[([^\]]*)\]/);
    if (featuresMatch) {
      condition.features = featuresMatch[1].split(',').map(s => s.trim().replace(/['"]/g, '')).filter(Boolean);
    }
    const kwMatch = ruleStr.match(/keywords:\s*\[([^\]]*)\]/);
    if (kwMatch && condType === 'keyword_present') {
      condition.keywords = kwMatch[1].split(',').map(s => s.trim().replace(/['"]/g, '')).filter(Boolean);
    }

    const effect = {
      scoreDelta: scoreDelta ? parseInt(scoreDelta[1]) : 0,
      confidence: confidence ? parseFloat(confidence[1]) : 0.8,
      aspect: aspect || '',
    };
    if (recommendation) effect.recommendation = recommendation;

    return { dimension, condition, effect, applicableTo };
  } catch {
    return null;
  }
}

// ═══════════════════════════════════════
// 主逻辑
// ═══════════════════════════════════════

function processDirectory(dir, subDir = '') {
  const files = fs.readdirSync(dir);
  let totalPassages = 0;
  let totalFiles = 0;

  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);

    if (stat.isDirectory()) {
      if (file === 'json' || file === 'schema') continue; // 跳过输出目录
      const sub = processDirectory(fullPath, file);
      totalPassages += sub.totalPassages;
      totalFiles += sub.totalFiles;
      continue;
    }

    if (!file.endsWith('.ts') || SKIP_FILES.has(file)) continue;

    const content = fs.readFileSync(fullPath, 'utf-8');
    const { passages, source, sourceUrl } = extractPassagesFromTS(content, fullPath);

    if (passages.length === 0) {
      console.log(`  [跳过] ${subDir ? subDir + '/' : ''}${file} — 未提取到条文`);
      continue;
    }

    // 构建 JSON 输出
    const baseName = file.replace('.ts', '');
    const meta = KNOWN_META[baseName] || {};

    const jsonData = {
      meta: {
        source: source || baseName,
        author: meta.author || '佚名',
        dynasty: meta.dynasty || '不详',
        school: meta.school || '综合',
        ...(sourceUrl ? { sourceUrl } : {}),
        ...(meta.description ? { description: meta.description } : {}),
        lastVerified: new Date().toISOString().split('T')[0],
      },
      passages,
    };

    const outSubDir = subDir ? path.join(OUTPUT_DIR, subDir) : OUTPUT_DIR;
    if (!fs.existsSync(outSubDir)) fs.mkdirSync(outSubDir, { recursive: true });

    const outPath = path.join(outSubDir, `${baseName}.json`);
    fs.writeFileSync(outPath, JSON.stringify(jsonData, null, 2), 'utf-8');

    totalPassages += passages.length;
    totalFiles++;
    console.log(`  [OK] ${subDir ? subDir + '/' : ''}${baseName}.json — ${passages.length} 条`);
  }

  return { totalPassages, totalFiles };
}

console.log('═══════════════════════════════════════');
console.log('风水古籍条文 TS → JSON 迁移工具');
console.log('═══════════════════════════════════════');
console.log(`源目录: ${PASSAGES_DIR}`);
console.log(`输出目录: ${OUTPUT_DIR}`);
console.log('');

const result = processDirectory(PASSAGES_DIR);

console.log('');
console.log('═══════════════════════════════════════');
console.log(`迁移完成: ${result.totalFiles} 个文件, ${result.totalPassages} 条条文`);
console.log('注意: 原始 TS 文件未被删除，可安全回退');
console.log('═══════════════════════════════════════');
