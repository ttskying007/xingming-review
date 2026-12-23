/**
 * B4375 —— **图层构建的"两条链"必须等价**（构造链 vs `updateTerrain` 重建链）
 *
 * 由来：B4372/B4374 连续两批栽在同一处 —— `buildXingjia` 只进构造链，而**报告到达走的是 `updateTerrain`**，
 * 于是"图层注册了、开关也能点、真机却是空的"。本闸门把这一类**结构性**检查出来。
 *
 * 判据：对每个 `private/public buildXxx()` 声明，若它**从 `updateTerrain()` 出发不可达**（含传递调用），
 * 必须在 `WHITELIST` 里写明"为什么不需要重建"；否则 exit 1。
 *
 * 传递性：把每个 builder 的函数体切出来，收集其中 `this.buildY()` 调用做闭包。
 * 函数体定位**必须带访问修饰符**（`private buildX(`）—— 否则会匹配到调用点 `this.buildX();`，
 * 再一路 `[^{]*` 吞到下一个 `{`，把"函数体"取成别处的片段（首版就这样误报 9 个）。
 *
 * 用法：node scripts/audit_layer_build_parity.mjs [--gate] [--json]
 *
 * B4376 —— **第二条判据**：引擎注册的每个图层类型都必须有**面板开关**（`LAYER_CONFIG` 的 id），
 * 否则"用户关不掉它"（用户反馈："很多可视化没有开关"）。反向不要求（开关可以绑非图层的东西，如 2D 山体阴影）。
 * 例外要在 `TOGGLE_EXEMPT` 里写理由。
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const argv = process.argv.slice(2);
const KNOWN = new Set(['--gate', '--json']);
const unknown = argv.filter((a) => a.startsWith('--') && !KNOWN.has(a));
if (unknown.length) {
  console.error(`✗ 未知参数：${unknown.join(' ')}`);
  console.error('用法：node scripts/audit_layer_build_parity.mjs [--gate] [--json]');
  process.exit(2);
}
const GATE = argv.includes('--gate');
const AS_JSON = argv.includes('--json');

const FILE = process.env.ENGINE_FILE || 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts';

/**
 * 允许"只建一次"的构建函数（必须写理由；理由要能对上"它不依赖会变的数据"）。
 * ⚠ 别往里加"暂时没修"的项 —— 那等于把闸门关掉（B3860 的教训）。
 */
export const WHITELIST = {
  buildSkyDome: '天空穹顶：纯静态几何（不依赖 DEM/报告/情景），建一次即可',
};

/**
 * 取函数体（花括号配对）。
 * @param requireModifier builder 必须带 `private|public|protected`（防匹配调用点）；
 *                        `updateTerrain` 这类无修饰符的方法传 false。
 */
export function functionBody(src, name, requireModifier = true) {
  const mod = requireModifier ? '(?:private|public|protected)\\s+' : '(?:private|public|protected\\s+)?';
  const re = new RegExp(`${mod}${name}\\s*\\([^)]*\\)[^{]*\\{`, 'm');
  const m = re.exec(src);
  if (!m) return '';
  let i = m.index + m[0].length - 1;      // 指向 '{'
  let depth = 0;
  const start = i;
  for (; i < src.length; i += 1) {
    const c = src[i];
    if (c === '{') depth += 1;
    else if (c === '}') {
      depth -= 1;
      if (depth === 0) return src.slice(start + 1, i);
    }
  }
  return src.slice(start + 1);
}

