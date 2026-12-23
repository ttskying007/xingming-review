#!/usr/bin/env node
/**
 * B4091 — **`try/catch` 里给输出字段赋值 ⇒ catch 时"整块功能静默消失"**（B4090 的普查）
 *
 * B4090 现场：`siteExtended = evaluateShopSiteExtended(..., input.favorableElements)` 在 try 里，
 * 缺字段抛 TypeError → 被 catch 吞 → `siteExtended = undefined` → 面板整块不渲染。
 * 日志里有 `console.warn`，界面上什么都没有。
 *
 * 判据：在 `try { ... }` 块内对**外层已声明的变量**赋值（形如 `foo = bar(...)`），
 * 且该 try 的 catch 里**只有 warn/注释**（没有兜底赋值）⇒ 候选。
 *
 * 三档：
 *   ✅ handled  —— catch 里有兜底赋值或显式 set 状态（如 `foo = null; degraded.push(...)`）
 *   ⚠ review    —— catch 里只 warn/注释（缺数据即整块消失，且用户看不出原因）
 *
 * 用法：node scripts/audit_catch_swallowed_output.mjs [--json] [--md <path>] [--gate]
 */
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const JSON_OUT = args.includes('--json');
const GATE = args.includes('--gate');
const mdIdx = args.indexOf('--md');
const MD_OUT = mdIdx >= 0 ? args[mdIdx + 1] : null;
const BASELINE = Number(process.env.CATCH_SWALLOW_BASELINE ?? 0);
const SCAN = (process.env.AUDIT_SCAN_DIRS ?? 'src/engine/fengshui').split(',');

const files = [];
function walk(d) {
  if (!fs.existsSync(d)) return;
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.ts') && !e.name.endsWith('.d.ts')) files.push(p);
  }
}
for (const d of SCAN) walk(d);

/**
 * B4093 — **已知可解释的豁免**（B3860 口径：白名单必须点到具体位置并写清理由，不许自动放行）。
 *
 * 这些地方 catch 里虽然不给同一变量赋值成"另一份数据"，
 * 但**已经把失败写进了用户能看到的字段**（`note: '计算失败：<原因>'`）⇒ 不是静默消失。
 */
const KNOWN_HANDLED = [
  {
    file: 'src/engine/fengshui/yin/index.ts',
    varName: 'waterConfluenceXue',
    reason: "catch 里把 note 写成「计算失败：<原因>」，面板「水交则龙止」卡直接显示（B4019 的 advisory 块本身就会在 note 里说明）",
  },
  {
    file: 'src/engine/fengshui/yin/index.ts',
    varName: 'twoWatersEmbrace',
    reason: "同上（B4020 的两水夹一脊卡；note 带失败原因）",
  },
  {
    file: 'src/engine/fengshui/dem_client.ts',
    varName: 'type',
    reason: "这是 .map() 回调内的单元素字段（let type = 'other'），catch 在很外层（整次查询失败 → return null），已由 B1246 降级链 + osmFetchFailed 覆盖；不是整块输出消失",
  },
  {
    file: 'src/engine/fengshui/yin/index.ts',
    varName: 'veinStandard',
    reason: "B4095 已加 `veinStandardDegradedReason` 并在 details 透出（旧结构仍可用）",
  },
  {
    file: 'src/engine/fengshui/yin/index.ts',
    varName: 'dem',
    reason: "catch 里**重试**同一次取数（`dem = await fetchTerrainData(...)` 两次），失败才抛；不是静默",
  },
  {
    file: 'src/engine/fengshui/yin/period_tokens.ts',
    varName: 'period',
    reason: "catch 里 `return { note: '元运解算失败', source: 'unavailable' }` —— 失败原因直接进返回值，面板可显示",
  },
  {
    file: 'src/engine/fengshui/yin/index.ts',
    varName: 'xueQing',
    reason: "B4094 已加 `xueQingDegradedReason` 并在 details 透出（原有 recordAndFlush 打点保留）",
  },
  {
    file: 'src/engine/fengshui/yin/index.ts',
    varName: 'osmWaterBodies',
    reason: "两处 try 的 catch 都已设 `osmFetchFailed=true` + `osmFailDetail`（Pass 1 处 B1246/W15，补拉处 B4094 新补），报告会显示「道路/水体数据获取失败」并提示分数可能偏高（B4086）",
  },
];
/**
 * B4095c — **"原因字段"本身不是"被吞的输出"**：`*DegradedReason` 这类变量写进 try 里
 * 正是"让降级可解释"的动作，判据应直接放行（否则会自己把自己列为待裁定）。
 */
