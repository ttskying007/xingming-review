/**
 * B3872 — 把白名单里的"键域已穷举"从**散文**变成**机器验证**
 *
 * 由来（B3860 的教训）：白名单写错理由时，闸门会替错误背书。当时那条
 * `MOUNTAIN_DIR: '仅用于方位展示'` 就是错的。现在要求每张白名单表**声明 domain**，
 * 由本脚本去源码里**找到那张表的定义**并核对：键数 == 域基数 且 键 ⊆ 域字母表。
 *
 * 用法：node scripts/check_fallback_whitelist_domains.mjs [--json]
 *   违规（表找不到 / 键数不符 / 有越界键）⇒ exit 1
 */
import fs from 'node:fs';
import path from 'node:path';
import { resolveOutPath, evidencePath } from './lib/out_path.mjs';   // B5576：证据目录可覆盖   // B4878：落点支持绝对路径
import { SAFE_FALLBACK_TABLES } from './lib/silent_fallback_whitelist.mjs';
import { assertKnownFlags } from './lib/cli_flags.mjs';

const asJson = process.argv.includes('--json');
const classify = process.argv.includes('--classify'); // B3874：分诊模式（读普查证据，输出有序 backlog）
const ROOT = process.cwd();
// B3948：未知参数直接失败（否则打错开关会静默退化成"只报告不判定"）
assertKnownFlags(process.argv, ['--suggest', '--classify', '--gate', '--json', '--md'], 'node scripts/check_fallback_whitelist_domains.mjs [--suggest] [--classify] [--gate] [--json] [--md]');
const SRC = path.join(ROOT, 'src/engine/fengshui');

