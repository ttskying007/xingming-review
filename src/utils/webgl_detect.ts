/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B3.2：WebGL 可用性检测（发布前体检——环境降级）。
 * 用法：isWebGLAvailable() 返回 boolean；WebGL 不可用时，3D 场景（Three.js/
 *       MapLibre 3D/CFD 粒子）应降级 2D 视图并提示用户。
 * 说明：结果缓存（同页面重复调用零开销）；SSR/无 document 环境视为不可用；
 *       上下文丢失（webglcontextlost）由调用方监听后重新检测（缓存已失效时
 *       可调用 __resetWebGLCache 强制重测）。
 */

let cached: boolean | null = null;

/** 检测当前环境是否支持 WebGL（WebGL2 优先，降级 WebGL1） */
export function isWebGLAvailable(): boolean {
  if (cached !== null) return cached;
  try {
    if (typeof document === "undefined") {
      cached = false; // SSR/非浏览器
      return false;
    }
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl2") ||
      canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl");
    cached = !!gl;
  } catch {
    cached = false;
  }
  return cached;
}

/** 强制重置检测缓存（测试 / webglcontextlost 后重测用） */
export function resetWebGLCache(): void {
  cached = null;
}
