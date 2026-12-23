/**
 * B4808 —— `/api/health` 契约清单必须**覆盖巡检实际读的每个顶层键**（清单不许手写维护）。
 *
 * 由来：`smoke_prod` 的 `HEALTH_CONTRACT` 是手写的 15 个键，而 `health_patrol.mjs` 读了 20 个 ——
 * `aiLlm / caches / eventLoop / overpassProxy / selfCheck3d` 这 5 个**没有任何闸门**：
 * 哪天谁把它们从 `/api/health` 里删掉/改名，巡检会安静退化成 NA/OK，而发布门禁全绿
 * （B3794「没检查 ≡ 检查通过」的反面）。
 *
 * 判据（可单测）：从巡检源码里抽出所有 `h.<key>` 访问，每个 `key` 都必须在契约里。
 * 反向不要求（契约可以比巡检更严），但**抽取器必须自证有效**（否则"0 个缺"只说明正则没命中）。
 */
const HEALTH_READ_RE = /\b(?:h|health|H)\??\.([A-Za-z_][A-Za-z0-9_]*)/g;

/** 从巡检源码里抽出被读的顶层键（去重排序） */
export function patrolHealthKeys(src) {
  const keys = new Set();
  for (const m of String(src ?? '').matchAll(HEALTH_READ_RE)) keys.add(m[1]);
  return [...keys].sort();
}

/**
 * 契约清单（从 `smoke_prod.mjs` 的 `HEALTH_CONTRACT` 数组里抽）。
 *
 * **必须先剥注释**：数组里的 JSDoc 会写出 `mode==='production'` 这类例子，
 * 不剥就会把 `production` 当成一个键（B4809 实测：契约读出 29 个，多出一个 `production`）。
 */
export function parseHealthContract(src) {
  const raw = String(src ?? '');
  const m = raw.match(/const HEALTH_CONTRACT = \[([\s\S]*?)\];/);
  if (!m) return [];
  const noBlock = m[1].replace(/\/\*[\s\S]*?\*\//g, '');
  const NL = String.fromCharCode(10);
  const noLine = noBlock.split(NL).map((l) => l.replace(/\/\/.*$/, '')).join(NL);
  return [...noLine.matchAll(/'([A-Za-z_][A-Za-z0-9_]*)'/g)].map((x) => x[1]);
}
/** 巡检读了、但契约没要求的键（空数组 = 通过） */
export function missingFromContract(patrolSrc, smokeSrc) {
  const contract = new Set(parseHealthContract(smokeSrc));
  return patrolHealthKeys(patrolSrc).filter((k) => !contract.has(k));
}

/**
 * B4809 —— **契约 = 端点的完整表面**：用"当前实例的 live 键集"做**双向**比对。
 *
 * 只看单向（`contract ⊆ live`）发现了"字段没了"，但发现不了"字段多了一个没人登记的"；
 * 两者都会让契约腐化（前者：闸门还在但对象已经不在；后者：新字段从此不受保护）。
 * 返回两个方向，便于调用方分别给出可执行的提示。
 */
export function diffHealthSurface(liveKeys = [], contractKeys = []) {
  const live = new Set(Array.isArray(liveKeys) ? liveKeys : []);
  const contract = new Set(Array.isArray(contractKeys) ? contractKeys : []);
  return {
    /** 契约要求、但实例没给（= 有人删了字段，或 dist 陈旧） */
    missingLive: [...contract].filter((k) => !live.has(k)).sort(),
    /** 实例给了、但没人登记（= 新字段没进契约，从此不受保护） */
    unregistered: [...live].filter((k) => !contract.has(k)).sort(),
  };
}
