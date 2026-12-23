/**
 * R4 本地知识库关键字识别（命主/其他人员身份判断）
 *
 * 背景：批命「需求⑤」手机号客户资料库原为「TXT 键值行 + 手机号精确匹配」，
 * 只能按 11 位手机号定位，无法用姓名/昵称/邮箱/身份证等「部分信息」检索，
 * 也无法区分档案里的人是命主还是六亲。R4 升级为 JSON 知识库：
 *   - 数据：server/data/knowledge_base.json（persons 数组，见文件头注释）
 *   - 识别：identifyPersons(text, base) 跨八维度交叉匹配 → 候选 + 命中字段 +
 *     置信度 + 身份/关系，供批命端「部分信息 → 定位命主/其他人员档案」。
 *
 * 兼容：TXT 通道（GET /api/customer-profile）原样保留；JSON 为新增入口。
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync, renameSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { REPO_ROOT } from './esm_paths.ts';   // B5642

// 以模块自身定位数据目录（双环境兼容：tsx dev 用 import.meta.url；esbuild CJS 产物
// dist/server.cjs 下 import.meta.url 为空，回退 __dirname，且 __dirname 指向 dist/，
// 需上溯到 server/ 才与 dev 落点一致（customer_profile.ts 同型惯例））
const KB_DIR =
  true
    ? path.join(REPO_ROOT, 'server', 'data')   // B5642：ESM 安全（打包/直跑同一路径）
    : fileURLToPath(new URL('data', import.meta.url));

/** 识别维度（八类关键字；姓名/昵称/地址为弱格式——反向包含匹配，其余为强格式——正则提取） */
export const IDENTITY_DIMENSIONS = ['姓名', '昵称', '手机', '身份证号', '邮箱', 'QQ号', '地址', '车牌号'] as const;
export type KnowledgeDimension = (typeof IDENTITY_DIMENSIONS)[number];

export type PersonIdentity = '命主' | '其他人员';

/** 知识库人员条目：identity 身份、relation 与命主关系（命主为空串）、keywords 八维度、profile 档案键值 */
export interface KnowledgePerson {
  id: string;
  identity: PersonIdentity;
  relation: string;
  name: string;
  keywords: Partial<Record<KnowledgeDimension, string[]>>;
  profile: Record<string, string>;
}

export interface KnowledgeBase {
  version?: number;
  persons: KnowledgePerson[];
}

export interface PersonKeywordHit {
  dimension: KnowledgeDimension;
  keyword: string;
}

/** 识别候选：person + 命中明细 + 置信度（命中维度数 / 输入信号总数，0-1） */
export interface IdentifyCandidate {
  person: KnowledgePerson;
  matched: PersonKeywordHit[];
  confidence: number;
}

export interface ExtractedKeyword {
  dimension: KnowledgeDimension;
  keyword: string;
}

// ═══════════════════════════════════════
// 归一化与匹配
// ═══════════════════════════════════════

/** 关键字归一化：去空白与常见分隔符（连字符等）+ 小写（中文不受影响；
 * 手机号如 138-0013-8000 归一为 13800138000；邮箱/车牌/QQ 忽略大小写）。
 * 去分隔符双向同步幂等，不破坏 keywordIncluded 的包含关系。 */
export function normalizeKeyword(v: string): string {
  return v.trim().replace(/[\s-]/g, '').toLowerCase();
}

/**
 * 包含匹配（双向）：文本包含关键字 或 关键字包含文本。
 * 后向分支支持「部分信息」（如输入「张明」命中「张明远」）；长度 < 2 的碎片不参与，
 * 避免单字（如「张」）把同姓人员全部引爆。
 */
export function keywordIncluded(text: string, keyword: string): boolean {
  const t = normalizeKeyword(text);
  const k = normalizeKeyword(keyword);
  // 空文本/空关键字无信号；JS 中 'x'.includes('') 恒为 true，必须显式拦截空文本
  if (!t || !k || k.length < 2) return false;
  return t.includes(k) || k.includes(t);
}

// ═══════════════════════════════════════
// 强格式关键字提取（正则）
// ═══════════════════════════════════════

/**
 * 从自由文本提取强格式关键字（手机/身份证/邮箱/QQ/车牌）。
 * QQ 纯数字段与手机/身份证存在区间重叠（如 11 位手机号也是 5-12 位数字），
 * 用 occupied 区间表保证每个字符段只归属一个维度，防重复提取。
 */
export function extractKeywords(text: string): ExtractedKeyword[] {
  const out: ExtractedKeyword[] = [];
  const occupied: Array<[number, number]> = [];
  const push = (dimension: KnowledgeDimension, keyword: string, start: number, end: number) => {
    if (occupied.some(([s, e]) => start < e && end > s)) return;
    occupied.push([start, end]);
    if (!out.some(o => o.dimension === dimension && o.keyword === keyword)) {
      out.push({ dimension, keyword });
    }
  };
  // 身份证号（18 位，末位可为 X）——先占位，防其内部出生日期段（如 1988…）被手机号规则误提取
  for (const m of text.matchAll(/\d{17}[\dXx]/g)) {
    push('身份证号', m[0].toUpperCase(), m.index, m.index + m[0].length);
  }
  // 手机号（11 位，1 开头，第二位 3-9；与身份证重叠段跳过）
  for (const m of text.matchAll(/1[3-9]\d{9}/g)) {
    push('手机', m[0], m.index, m.index + m[0].length);
  }
  // 邮箱
  for (const m of text.matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g)) {
    push('邮箱', m[0].toLowerCase(), m.index, m.index + m[0].length);
  }
  // QQ 号（5-12 位、非 0 开头、前后非数字的独立段）
  for (const m of text.matchAll(/(?<!\d)[1-9]\d{4,11}(?!\d)/g)) {
    push('QQ号', m[0], m.index, m.index + m[0].length);
  }
  // 车牌号（省份汉字 + 字母 + 5~6 位字母数字，含挂/学/警等结尾）
  for (const m of text.matchAll(/[京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼][A-HJ-NP-Z][A-HJ-NP-Z0-9]{4,5}[A-HJ-NP-Z0-9挂学警]/g)) {
    push('车牌号', m[0], m.index, m.index + m[0].length);
  }
  return out;
}