/** 域定义（字母表 + 基数） */
export const DOMAINS = {
  MOUNTAIN_24: {
    size: 24,
    alphabet: ['子', '癸', '丑', '艮', '寅', '甲', '卯', '乙', '辰', '巽', '巳', '丙', '午', '丁', '未', '坤', '申', '庚', '酉', '辛', '戌', '乾', '亥', '壬'],
  },
  GUA_8: { size: 8, alphabet: ['乾', '兑', '离', '震', '巽', '坎', '艮', '坤'] },
  PALACE_9: { size: 9, alphabet: ['1', '2', '3', '4', '5', '6', '7', '8', '9'] },
  ZHI_12: { size: 12, alphabet: ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] },
  GAN_10: { size: 10, alphabet: ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'] },
  WUXING_5: { size: 5, alphabet: ['木', '火', '土', '金', '水'] },
  /** B3872c：洛书九宫 = 八卦 + 中宫（`BAGUA_LUOSHU` 实际 9 键，原白名单误写「八卦枚举」） */
  LUOSHU_9: { size: 9, alphabet: ['乾', '兑', '离', '震', '巽', '坎', '艮', '坤', '中'] },
  /** B3875：河图数 1..10（`HETU_WUXING`） */
  NUM_1_10: { size: 10, alphabet: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'] },
  /** B3876：0..8 索引表（奇门 `palaceWxMap`：0=中宫，1..8=八宫） */
  NUM_0_8: { size: 9, alphabet: ['0', '1', '2', '3', '4', '5', '6', '7', '8'] },
  /** B3876：楼层尾数 0..10（`FLOOR_WUXING` 含 10 与 0 两个特例键） */
  /** B3884：二十八宿动物（`ANIMAL_JIXIONG`） */
  ANIMAL_28: { size: 28, alphabet: ['蛟', '龙', '貉', '兔', '狐', '虎', '豹', '獬', '牛', '蝠', '鼠', '燕', '猪', '貐', '狼', '狗', '雉', '鸡', '乌', '猴', '猿', '犴', '羊', '獐', '马', '鹿', '蛇', '蚓'] },
  NUM_0_10: { size: 11, alphabet: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'] },
  /** B5684：八宅八星（生气/天医/延年/伏位/绝命/五鬼/六煞/祸害） */
  BAZHAI_8: { size: 8, alphabet: ['生气', '天医', '延年', '伏位', '绝命', '五鬼', '六煞', '祸害'] },
  /** B3876：九宫星 1..9（`STAR_ELEMENT`） */
  PALACE_STAR_9: { size: 9, alphabet: ['1', '2', '3', '4', '5', '6', '7', '8', '9'] },
};

function walk(dir, out = []) {
  let names = [];
  try { names = fs.readdirSync(dir); } catch { return out; }
  for (const n of names) {
    const p = path.join(dir, n);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (/\.ts$/.test(n)) out.push(p);
  }
  return out;
}

const files = walk(SRC).map((f) => ({ rel: path.relative(ROOT, f).split(path.sep).join('/'), text: fs.readFileSync(f, 'utf8') }));

/** 在源码里找 `const <NAME>[: type] = { ... }` 并抽第一层键 */
function findTableKeys(name) {
  const re = new RegExp('(?:const|export const)[ ]+' + name + '(?![A-Za-z0-9_$])[^=]*=[ ]*[{]');
  for (const f of files) {
    const m = re.exec(f.text);
    if (!m) continue;
    const start = f.text.indexOf('{', m.index);
    let depth = 0;
    let end = -1;
    for (let i = start; i < f.text.length; i++) {
      if (f.text[i] === '{') depth += 1;
      else if (f.text[i] === '}') { depth -= 1; if (depth === 0) { end = i + 1; break; } }
    }
    if (end < 0) continue;
    const body = f.text.slice(start + 1, end - 1);
    /**
     * B3872b：键是**一行多个**写的（`'壬': '水', '子': '水', …`），按行取只会拿到每行第一个。
     * 改成"深度 0 状态下扫描键"：遇到引号/标识符后紧跟冒号就记一个键。
     * 注意：本文件已多次被"反斜杠被 heredoc 吃掉"咬到，这里**不用任何正则转义**，逐字符判断。
     */
    const keys = new Set();
    let keyDepth = 0;
    let i = 0;
    const isIdent = (c) => (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c === '_' || c === '$';
    while (i < body.length) {
      const ch = body[i];
      if (ch === '{' || ch === '[' || ch === '(') { keyDepth += 1; i += 1; continue; }
      if (ch === '}' || ch === ']' || ch === ')') { keyDepth -= 1; i += 1; continue; }
      if (keyDepth === 0 && (ch === "'" || ch === '"')) {
        // 引号键：读到这里并向后找同种引号
        const quote = ch;
        let j = i + 1;
        while (j < body.length && body[j] !== quote) j += 1;
        const keyText = body.slice(i + 1, j);
        if (body[j + 1] === ':') keys.add(keyText);
        i = j + 1;
        continue;
      }
      if (keyDepth === 0 && isIdent(ch)) {
        // 标识符/数字键：`1:` 或 `foo:`（不进注释内容）
        let j = i;
        while (j < body.length && isIdent(body[j])) j += 1;
        const keyText = body.slice(i, j);
        if (body[j] === ':' && !body.slice(Math.max(0, i - 2), i).includes('/')) keys.add(keyText);
        i = j;
        continue;
      }
      i += 1;
    }
    return { file: f.rel, keys: [...keys] };
  }
  return null;
}

/**
 * B3873：`--suggest` —— 对**所有出现在普查结果里的表**尝试匹配已知域。
 * 用途：把"键域已穷举"从人工判断变成"机器先说它到底等于哪个域"，
 * 人工只需要确认"这张表的语义是否确实服从该域"（例如 `X_ALIAS` 恰好 24 键但语义不是 24 山时要拒绝）。
 */
const suggest = process.argv.includes('--suggest');
// B3894：三条路径都可用环境变量隔离（drill 用另一份，避免与主证据互相覆盖）
const AUDIT_EVIDENCE = resolveOutPath(process.env.AUDIT_EVIDENCE_FILE || evidencePath('_tmp_b3858_silent_fallbacks.json'), ROOT);
let candidateTables = Object.keys(SAFE_FALLBACK_TABLES);
if (classify) {
  let ev = null;
  try { ev = JSON.parse(fs.readFileSync(AUDIT_EVIDENCE, 'utf8')); } catch { /* 无证据则空跑 */ }
  const sites = ev?.riskySites ?? [];
  const declaredSet = new Set(Object.keys(SAFE_FALLBACK_TABLES));
  const byTable = new Map();
  for (const h of sites) {
    const cur = byTable.get(h.table) ?? { table: h.table, n: 0, fallbacks: new Set(), files: new Set() };
    cur.n += 1;
    cur.fallbacks.add(String(h.fallback));
    cur.files.add(h.file);
    byTable.set(h.table, cur);
  }
  const SEMANTIC = ['木', '火', '土', '金', '水', '坎', '离', '震', '巽', '艮', '坤', '乾', '兑',
    '吉', '凶', '地元龙', '天元龙', '人元龙', '太阳', '太阴'];
  const bucket = (fb) => {
    const v = String(fb);
    if (v === '' || v === '?' || v === '未知' || v === '无') return 'sentinel';
    if (['0', '1', '-1'].includes(v)) return 'zeroish';
    if (SEMANTIC.includes(v)) return 'semantic';
    return 'other';
  };
  const out = { semantic: [], zeroish: [], other: [], sentinel: [] };
  for (const [, info] of byTable) {
    if (declaredSet.has(info.table)) continue; // 已入表的不再进 backlog
    const cats = new Set([...info.fallbacks].map(bucket));
    const cat = cats.has('semantic') ? 'semantic' : cats.has('other') ? 'other' : cats.has('zeroish') ? 'zeroish' : 'sentinel';
    out[cat].push({ table: info.table, sites: info.n, fallbacks: [...info.fallbacks].slice(0, 4), files: [...info.files].slice(0, 2) });
  }
  for (const k of ['semantic', 'other', 'zeroish', 'sentinel']) out[k].sort((a, b) => b.sites - a.sites);
  console.log(`未入表分诊：semantic ${out.semantic.length} / other ${out.other.length} / zeroish ${out.zeroish.length} / sentinel ${out.sentinel.length}`);
  for (const k of ['semantic', 'other']) {
    console.log(`[${k}]`);
    for (const r of out[k].slice(0, 12)) console.log(`  · ${r.table}（${r.sites} 处）兜底=${r.fallbacks.join('/')} 例=${r.files[0]}`);
  }
  fs.mkdirSync(path.join(ROOT, 'docs/evidence'), { recursive: true });
  fs.writeFileSync(
    resolveOutPath(process.env.AUDIT_CLASSIFY_FILE || evidencePath('_tmp_b3874_fallback_backlog.json'), ROOT),
    JSON.stringify({ at: new Date().toISOString(), out }, null, 1),
  );
  if (process.argv.includes('--gate') && out.semantic.length > 0) {
    console.error(`✗ semantic 档仍有 ${out.semantic.length} 张表（缺数据会落成具体结论）：`);
    for (const r of out.semantic) console.error(`  · ${r.table}（${r.sites} 处，兜底=${r.fallbacks.join('/')}）`);
    process.exit(1);
  }
  process.exit(0);
}

if (suggest) {
  try {
    const ev = JSON.parse(fs.readFileSync(AUDIT_EVIDENCE, 'utf8'));
    candidateTables = [...new Set([...candidateTables, ...(ev.tables ?? [])])].sort();
  } catch { /* 没证据就只查白名单 */ }
}

/**
 * B3874：`--classify` —— 把"未匹配已知域"的表按**兜底值的语义类别**分诊，产出有序 backlog。
 * 分类依据只有兜底字面量本身（不做语义推断）：
 *   · `sentinel`：`''` / `'?'` / `'未知'` / `'无'` —— 展示占位，风险低；
 *   · `zeroish`：`0` / `1` / `-1` —— 可选数值/哨兵，需看调用方是否按"无效"分支处理；
 *   · `semantic`：五行/卦/星/龙/吉凶等**领域值** —— 风险最高（缺数据 ⇒ 落成一个具体结论）。
 */
const rows = [];
for (const [table, spec] of Object.entries(SAFE_FALLBACK_TABLES)) {
  let domainName = typeof spec === 'object' && spec !== null ? spec.domain : null;
  const declared = !!domainName;
  if (!domainName) {
    if (!suggest) continue; // 常规模式只验"已声明 domain"的表
    // --suggest：自动找匹配域（键集**完全等于**某域字母表）
    const found0 = findTableKeys(table);
    if (!found0) continue;
    for (const [dn, dv] of Object.entries(DOMAINS)) {
      if (found0.keys.length !== dv.size) continue;
      if (found0.keys.every((k) => dv.alphabet.includes(k))) { domainName = dn; break; }
    }
    if (!domainName) continue;
  }
  const dom = DOMAINS[domainName];
  if (!dom) {
    rows.push({ table, domain: domainName, ok: false, problem: `未知 domain：${domainName}` });
    continue;
  }
  const found = findTableKeys(table);
  if (!found) {
    rows.push({ table, domain: domainName, ok: false, problem: '源码里找不到该表定义' });
    continue;
  }
  const bad = found.keys.filter((k) => !dom.alphabet.includes(k));
  const missing = dom.alphabet.filter((a) => !found.keys.includes(a));
  const ok = found.keys.length === dom.size && bad.length === 0;
  rows.push({
    table, domain: domainName, ok, declared,
    file: found.file, keys: found.keys.length, expected: dom.size,
    problem: ok ? undefined : `键数 ${found.keys.length}/${dom.size}${bad.length ? `，越界键 ${bad.slice(0, 5).join(',')}` : ''}${missing.length ? `，缺 ${missing.slice(0, 5).join(',')}` : ''}`,
  });
}

const badRows = rows.filter((r) => !r.ok);
if (suggest) {
  const cand = rows.filter((r) => r.ok && !r.declared);
  console.log(`可入表候选（键集恰好等于某已知域）：${cand.length} 张`);
  for (const r of cand) console.log(`  · ${r.table} → ${r.domain}（${r.keys} 键，${r.file}）`);
  const unmatched = candidateTables.filter((tb) => !rows.some((r) => r.table === tb));
  console.log(`未匹配到已知域：${unmatched.length} 张（${unmatched.slice(0, 10).join(', ')}${unmatched.length > 10 ? ' …' : ''}）`);
}
if (asJson) {
  process.stdout.write(JSON.stringify({ at: new Date().toISOString(), checked: rows.length, failed: badRows.length, rows }, null, 1) + String.fromCharCode(10));
} else {
  console.log(`白名单 domain 校验：检查 ${rows.length} 张表，${badRows.length} 张不符`);
  for (const r of badRows) console.log(`  · ${r.table}（${r.domain}）：${r.problem}`);
}

fs.mkdirSync(path.join(ROOT, 'docs/evidence'), { recursive: true });
fs.writeFileSync(
  resolveOutPath(process.env.AUDIT_DOMAINS_FILE || evidencePath('_tmp_b3872_whitelist_domains.json'), ROOT),
  JSON.stringify({ at: new Date().toISOString(), checked: rows.length, failed: badRows.length, rows }, null, 1),
);

if (badRows.length > 0) process.exit(1);
