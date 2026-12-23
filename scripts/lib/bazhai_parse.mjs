/**
 * B3655 — 八宅八方位（`北 伏位 +15 东北 五鬼 -35 …`）的**文本解析**，抽成可单测的纯函数。
 *
 * 由来（探针 bug，不是产品 bug）：`probe_home_layout_recheck.mjs` 里原本写的是
 *   `new RegExp(n + '\s*([+\-−]?\d+)')`
 * 而 `'\s'` 在普通字符串里**就是字母 s** → 正则变成 `生气s*([+-]?\d+)`，
 * 于是"生气 +40"永远匹配不到，八个方位恒为 `null`。表现为"探针静默通过但什么都没量到"——
 * 典型的假绿。实测 DOM 文本（宅卦坎盘）：
 *   `八宅吉凶方位（宅卦坎盘） 北 伏位 +15 东北 五鬼 -35 东 天医 +30 东南 生气 +40
 *    南 延年 +35 西南 绝命 -40 西 祸害 -15 西北 六煞 -25`
 * 值与引擎常量逐项一致（+15/+30/+35/+40/-15/-25/-35/-40，随宅卦换位不换值）。
 *
 * 口径：**动态拼正则时反斜杠必须写两次**，或直接用正则字面量——这里用字面量从根上避开。
 */

export const BAZHAI_DIRECTIONS = ['生气', '天医', '延年', '伏位', '六煞', '五鬼', '祸害', '绝命'];

const PATTERNS = {
  生气: /生气\s*([+\-−]?\d+)/,
  天医: /天医\s*([+\-−]?\d+)/,
  延年: /延年\s*([+\-−]?\d+)/,
  伏位: /伏位\s*([+\-−]?\d+)/,
  六煞: /六煞\s*([+\-−]?\d+)/,
  五鬼: /五鬼\s*([+\-−]?\d+)/,
  祸害: /祸害\s*([+\-−]?\d+)/,
  绝命: /绝命\s*([+\-−]?\d+)/,
};

/**
 * 从页面文本里取八个方位的星值（缺项为 null）。
 * @param text 通常是 `document.body.innerText`
 */
export function parseBazhaiDirs(text) {
  const t = String(text ?? '').replace(/\s+/g, ' ');
  const out = {};
  for (const name of BAZHAI_DIRECTIONS) {
    const m = t.match(PATTERNS[name]);
    out[name] = m ? m[1] : null;
  }
  return out;
}

/** 解析成功个数（0 表示"什么都没量到"，调用方必须当作异常而不是正常） */
export function countParsedDirs(dirs) {
  return Object.values(dirs ?? {}).filter((v) => v !== null && v !== undefined).length;
}