// B4375：**允许带参数**（`this.buildRibbonMesh(wb.coordinates, …)` 这类 helper 也是被外层 builder 调用的）
const callsIn = (body) => [...body.matchAll(/this[.](build[A-Za-z0-9_]+)\s*[(]/g)].map((m) => m[1]);

export function analyze(src) {
  const declared = [...new Set([...src.matchAll(/(?:private|public|protected)\s+(build[A-Za-z0-9_]+)\s*\(/g)].map((m) => m[1]))];
  const bodies = new Map(declared.map((n) => [n, functionBody(src, n, true)]));
  const upd = functionBody(src, 'updateTerrain', false);
  const reachable = new Set();
  const queue = [...callsIn(upd)];
  while (queue.length) {
    const n = queue.shift();
    if (reachable.has(n)) continue;
    reachable.add(n);
    for (const c of callsIn(bodies.get(n) ?? '')) if (!reachable.has(c)) queue.push(c);
  }
  const missing = declared.filter((n) => !reachable.has(n));
  return { declared, reachable: [...reachable].sort(), missing: missing.sort(), updateCalls: callsIn(upd).length, updateBodyLen: upd.length };
}

/** 引擎图层类型 → 允许"没有开关"的例外（必须写理由） */
export const TOGGLE_EXEMPT = {};

/** 从引擎里取 `const types: YinLayerType[] = [...]` 的图层名列表 */
export function engineLayerTypes(src) {
  const i = src.indexOf('const types: YinLayerType[] = [');
  if (i < 0) return [];
  const j = src.indexOf('];', i);
  return [...src.slice(i, j).matchAll(/'([a-zA-Z]+)'/g)].map((m) => m[1]);
}

/** 从面板里取 `LAYER_CONFIG` 的 id 列表 */
export function sceneToggleIds(sceneSrc) {
  const i = sceneSrc.indexOf('const LAYER_CONFIG');
  if (i < 0) return [];
  const j = sceneSrc.indexOf('];', i);
  return [...sceneSrc.slice(i, j).matchAll(/\{ id: '([a-zA-Z]+)'/g)].map((m) => m[1]);
}

const src = readFileSync(resolve(process.cwd(), FILE), 'utf8');
const SCENE_FILE = process.env.SCENE_FILE || 'src/components/visualizations/YinTerrain3DScene.tsx';
const sceneSrc = readFileSync(resolve(process.cwd(), SCENE_FILE), 'utf8');
const layerTypes = engineLayerTypes(src);
const toggleIds = sceneToggleIds(sceneSrc);
const noToggle = layerTypes.filter((t) => !toggleIds.includes(t) && !(t in TOGGLE_EXEMPT));
const { declared, reachable, missing, updateCalls, updateBodyLen } = analyze(src);
const unexplained = missing.filter((n) => !(n in WHITELIST));

if (AS_JSON) {
  console.log(JSON.stringify({ file: FILE, layerTypes: layerTypes.length, toggles: toggleIds.length, noToggle, declared: declared.length, updateCalls, updateBodyLen, reachable: reachable.length, missing, whitelisted: Object.keys(WHITELIST), unexplained }, null, 1));
} else {
  console.log(`图层构建函数 ${declared.length} 个 ｜ updateTerrain 直接调用 ${updateCalls} ｜ 传递可达 ${reachable.length} ｜ 不可达 ${missing.length}（白名单 ${Object.keys(WHITELIST).length}）`);
  for (const n of missing) {
    const why = WHITELIST[n];
    console.log(`  ${why ? '·' : '✗'} ${n}${why ? ` —— ${why}` : '（**不重建**，报告/DEM 到达后会保持旧内容）'}`);
  }
}
if (!AS_JSON) {
  console.log(`引擎图层 ${layerTypes.length} 个 ｜ 面板开关 ${toggleIds.length} 个 ｜ **无开关** ${noToggle.length}${Object.keys(TOGGLE_EXEMPT).length ? `（豁免 ${Object.keys(TOGGLE_EXEMPT).length}）` : ''}`);
  for (const t of noToggle) console.log(`  ✗ 图层 "${t}" 没有面板开关（用户关不掉）`);
}
if (GATE && noToggle.length > 0) {
  console.error(`
✗ 有 ${noToggle.length} 个引擎图层没有面板开关（B4376：用户反馈"很多可视化没有开关"）`);
  process.exit(1);
}
if (GATE && unexplained.length > 0) {
  console.error(`\n✗ 有 ${unexplained.length} 个图层构建函数不在 updateTerrain 重建链上，也没写理由（B4372/B4374 同族）`);
  process.exit(1);
}
