/**
 * B5138 —— **「构建输入」的定义只写一次**（`build_all` 与 `inject_sw_version` 共用）
 *
 * 由来：`public/sw.js` 的缓存名一直是 `xmsy-<hash>-d-<stamp>`，**100% 带 `-d`**
 * —— 而 `inject_sw_version.ts` 的 dirty 判定是 `git status --porcelain` **非空**：
 * 这个仓库里 `_test_logs/`、`docs/evidence/`、`dist/` 几乎永远有改动 ⇒
 * **`-d` 恒为真，于是它一点信息量都没有**（"天天红的告警等于没有告警"）。
 *
 * 而 `build_all.mjs` 的阻断判据用的是**另一套**正则（只看 src/ server/ package.json 等）。
 * 两处对"脏"的定义不一致 ⇒ 一个说"阻断"，另一个说"打 -d 标记"。
 *
 * 现：把正则抽到这里，两处都用它。语义：**只有"会进产物"的输入变脏才叫 dirty**。
 */

/**
 * 构建输入（改了会让产物与提交不一一对应）：
 * `src/`、`server/`、`server.ts`、`vite.config.ts`、`package.json`/`package-lock.json`，
 * 以及构建链自身的两个脚本（注入 SW 版本 / CSS 颜色修复）。
 */
export const BUILD_INPUT_RE = /^\s*[AMDR]\s+(src\/|server\/|server\.ts|vite\.config\.ts|package(-lock)?\.json|scripts\/(inject_sw_version\.ts|css_color_mix_fix\.mjs))/;

/**
 * 从 `git status --porcelain` 的**文本**里挑出构建输入行。
 * @param {string} porcelainText `git status --porcelain --untracked-files=no` 的输出
 * @returns {string[]} 命中的行（已 trim，空行剔除）
 */
export function codeDirtyLines(porcelainText) {
  return String(porcelainText ?? '')
    .split(String.fromCharCode(10))
    .map((l) => l.trim())
    .filter(Boolean)
    .filter((l) => BUILD_INPUT_RE.test(l));
}

/**
 * 是否"构建输入有未提交变更"。
 * 注意：**不是**"工作区有改动" —— `_test_logs/`、`docs/evidence/` 天天变，那不是 dirty。
 */
export function isBuildInputDirty(porcelainText) {
  return codeDirtyLines(porcelainText).length > 0;
}