const isReasonField = (varName) => /(DegradedReason|DegradedSections)$/.test(varName);
const isKnownHandled = (file, varName) =>
  isReasonField(varName) ||
  KNOWN_HANDLED.some((k) => k.varName === varName && file.endsWith(k.file.replace('src/', '')));

/**
 * B5648 —— **括号计数必须懂模板串**（本批踩到：闸门自己算错，把一个真兜底判成"只 warn"）。
 *
 * 现场：`yin/index.ts` 的微地形重算 try 里有 `` `…${Math.round(localRes)}m/格…` ``，
 * 朴素 `{`/`}` 计数把 `${…}` 的 `}` 当成块结束 ⇒ try 提前结束、`catch` 关联到**后面另一个** try 的 catch
 * ⇒ `featureRefinement = refineFailureNote(e)` 明明在兜底，却被判成 review（假红）。
 * 这里用一个最小词法器：认出 `'` / `"` / 模板串（含 `${…}` 嵌套），只数**代码层**的 `{` `}`。
 */
function depthDelta(line) {
  let d = 0;
  let mode = 'code';       // code | single | double | template
  const stack = [];        // 模板插值栈：记录 `${` 打开时的括号深度
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    const next = line[i + 1];
    if (mode === 'single') {
      if (ch === '\\') { i++; continue; }
      if (ch === "'") mode = 'code';
      continue;
    }
    if (mode === 'double') {
      if (ch === '\\') { i++; continue; }
      if (ch === '"') mode = 'code';
      continue;
    }
    if (mode === 'template') {
      if (ch === '\\') { i++; continue; }
      if (ch === '`') { mode = 'code'; continue; }
      if (ch === '$' && next === '{') { d += 1; stack.push(d); mode = 'code'; i++; continue; }
      continue;
    }
    // code
    if (ch === "'") { mode = 'single'; continue; }
    if (ch === '"') { mode = 'double'; continue; }
    if (ch === '`') { mode = 'template'; continue; }
    if (ch === '/' && next === '/') break;      // 行注释
    if (ch === '{') { d += 1; continue; }
    if (ch === '}') {
      if (stack.length && stack[stack.length - 1] === d) { stack.pop(); d -= 1; mode = 'template'; continue; }
      d -= 1;
    }
  }
  return d;
}

