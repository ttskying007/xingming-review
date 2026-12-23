/**
 * B4224 — 阴宅「等 OSM 预取」这段时间的**进度文案**（纯函数，便于穷举测试）
 *
 * ## 起点（B4223 的读数）
 * 台账首条带客户端计时的记录：**用户等待 16,411ms，其中 OSM 预取 16,411ms**；
 * 而前端 `runPass` 的进度是：
 * ```
 *  5%  正在获取高精度地形数据…
 * 20%  …（DEM 完成，通常 1.5s 内）
 * 45%  正在寻龙点穴…          ← 这里之后**静默 await 预取**，最长 15 秒没有任何变化
 * 60%  服务端寻龙点穴中…
 * ```
 * 也就是说：**DEM 早就回来了，界面却像卡住了**。用户唯一能做的判断是"是不是崩了"。
 *
 * ## 本批做什么 / 不做什么
 * - **只做"让人看见还在动"**：await 预取期间按住 1s 刷新文案，并给出已等待秒数；
 * - **不改数据、不改阈值、不缩短等待**（"有界预取"是产品取舍，见台账 B4223 ⑥，需先定 N）。
 *
 * ## 文案分层（判据写死，避免"永远一句话"）
 * - `< 3s`：普通说明（正常网络，1–3 秒很常见，不必惊动用户）；
 * - `3–8s`：说明在等哪些要素（水系/道路/桥塔），并报已等待秒数；
 * - `> 8s`：明确"上游较慢"，给出可行动作（可稍后重试 / 可先用已有数据定案）——
 *   **同时如实预告**：若此时放弃，形煞类判据会缺失，结论可能偏宽松。
 *
 * 判据：**文案里出现的秒数必须与 elapsedMs 一致**（四舍五入到整秒），否则用户会看到"卡在 7 秒"这种诡异状态。
 */

export interface PrefetchWaitText {
  /** 面向用户的短句（不含 phaseLabel，调用方自行拼接） */
  message: string;
  /** 是否已进入"慢"档（供调用方决定是否把进度条染成警告色） */
  slow: boolean;
  /** 已等待秒数（0 起步，整数） */
  seconds: number;
}

export function describePrefetchWait(elapsedMs: number): PrefetchWaitText {
  const ms = Number.isFinite(elapsedMs) && elapsedMs > 0 ? elapsedMs : 0;
  const seconds = Math.floor(ms / 1000);
  if (ms < 3_000) {
    return { message: '正在获取水系/道路数据…', slow: false, seconds };
  }
  if (ms < 8_000) {
    return { message: `正在获取水系/道路/桥塔数据（已 ${seconds}s）…`, slow: false, seconds };
  }
  return {
    message: `上游地图数据较慢（已 ${seconds}s）…可稍候；若先看结论，形煞类判据会缺失、评分可能偏宽松`,
    slow: true,
    seconds,
  };
}

/**
 * B4759 —— **DEM 取数阶段的等待文案**（B4224 的同族：那次做的是 OSM 预取，DEM 仍静默）。
 *
 * 依据：`POST /api/dem/copernicus` 的冷启动在真实日志里出现过 **25,004ms / 25,013ms**（超预算失败后
 * 自动改用 terrarium，实测兜底 167ms）。这 25 秒里前端只有一句"正在获取高精度地形数据…"，
 * 用户无从判断是"在跑"还是"卡死"。
 *
 * 分层（与 OSM 等待保持同一体例，避免两处文案风格不一致）：
 * - `< 5s`：普通说明；
 * - `5–15s`：报已等待秒数，说明"上游较慢，仍在等"；
 * - `≥ 15s`：说明"接近超时上限，超时后会自动改用备用高程源（分辨率降低，分析仍会完成）"。
 */
export interface StageWaitText {
  message: string;
  slow: boolean;
  seconds: number;
}

export function describeDemWait(elapsedMs: number): StageWaitText {
  const ms = Number.isFinite(elapsedMs) && elapsedMs > 0 ? elapsedMs : 0;
  const seconds = Math.floor(ms / 1000);
  if (ms < 5_000) {
    return { message: '正在获取高精度地形数据…', slow: false, seconds };
  }
  if (ms < 15_000) {
    return { message: `正在获取高精度地形数据（上游较慢，已等 ${seconds}s）…`, slow: true, seconds };
  }
  return {
    message: `正在获取高精度地形数据（已等 ${seconds}s，接近超时上限；超时会自动改用备用高程源，分析仍会完成）…`,
    slow: true,
    seconds,
  };
}
