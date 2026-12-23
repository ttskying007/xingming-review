/**
 * simplex_noise — 轻量 2D Simplex 噪声
 *
 * 供 3D 气流粒子湍流偏移使用（House3DScene A1 增强）：
 * 无 permutation 表依赖，整数位运算哈希 + 8 方向梯度，
 * 输出约 [-1, 1]，可用 amplitude 缩放为场景单位偏移。
 *
 * 算法：Gustavson 风格 2D Simplex，非仿射三角形贡献退化处理。
 * 纯函数模块：无外部依赖，输入坐标相同则输出恒定。
 */

const F2 = 0.5 * (Math.sqrt(3) - 1);
const G2 = (3 - Math.sqrt(3)) / 6;

/** 8 方向单位梯度 */
const GRAD2: ReadonlyArray<readonly [number, number]> = [
  [1, 1], [-1, 1], [1, -1], [-1, -1],
  [1, 0], [-1, 0], [0, 1], [0, -1],
];

/** 整数格点 → 稳定伪随机种子（位运算混合，无外部状态） */
function hashSeed(ix: number, iy: number): number {
  let n = (ix * 374761393 + iy * 668265263) | 0;
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  n = (n ^ (n >>> 16)) >>> 0;
  return n;
}

/** 格点梯度点积 */
function gradDot2(seed: number, x: number, y: number): number {
  const g = GRAD2[seed & 7];
  return g[0] * x + g[1] * y;
}

/**
 * 2D Simplex 噪声。输入任意实数坐标，输出约 [-1, 1]。
 * 同输入恒稳定（纯函数），不同 (x,y) 之间平滑连续。
 */
export function simplex2(x: number, y: number): number {
  // 1. 变换到 Simplex 网格
  const s = (x + y) * F2;
  const i = Math.floor(x + s);
  const j = Math.floor(y + s);
  const t = (i + j) * G2;
  const x0 = x - (i - t);
  const y0 = y - (j - t);

  // 2. 确定第二角点偏移（x0>y0 → 下三角形）
  const i1 = x0 > y0 ? 1 : 0;
  const j1 = x0 > y0 ? 0 : 1;
  const x1 = x0 - i1 + G2;
  const y1 = y0 - j1 + G2;
  const x2 = x0 - 1 + 2 * G2;
  const y2 = y0 - 1 + 2 * G2;

  // 3. 三个角点贡献（退化因子 n<0 时贡献为 0）
  const ii = i & 255;
  const jj = j & 255;
  const n0 = 0.5 - x0 * x0 - y0 * y0;
  const n1 = 0.5 - x1 * x1 - y1 * y1;
  const n2 = 0.5 - x2 * x2 - y2 * y2;
  let v = 0;
  if (n0 >= 0) { const t0 = n0 * n0 * n0 * n0; v += t0 * t0 * gradDot2(hashSeed(ii, jj), x0, y0); }
  if (n1 >= 0) { const t1 = n1 * n1 * n1 * n1; v += t1 * t1 * gradDot2(hashSeed(ii + i1, jj + j1), x1, y1); }
  if (n2 >= 0) { const t2 = n2 * n2 * n2 * n2; v += t2 * t2 * gradDot2(hashSeed(ii + 1, jj + 1), x2, y2); }
  return v * 70; // 归一化系数（2D Simplex 理论 70）
}