// ═══════════════════════════════════════
// 读写
// ═══════════════════════════════════════

/** 知识库文件路径（KNOWLEDGE_BASE_FILE 仅用于测试隔离，与 CONFIG_FILE 同性质） */
export function knowledgeBaseFilePath(): string {
  return process.env.KNOWLEDGE_BASE_FILE ?? path.join(KB_DIR, 'knowledge_base.json');
}

/** 读取知识库（文件缺失/损坏 → 空库；每次现读，改动即时生效） */
export function loadKnowledgeBase(file: string = knowledgeBaseFilePath()): KnowledgeBase {
  try {
    if (!existsSync(file)) return { persons: [] };
    const raw = JSON.parse(readFileSync(file, 'utf8')) as Partial<KnowledgeBase>;
    return { version: raw.version, persons: Array.isArray(raw.persons) ? raw.persons : [] };
  } catch (err) {
    console.warn('[knowledge_base] 知识库读取失败，按空库处理:', err);
    return { persons: [] };
  }
}

/** 写知识库（原子替换：先写临时文件再 rename，防写半程崩溃损坏） */
export function saveKnowledgeBase(base: KnowledgeBase, file: string = knowledgeBaseFilePath()): KnowledgeBase {
  mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, JSON.stringify(base, null, 2), 'utf8');
  renameSync(tmp, file);
  return base;
}

// ═══════════════════════════════════════
// 身份识别
// ═══════════════════════════════════════

/**
 * 关键字识别：输入自由文本（可含多个关键字/上下文），跨八维度交叉匹配。
 * - 强格式维度（手机/身份证/邮箱/QQ/车牌）：正则提取后与各 person.keywords 精确比对；
 * - 弱格式维度（姓名/昵称/地址）：各 person.keywords 对文本做双向包含匹配；
 * - 置信度 = 该 person 命中维度数 / 输入信号总数（信号 = 强格式提取数 + 弱格式出现的关键字数）；
 * - 返回按置信度降序的候选列表（无命中返回空数组）。
 */
export function identifyPersons(text: string, base: KnowledgeBase): IdentifyCandidate[] {
  const normalized = normalizeKeyword(text);
  if (!normalized) return [];

  const strong = extractKeywords(normalized);
  const strongByDim = new Map<KnowledgeDimension, string[]>();
  for (const s of strong) {
    const list = strongByDim.get(s.dimension) ?? [];
    list.push(s.keyword);
    strongByDim.set(s.dimension, list);
  }

  const perPerson = new Map<string, PersonKeywordHit[]>();
  const pushHit = (id: string, hit: PersonKeywordHit) => {
    const list = perPerson.get(id) ?? [];
    if (!list.some(h => h.dimension === hit.dimension && h.keyword === hit.keyword)) list.push(hit);
    perPerson.set(id, list);
  };

  // 弱格式命中去重信号（跨 person 同值只计一次，如共享家庭地址）
  const softSignals = new Set<string>();

  for (const p of base.persons) {
    for (const [dimRaw, kws] of Object.entries(p.keywords ?? {})) {
      const dim = dimRaw as KnowledgeDimension;
      if (!IDENTITY_DIMENSIONS.includes(dim) || !kws?.length) continue;
      const strongHits = strongByDim.get(dim);
      if (strongHits) {
        // 强格式：提取值必须精确命中该 person 的 keywords 才算（两侧同归一化，车牌/邮箱忽略大小写）
        for (const kw of strongHits) {
          if (kws.some(k => normalizeKeyword(k) === normalizeKeyword(kw))) pushHit(p.id, { dimension: dim, keyword: kw });
        }
      } else {
        // 弱格式：双向包含匹配
        for (const kw of kws) {
          if (keywordIncluded(normalized, kw)) {
            pushHit(p.id, { dimension: dim, keyword: kw });
            softSignals.add(normalizeKeyword(kw));
          }
        }
      }
    }
  }

  const signal = strong.length + softSignals.size;
  const candidates: IdentifyCandidate[] = [];
  for (const [id, hits] of perPerson) {
    if (hits.length === 0) continue;
    const dims = new Set(hits.map(h => h.dimension));
    const person = base.persons.find(p => p.id === id);
    if (!person) continue;
    candidates.push({ person, matched: hits, confidence: dims.size / Math.max(1, signal) });
  }
  return candidates.sort((a, b) => b.confidence - a.confidence || b.matched.length - a.matched.length);
}

/** 便捷函数：默认库识别（路由层用） */
export function identifyText(text: string, file?: string): IdentifyCandidate[] {
  return identifyPersons(text, loadKnowledgeBase(file));
}