const hits = [];
for (const f of files) {
  const lines = fs.readFileSync(f, 'utf8').split(String.fromCharCode(10));
  for (let i = 0; i < lines.length; i++) {
    if (!/^\s*try\s*\{\s*$/.test(lines[i])) continue;
    // 找 try 块内第一处"对外层变量赋值"（形如 `  x = f(...)` / `  x = ...`）
    let assign = null;
    let depth = 0;
    let j = i;
    for (; j < lines.length && j < i + 60; j++) {
      const l = lines[j];
      /**
       * B5648b —— try 的结束是 `} catch (...) {` / `} finally {` 那一行，**不是**它的净括号归零处：
       * catch 行本身 `}`+`{` 净 0，若继续把 catch 体算进去，扫描会停在**整个 catch 结束时**
       * ⇒ 随后找 catch 只能找到下一个（不相干）的，兜底赋值看不见（B5648 假红）。
       */
      if (j > i && /^\s*\}\s*(catch|finally)\b/.test(l)) break;
      depth += depthDelta(l);
      if (j > i && !assign) {
        const m = l.match(/^\s{2,}([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*[^=]/);
        if (m && !/^\s*(const|let|var)\b/.test(l)) assign = { name: m[1], line: j + 1 };
      }
      if (j > i && depth <= 0) break;
    }
    if (!assign) continue;
    // catch 块内容（B5648b：j 已停在 `} catch` 那一行）
    let k = j;
    while (k < lines.length && !/catch\s*(\(|\{)/.test(lines[k])) k++;
    if (k >= lines.length) continue;
    /**
     * B4092b — **catch 行常是 `} catch (err) {`**（前面那个 `}` 是上一块的闭合）。
     * 首版从 `cd=0` 起算 ⇒ 该行 `{`+1 / `}`-1 = 0 ⇒ 下一行立刻 break，
     * 于是 body 里永远看不到 `markDegraded(...)` ⇒ 刚修好的 5 处仍被列为待裁定。
     * 修：起始 `cd` 取 **catch 行最后一个 `{` 之后**的净值。
     */
    let cd = 0, end = k, body = [];
    {
      const lastOpen = lines[k].lastIndexOf('{');
      const tail = lastOpen >= 0 ? lines[k].slice(lastOpen) : lines[k];
      cd = depthDelta(tail);
    }
    for (; end < lines.length && end < k + 40; end++) {
      const l = end === k ? '' : lines[end]; // catch 行已单独计入 cd
      cd += depthDelta(l);
      body.push(lines[end]);
      if (end > k && cd <= 0) break;
    }
    const bodyText = body.join(' ');
    /**
     * B4092 — `handled` 判据必须认识"降级登记"：`markDegraded('块名', err)` /
     * `degradedSections.push(...)` 都表示"这块消失会被如实告知"，与"给同一变量兜底"等价。
     * （首版只认后两者 ⇒ 刚修完的 `frontDesign` / `dragonClassification` 仍被列为待裁定。）
     */
    const handled = bodyText.includes(assign.name + ' =')
      || bodyText.includes('degraded.push')
      || bodyText.includes('moduleSkips.push')
      || bodyText.includes('notes.push')
      || bodyText.includes('markDegraded(')
      || bodyText.includes('degradedSections.push(');

    /**
     * B4091b — **必须区分"输出字段"与"内部变量"**（首版 34 个候选里绝大多数是假阳性）。
     * `lastErr` / `delay` / `resp` 这类循环内临时变量被 catch 吞掉是正常的；
     * 真正的问题是**要返回给前端的字段**（`siteExtended` / `frontDesign` / `passageEvidence`）消失。
     *
     * 判据：该变量在**同文件其他地方**以对象字面量键出现（`  siteExtended,` 或 `  siteExtended:`）。
     */
    const src = lines.join(String.fromCharCode(10));
    const noun = assign.name; // 标识符无需转义（判据只有字母数字下划线）
    const usedInObject = new RegExp('[ ]{2,}' + noun + '[ ]*[,:]', 'm').test(src);
    if (!usedInObject) continue;
    const relFile = path.relative(process.cwd(), f).split(String.fromCharCode(92)).join('/');
    if (isKnownHandled(relFile, assign.name)) continue;
    hits.push({
      file: relFile,
      tryLine: i + 1,
      varName: assign.name,
      varLine: assign.line,
      verdict: handled ? 'handled' : 'review',
    });
  }
}

const review = hits.filter((h) => h.verdict === 'review');
const out = { at: new Date().toISOString(), batch: 'B4091', scanned: files.length, total: hits.length, handled: hits.length - review.length, review: review.length, baseline: BASELINE, hits };
if (MD_OUT) {
  const L = ['# try/catch 吞掉输出字段（B4091）', '', `扫描 ${files.length} 文件｜候选 ${hits.length}｜catch 有兜底 ${out.handled}｜**待裁定 ${review.length}**`, '', '## ⚠ 待裁定（catch 只 warn ⇒ 整块静默消失）', ''];
  for (const h of review) L.push(`- \`${h.file}:${h.tryLine}\` — \`${h.varName} = …\``);
  fs.writeFileSync(MD_OUT, L.join(String.fromCharCode(10)), 'utf8');
}
if (JSON_OUT) console.log(JSON.stringify(out, null, 2));
else {
  console.log(`扫描 ${files.length} 文件｜候选 ${hits.length}｜catch 有兜底 ${out.handled}｜待裁定 ${review.length}（基线 ${BASELINE}）`);
  for (const h of review.slice(0, 12)) console.log(`  ⚠ ${h.file}:${h.tryLine}  ${h.varName} = …`);
}
if (GATE && review.length > BASELINE) {
  console.error(`\n❌ 待裁定 ${review.length} > 基线 ${BASELINE}（"catch 只 warn"的地方新增需登记或给兜底）`);
  process.exit(1);
}
process.exit(0);
