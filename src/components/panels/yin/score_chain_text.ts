/**
 * B4063 — 评分链路文案（**纯函数**，便于真渲染/行为测试）
 *
 * 由来：B4060 在面板加了「加权 69 → 硬否决压至 40」这一行，但只做了**源码锁** ——
 * 而它需要 `veto>0` 的地块才渲染，实测 10 个历史名墓全部 `veto=0/5`（名墓选址本就优良），
 * 于是这条分支**永远拿不到实机证据**。
 *
 * 处置：把文案逻辑抽成纯函数（零 props、零 JSX 依赖），行为可被单测直接覆盖；
 * 面板只负责"插在哪"。这是 B3856 那条教训的标准做法：
 * **逻辑抽出来测，位置用源码锁保证。**
 */
export function formatScoreChain(rawWeightedScore?: number | null, score?: number | null): string | null {
  if (typeof rawWeightedScore !== 'number' || !Number.isFinite(rawWeightedScore)) return null;
  if (typeof score !== 'number' || !Number.isFinite(score)) return null;
  // 无差异时不显示（防「永远显示」——B4060）
  if (Math.round(rawWeightedScore) === Math.round(score)) return null;
  return `加权 ${Math.round(rawWeightedScore)} → 硬否决压至 ${Math.round(score)}`;
}
