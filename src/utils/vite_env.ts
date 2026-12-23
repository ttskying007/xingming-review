/**
 * 构建期环境变量的**安全读取**（B3758）
 *
 * **为什么需要：** 同一份源码有两套产物——
 *  - 浏览器：`vite build` 会**静态替换** `import.meta.env.*` → 直接读是安全的；
 *  - 服务端：`esbuild server.ts --platform=node` 把 `import.meta` 编成一个空对象，
 *    `import.meta.env.VITE_X` 于是变成 `undefined.VITE_X` → **模块初始化就抛 TypeError**。
 *
 * 实测两次踩坑：`tile_fallback.ts`（B3751，让 `dem_client` 整体导入失败）与
 * `network_router.ts`（B3758，让 terrarium DEM 源直接挂掉 → 阴宅回退合成地形）。
 * 另外 `package.json` 里的 `--define:import.meta.env='{}'` **并不能**兜住这种写法
 * （esbuild 把 `import.meta` 改名成 `import_meta`，define 匹配不上），所以唯一可靠的做法是
 * 代码里安全读取。
 *
 * 规则：`src/` 下凡是被服务端代码路径 reachable 的模块，读 `import.meta.env` 一律走 `viteEnv()`。
 */
export function viteEnv(): Record<string, string | undefined> {
  try {
    const meta = import.meta as unknown as { env?: Record<string, string | undefined> };
    return meta?.env ?? {};
  } catch {
    return {};
  }
}

/** 取值并给出缺省（空串/undefined 都按"未配置"处理） */
export function viteEnvValue(key: string, fallback = ''): string {
  const v = viteEnv()[key];
  return typeof v === 'string' && v.length > 0 ? v : fallback;
}
