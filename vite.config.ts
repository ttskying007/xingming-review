import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, type PluginOption} from 'vite';
import {visualizer} from 'rollup-plugin-visualizer';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // B3483 SEO：开发模式强制 noindex——dev 服务器一旦被隧道对外暴露（用户环境实际发生过），
      // Google/Bing 会把带 /@vite/client、未压缩模块、随机 524 的开发页面收进索引，损害排名。
      // 仅 apply:'serve' 生效，生产构建零影响。
      {
        name: 'xmsy-dev-noindex',
        apply: 'serve' as const,
        transformIndexHtml(html: string) {
          const tag = '<meta name="robots" content="noindex,nofollow" />';
          return /<meta name="robots" content="index[^"]*"\s*\/?>/.test(html)
            ? html.replace(/<meta name="robots" content="index[^"]*"\s*\/?>/, tag)
            : html.replace('</head>', `  ${tag}
</head>`);
        },
      },
      // 体积分析：仅 ANALYZE=true 时启用，产出 docs/bundle_stats.html（常规构建零影响）
      ...(process.env.ANALYZE === 'true'
        ? [visualizer({
            filename: 'docs/bundle_stats.html',
            gzipSize: true,
            brotliSize: false,
            template: 'treemap',
          }) as PluginOption]
        : []),
    ],
    resolve: {
      alias: [
        { find: '@', replacement: path.resolve(__dirname, '.') },
        // R8 条文物理剥离：商用构建（VITE_STRIP_PASSAGES=1）把 generated 条文桶
        // 指向空 stub，产物不含 5500+ 批量生成条文（运行时授权后经 API 拉取注入）。
        // find 精确匹配 passages/index.ts 的 `from './generated'`（全仓唯一消费点）
        ...(process.env.VITE_STRIP_PASSAGES === '1'
          ? [{
              find: /^\.\/generated$/,
              replacement: path.resolve(__dirname, 'src/engine/fengshui/passages/generated_stub.ts'),
            }]
          : []),
      ],
      // 强制 react/react-dom 单实例：仓库内「批命/」子项目自带 node_modules
      // （react 18.3.1 + lucide-react 0.344 + recharts 2.x），vite deps 扫描若
      // 误将批命入口纳入预打包，会产生 react 双副本 → React 19 报
      // "A React Element from an older version of React was rendered"。
      dedupe: ['react', 'react-dom'],
    },
    // 仅扫描主应用入口，排除「批命/」等子项目 html 被误作入口参与依赖预打包
    optimizeDeps: {
      entries: ['index.html'],
      // B3410：maplibre v6 worker 需按源码解析（预打包后 new URL(...) 指向 deps 目录 → Worker failed to load）
      exclude: ['maplibre-gl'],
      // B2514 页面缓慢优化（用户反馈）：显式预打包高频大依赖，避免 dev 冷启动时
      // Vite 按需发现→esbuild 重新优化导致 9-10s 级白屏（optimizeDeps 缺失时每次
      // 新依赖发现都触发全量 reload）。要素与 manualChunks 拆包面一致。
      // B3482：移除 3 个「已卸载且 src 零引用」的条目（react-router-dom / recharts / @turf/turf）——
      // 它们留在 include 里会让 Vite 每次启动打印 `Failed to resolve dependency` 并触发
      // 依赖重优化（用户实测首页 524/白屏期间大量 .vite/deps 请求超时）。
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'zustand',
        'lucide-react',
        'leaflet',
        'three',
        'jspdf',
        'html2canvas',
        // B2595：src 实际 import 但 B2514 清单遗漏的依赖（首访阳宅户型/导出面
        // 板时按需发现会触发 esbuild 重优化+全页 reload，用户反馈「跳转功能页慢」）
        'konva',
        'konva/lib/Node',
        'react-konva',
        'jpeg-js',
        'pngjs',
        'geotiff',
        // B3410：maplibre v6 的 Worker 用 `new URL(...)` 自解析，预打包后 URL 失效（dev 报 Worker failed to load）
        // 故排除出预打包，交由浏览器按源码解析：
        // 'maplibre-gl',
        'motion/react',
        'ephemeris',
        'radix-ui',
        '@supabase/supabase-js',
      ],
    },
    server: {
      // 域名访问白名单：本机地址 + 部署域名 xm365.top（含子域，Vite 5+ 默认仅放行 localhost，
      // 自定义后必须显式包含 localhost/127.0.0.1，否则本机访问同样被拦）
      allowedHosts: ['localhost', '127.0.0.1', '.localhost', 'xm365.top', '.xm365.top'],
      // 文件系统安全：限制 @fs 暴露范围（仅项目根目录，不暴露 D:/ 绝对路径）；
      // 部署隧道（cloudflared/ngrok）时避免泄露本地磁盘路径。
      // 生产环境应使用 `npm run build && npm start`（dist 静态托管，无 @fs 路径）。
      fs: {
        allow: ['.'],
      },
      // B3486：dev 首页首访慢（线上实测 TTFB 2.1–4.1s）——启动即预热入口与主依赖，
      // 把首次访问的 transform 成本移到服务启动阶段（仅 dev 生效，不影响构建产物）。
      warmup: {
        clientFiles: ['./src/main.tsx'],
      },
      // HMR 配置：隧道代理（Cloudflare/ngrok）环境下 WebSocket 连接可能被取消，
      // 设置 protocol 与部署协议一致；若持续失败可通过 DISABLE_HMR=true 禁用。
      hmr: process.env.DISABLE_HMR === 'true'
        ? false
        : {
            // 通过 HTTPS 代理时 WebSocket 须用 wss 协议，否则浏览器混用 http/https 拒绝连接。
            // B3482（用户实测 xm365.top 报 Mixed Content）：未显式指定时，**按 APP_URL 协议自动推断**——
            // APP_URL 是 https 则默认 wss + clientPort 443（Cloudflare 隧道典型形态），否则维持 ws。
            protocol: (process.env.VITE_HMR_PROTOCOL as 'ws' | 'wss' | undefined)
              ?? (String(process.env.APP_URL || '').startsWith('https') ? 'wss' : 'ws'),
            // 代理端口（如 Cloudflare Tunnel 443→80）若不匹配，设 clientPort 为对外端口；
            // 未显式指定且 APP_URL 为 https 时默认 443。
            ...((process.env.VITE_HMR_PORT || String(process.env.APP_URL || '').startsWith('https'))
              ? { clientPort: parseInt(process.env.VITE_HMR_PORT || '443', 10) }
              : {}),
            // 超时容忍：隧道重启时 WS 断连，10s 内重连不报错
            timeout: 10000,
          },
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      // 忽略非代码产物：OCR原始文本/断点文件、根目录诊断txt/png、古籍原文txt等
      // 均不在模块依赖图内，任何变更只会触发无意义的 full page reload
      watch: process.env.DISABLE_HMR === 'true' ? null : {
        ignored: [
          '**/补充资料/**',
          '**/补充资料_提取/**',
          '**/*.txt',
          '**/*.txt.progress',
          '**/*.ocr.txt',
          '**/*.png',
          '**/*.jpg',
          '**/*.pdf',
          '**/*.py',
          '**/*.cjs',
          '**/temp_zip_extracted/**',
          '**/批命/**',
          '**/docs/**',
        ],
      },
    },
    // 项目内全部 Worker 均以 { type: 'module' } 创建；
    // Worker 依赖链含动态 import（yin/index.ts 按需加载 dem_client），
    // 默认 iife 格式不支持代码分割，需显式指定 ES 格式；
    // 旧版浏览器（不支持 module worker）可设 VITE_USE_IIFE_WORKERS=true 回退 IIFE
    worker: {
      format: (process.env.VITE_USE_IIFE_WORKERS === 'true' ? 'iife' : 'es') as 'es' | 'iife',
      // worker 与主构建同 target（es2018），避免 worker 文件含 ES2020 语法在旧内核不解析
      target: 'es2018',
    },
    build: {
      // 浏览器兼容性：默认 target 'modules'（ES2020）在旧内核浏览器（360/QQ 极速模式
      // Chromium 80-86）不支持 optional chaining/nullish/??= 语法。降级到 es2018：
      // - 保留 async/await、spread、class fields（Chrome 63+ 均支持）
      // - 兼容 360/QQ/Chrome 69+（Tailwind 4 要求 Chrome 88+，此处仅防 JS 语法崩白屏）
      // 注意：降级不影响功能，仅扩大旧浏览器 JS 语法兼容面
      target: 'es2018',
      rollupOptions: {
        output: {
          manualChunks(id: string): string | undefined {
            // B2969 首屏性能：tslib 必须最先归组（先于一切 vendor 规则）。
            // 由来：tslib.es6.mjs 默认被 rollup 兜底卷入 cesium-vendor（大 chunk 吸收），
            // 而 index 主 chunk（radix-ui/react-remove-scroll 链）仅需 tslib 的
            // __assign/__rest/__spreadArray 三个帮助函数 → index 静态
            // import{_ as Jn,t as Qf,u as yb}from"./cesium-vendor" → 整个 Cesium
            // （11.7MB rendered / 2.7MB gzip）进 modulepreload 首屏关键路径。
            // tslib 独立后 cesium-vendor 无出边，仅卫星 3D 模式动态加载。
            if (/node_modules[\\/]tslib[\\/]/.test(id)) return 'tslib-vendor';
            // B2970：断 SCC 环两刀——①lucide-react 独立 chunk：它原先被未归组规则卷入
            // report-components，而 engine-fengshui（auspicious_positions/yin_terrain_3d_engine）
            // 引 lucide 图标 → 引擎 chunk 反向依赖 UI chunk → SCC 环闭合 → rollup 把整环
            // hoist 进 entry 首屏（14.4MB）。独立后 fengshui→lucide 为前向边，环开。
            // ②vite preload-helper 虚拟模块归 react-vendor（首屏已有）：engine-bazi 内
            // tieban preload 的 dynamic import 使 helper 被卷入 engine-fengshui 大 chunk，
            // 形成 bazi→fengshui helper 边；归首屏 chunk 后该边变前向，环开。
            if (id.includes('lucide-react')) return 'lucide-icons';
            if (id.includes('preload-helper')) return 'react-vendor';
            // B2970：stores 独立 chunk。由来：stores/*.ts 无规则时被 rollup 按首个引用者
            // 卷入 engine-fengshui 大 chunk（licenseStore/analysisStore 实测被卷入），而
            // entry/App 静态引 store → 静态 import 整个 engine-fengshui（1716KB）及其级联。
            // 独立后 entry 静态面只剩 app-stores（KB 级）+ react/tslib。
            // 注：须先于 /fengshui/ 等大类规则（stores 不含这些关键字，顺序防御性保证）。
            // B2970 补刀：yinOverride/familyTomb 两 store 值引 fengshui 引擎模块
            // （manual_merge/constants→整链），归入 engine-fengshui（与引擎同 chunk）；
            // customPassageStore 仅值引 feature_registry（已独立为 fengshui-contract 39KB），
            // 归 app-stores——否则 app-stores→fengshui 业务边与 fengshui→app-stores 的
            // vite preload-helper 基础设施边构成 SCC 环 → 环被 hoist 进 entry。
            const idNorm = id.replace(/\\/g, '/');
            // B2970 补刀②：logger（utils/ 无规则）被按首个引用者卷入 engine-fengshui，而
            // entry 链（useAnalysis/cache 等）全用它 → entry 静态引整个引擎 chunk；归首屏。
            if (idNorm.includes('/src/utils/logger')) return 'app-core';
            // B3729：**纯前端小工具必须显式归 app-core**，否则 rollup 会把它放进"首个引用它的 chunk"。
            // 实测（B3724 之后）：`src/utils/error_fingerprint.ts` 被 `useAnalysis`（entry 链）与多个风水面板同时引用，
            // 于是被卷进 `engine-fengshui` → **entry 静态引 engine-fengshui** → 整个引擎级联变成首屏 eager：
            // TRUE eager 7 chunk 0.68MB → **19 chunk 10.57MB**（engine-bazi/ziwei/qizheng/qimen/passages/three-vendor 全进首屏）。
            // 与 B2970 的 `utils/logger` 完全同款，所以按同一处方处理。
            // B5337：展示层共用枚举标签（display_labels）被 report_section_content 与报告组件共用，
            // 无规则时 rollup 把它并入 report-components ⇒ 风水面板/导出面板静态引 report-components
            // → engine-huangji/engine-tieban/tieban-clauses-data（B3006 断链锁实测回归）。
            // 归 app-core（entry 已引，零额外请求）。
            if (idNorm.includes('/src/utils/display_labels')) return 'app-core';
            if (idNorm.includes('/src/utils/error_fingerprint')) return 'app-core';
            if (idNorm.includes('/src/utils/birth_input_guard')) return 'app-core';
            // B3003 补刀：perf_logger（engine/utils/，无规则）被按首个引用者卷入 engine-bazi，
            // 导致 engine-ziwei 静态引 engine-bazi chunk（只是取 perfStart/perfEnd）——
            // 与 logger 同归 app-core（注意路径是 engine/utils 非 src/utils）。
            if (idNorm.includes('/src/engine/utils/perf_logger')) return 'app-core';
            // B3003 补刀②：src/constants（colors/cities/shensha/eventLabels 纯数据表，无规则目录）
            // 被按首个引用者卷入 report-components，导致 ZiweiPanel（LUCK_COLORS 取色）
            // 静态引 report-components→engine-verification→engine-shaozi/huangji→engine-bazi。
            // 归 app-core（entry 已引，零额外请求）。
            if (idNorm.includes('/src/constants/')) return 'app-core';
            // B3003 补刀③：engine/common（classic_rule_engine/classic_passage/event_engine_shared，
            // 共 454 行纯函数轻公共层，types 均为 type import）被按首引用者卷入 engine-huangji，
            // 导致 ziwei_classic_link（evaluateClassicRules 取证引擎）把 engine-ziwei 绑到
            // engine-huangji→engine-bazi 链。归独立轻 chunk。
            if (idNorm.includes('/src/engine/common/')) return 'engine-common';
            // B3003 补刀④：hour_basis_check（display-only 时辰口径检查，零依赖纯函数，
            // 仅 ZiweiPanel 引）因目录归属被卷入 engine-cross-system chunk（内含
            // engine_registry→九系 runner 全引擎链）。归 engine-common。
            if (idNorm.includes('cross_system/hour_basis_check')) return 'engine-common';
            if (idNorm.includes('/src/stores/')) {
              if (/familyTombStore|yinOverrideStore/.test(id)) return 'engine-fengshui';
              return 'app-stores';
            }
            // B3004：audit/fallback_log（零依赖降级日志器，qizheng_year_score 等多系统引）
            // 无规则时按首引用者漂移进大 chunk（曾致 qizheng↔fengshui 互拉环）。归基础设施层。
            if (id.includes('engine/audit/fallback_log')) return 'app-core';
            // B3004：engine/constants.ts（干支/冲合刑害表）是 ganzhi-light/ephemeris-light/
            // date_selection_engine 共同依赖，无规则时被首引用者漂入 ephemeris-light，
            // 与 ganzhi-light→constants 边成环。归 app-core（与 src/constants/ 同族）。
            if (idNorm.includes('engine/constants')) return 'app-core';
            // B2970：首屏 eager 微模块独立归组（先于大类规则），防止 chunk 级联。
            // 由来：源码 eager 图已断链至仅 2 条引擎边，但 solar_terms（97行）按 engine/bazi 规则
            // 落入 engine-bazi chunk（2932KB）、feature_registry（零依赖）按 /fengshui/ 规则落入
            // engine-fengshui chunk（1761KB）→ entry 静态 import 这两个微小模块 = 静态 import
            // 整个大 chunk → 再级联静态引 passages-data/tieban-clauses-data/three-vendor 等全部大块。
            // 独立成 KB 级 chunk 后 entry 静态面只剩 react/tslib + 两个 tiny chunk。
            if (id.includes('engine/bazi/solar_terms') || id.includes('engine/utils/lunar_calendar')) return 'ephemeris-light';
            // B3003：astro_ephemeris（746 行天文历算，仅引 ephemeris 包+constants）原按首引用者
            // 落 engine-bazi，导致 ziwei_yearly_strength 等轻消费方（只需太阳黄经判立春）
            // 把 engine-ziwei 静态绑到 engine-bazi（2.86MB）。归 ephemeris-light（同族：
            // 节气/历算纯函数），engine-bazi→ephemeris-light 单向轻边。
            if (id.includes('engine/astro_ephemeris')) return 'ephemeris-light';
            // B3004：date_selection_engine（共享历法层，liuyao/qizheng/synastry/ai_verification
            // 均值引 solarToLunar）原按首引用者卷入 engine-qizheng，导致六爻面板闭包连带
            // 七政排盘→engine-bazi 全链。归 ephemeris-light（同族历算纯函数）。
            // event_hours/utils 是它的直接依赖链（utils 已改引 ganzhi.ts 免拉 engine-bazi）。
            if (/engine\/(date_selection_engine|date_selection\/(event_hours|utils))/.test(idNorm)) return 'ephemeris-light';
            // B3004：剖腹产择日属 date-selection 择日法家族（值引 processor_natal.generateAstroChart
            // 七政盘+ziwei_engine 紫微盘=真功能）。若归 engine-qizheng 会把 cesarean→ziwei
            // 边拉进 QizhengPanel 静态闭包（774KB）；归 date-selection 后两引擎边均自
            // date-selection 单向发出，择日面板本来两个盘都要。
            if (id.includes('date_selection/cesarean_planning')) return 'date-selection';
            // B3004：date_selection 择日法全家独立组。无规则时 huangdao/jianchu 等被
            // fengshui（grave_relocation→index）首引卷入，而 cesarean_planning（qizheng 组）
            // 值引它们→engine-qizheng↔engine-fengshui 互拉环。整组显式化后外向边全单向：
            // →ganzhi-light/ephemeris-light/engine-common/engine-qizheng（cesarean），
            // 入边 fengshui/panels 单向，无环。
            if (/engine\/date_selection\//.test(idNorm)) return 'date-selection';
            // B3004：qimen 目录独立组。无规则时被 fengshui（yang/qimen_fengshui）首引卷入，
            // 而 date-selection（doushou/sanshi 奇门择时法）值引 qimen_engine→
            // date-selection↔fengshui 环。qimen 零重依赖（仅 passages+common 轻边），归组后
            // 入边 fengshui/date-selection 全单向。
            if (/engine\/qimen\//.test(idNorm) || id.includes('classics/qimen_passages')) return 'engine-qimen';
            // B3004：七政四余家族组。由来：qizheng_classic_link 等轻模块只为三个五行常量表
            // （wuxing_constants）值引 processor_natal（重链 bazi_engine/date_selection_engine），
            // 且 qizheng 目录无规则→零依赖纯表被首引用者卷入 engine-cross-system，
            // QizhengPanel 静态闭包含 shaozi-clauses/claude-events 等聚合器链。全家族显式归组：
            // qizheng 目录 + processor_natal/annual/limit + mansion/palace_config +
            // star_conjunction + siyu_*（七政排盘本尊链）。外向边全单向：
            // →engine-bazi(calculateBazi 真功能)/ganzhi-light/ephemeris-light/engine-common，
            // 无回边不成环。date_selection_engine 不入组（liuyao/synastry/date_selection 共享）。
            // B3005：event_fusion 独立小组。EventTimeline（K线时间轴，BaziPanel/OverviewPanel/
            // DadingPanel/NumerologyPanel 静态引）仅需其 EVENT_TYPE_LABELS+eventRiskLevel，
            // 但目录规则把整个 cross_system（tieban/shaozi/ziwei/huangji/qizheng 全家闭包
            // ~5.9MB）拉进这些面板。event_fusion 出边仅 ephemeris-light，独立归组后
            // EventTimeline 闭包收敛为轻链。
            if (id.includes('cross_system/event_fusion')) return 'event-fusion';
            // B3005：紫微流年干支立春界判定（B487 自 ziwei_yearly_strength 拆出）——
            // 依赖仅 astro_ephemeris+constants，BaziPanel 等八字侧轻消费方经此取
            // resolveLiunianGanZhi 免拉 engine-ziwei 全家（774KB）。历法层语义归 ephemeris-light。
            if (id.includes('ziwei_liunian_ganzhi')) return 'ephemeris-light';
            if (/engine\/qizheng\//.test(idNorm)
              || /engine\/processor_(natal|annual|limit)(\.ts)?$/.test(idNorm)
              || /engine\/(mansion_config|palace_config|star_conjunction|siyu_algorithms|siyu_algorithm_engine)(\.ts)?$/.test(idNorm)) return 'engine-qizheng';
            if (id.includes('fengshui/feature_registry')) return 'fengshui-contract';
            // B2601：react/react-dom/scheduler 独立 vendor（零依赖先行求值）。
            // 由来：prod 实机 Playwright 实测全页白屏 ReferenceError: Cannot access 'tn' before initialization——
            // react-dom 代码被按导入方卷入 engine-fengshui chunk，而 React 本体落在 report-components chunk，
            // chunk 环（engine-liuyao↔engine-fengshui↔report-components↔engine-verification，构建告警同源）
            // 使 engine-fengshui 先于 report-components 求值，顶层 tn.createContext 触发 TDZ。
            // react-vendor 无出边，任何导入方求值前必先完成初始化，从根上消除 react 族跨 chunk TDZ。
            if (id.includes('node_modules/react-dom') || id.includes('node_modules/scheduler') || /node_modules\/(react|use-synchronous-selector)\//.test(id)) return 'react-vendor';
            // Cesium 卫星3D：独立 chunk（~10MB），仅进入卫星3D模式才动态加载；
            // 须先于 /fengshui/ 通配规则，避免 cesium_integration 被卷入 engine-fengshui
            if (id.includes('node_modules/cesium') || id.includes('node_modules/@cesium')) return 'cesium-vendor';
            if (id.includes('cesium_integration')) return 'cesium-integration';
            // Three.js 被多个懒加载 3D 组件（阴宅/数字孪生/House3D）共享，
            // 拆独立 vendor 避免被卷入 engine-fengshui 大 chunk
            if (id.includes('node_modules/three')) return 'three-vendor';
            // 大条文数据文件拆分为独立chunk（各~1.5MB），避免撑大引擎chunk
            if (id.includes('tieban_clauses_full')) return 'tieban-clauses-data';
            if (id.includes('shaozi_clauses_full')) return 'shaozi-clauses-data';
            // 风水古籍条文库（6925+条）拆分独立chunk，先于 /fengshui/ 通配规则
            if (id.includes('fengshui/passages')) return 'fengshui-passages-data';
            // 风水术语知识库（80条术语弹卡数据）独立chunk，同样先于 /fengshui/ 通配规则
            if (id.includes('fengshui/knowledge')) return 'fengshui-knowledge-data';
            // P1 事件级精批新增的条文事件数据（*_clause_events.ts 四个映射 + clause_event_lookup 查询器）
            // 拆独立 chunk：避免 engine-bazi（tieban_yearly_events）→ cross_system → ziwei 的
            // 三向 chunk 循环（浏览器无法对循环 chunk 做拓扑排序，导致 engine-ziwei 顶层
            // 读取 engine-bazi 的 TIANGAN 时触发 TDZ：Cannot access 'de' before initialization）
            // 必须先于 /engine/tieban/ 通配规则，否则 tieban_clause_events 会被卷入 engine-bazi
            if (id.includes('clause_events') || id.includes('clause_event_lookup')) return 'engine-clause-events';
            // engine-tieban 与 engine-bazi 存在 chunk 级循环引用（tieban 值导入
            // bazi/ganzhi 的 findGanzhiIndex/NAYIN_MAP），拆分会产生
            // "Circular chunk" 告警；合并归组后一次请求替代两次，总量不变
            // B3003：干支纯工具组（ganzhi/bazi_nayin/bazi_nayin_jinglun/bazi_wuxing_utils）
            // 拆独立轻 chunk。由来：ziwei/shaozi/huangji/qizheng/liuyao 等轻消费方只需
            // NAYIN_MAP/旬空/日干支序等小工具，却因 /engine/bazi/ 通配被静态绑定整个
            // engine-bazi（2.86MB）——紫微面板闭包 9MB 中 2.86MB 由此而来。拆出后各
            // 引擎→ganzhi-light 单向轻边（~60KB），engine-bazi 本体亦引它（方向不变无环）。
            // 前提：这四文件只引 constants/ganzhi 互相（已核验零重依赖）。
            if (/bazi\/(ganzhi|bazi_nayin|bazi_nayin_jinglun|bazi_wuxing_utils)(\.ts)?$/.test(idNorm)) return 'ganzhi-light';
            // B3004：tieban+dading 拆出 engine-bazi。由来：B3003 拆 ganzhi-light 后 tieban→bazi
            // 仅剩 type import（BaziChart）零运行时边，原「chunk 级循环引用」前提已消失；
            // 而 engine-qizheng（七政排盘真功能）单向需要 engine-bazi（calculateBazi），
            // 合并导致 QizhengPanel 闭包连带 tieban 全家+条文桶（tieban-clauses-data 1401KB）。拆后：
            // tieban→ganzhi-light/engine-common/engine-clause-events/tieban-clauses-data 单向，
            // dading↔tieban 互引（dading_tieban↔tieban_clause_index / flow_tiansisheng）同组免环。
            // 外部入边全单向：cross_system×4/tieban_runner/huangji_clause_matcher→engine-tieban。
            if (id.includes('engine/bazi')) return 'engine-bazi';
            if (id.includes('engine/tieban') || id.includes('engine/dading')) return 'engine-tieban';
            if (id.includes('engine/ziwei')) return 'engine-ziwei';
            if (id.includes('engine/huangji')) return 'engine-huangji';
            if (id.includes('engine/shaozi')) return 'engine-shaozi';
            // B3006：time_rectification（时辰定盘矫正）独立归组——它值引五系引擎
            // （bazi/ziwei/tieban/shaozi/huangji），若留在 engine-verification 组会使
            // FengshuiYinPanel（quality_gate→verification_engine）连带五系+条文桶
            // ~2.9MB；消费方 VerificationBar 本在 report-components 域（该域既有
            // 五系边，无净增）。
            if (id.includes('ai_verification/time_rectification')) return 'time-rectification';
            if (id.includes('engine/ai_verification')) return 'engine-verification';
            // B2985：风水轻引擎族独立 chunk（16 模块 ~186KB，闭包零外逃+仅 three-vendor 前向边）。
            // 由来：住宅布局面板静态引的轻链（二十四山常量/八宅/吉位/缺角/紫白/流年神煞/气流物理/
            // 3D 煞 marker/户型 storage/AI 客户端等）被 /fengshui/ 通配卷入 engine-fengshui 大 chunk
            // （1668KB），而 41 个 UI chunk 静态引大 chunk——面板首开被迫拉全量。轻族拆出后
            // 面板首开仅拉 KB 级 fengshui-light；重五链（residential/remedy/family_events/
            // room_luck/mingli）保持 engine-fengshui，由面板引擎桥动态加载（B2985 锁测试）。
            if (/fengshui\/(constants|sanyuan_jiuyun|yang\/(auspicious_positions|bazhai_residential|floorplan_ai_client|floorplan_image_probe|floorplan_storage|floorplan_worker_client|furniture_adapter|liunian_data|liunian_shensha|missing_corner|occupant_activity|qi_flow_physics|qi_flow_worker_client|sha_markers_3d|zibai_overlay))(\.ts)?$/.test(idNorm)) return 'fengshui-light';
            // B3005：graph_style（5KB，localStorage 图形样式纯工具，零依赖）改归 app-core。
            // 原归 fengshui-light 后发现 fengshui-light 整组被 three-vendor（floorplan
            // worker 链）拖累——BaziPanel/GraphStylePanel 等八字图表消费方被迫连带拉
            // three-vendor 572KB。零依赖纯函数层归 app-core 与 engine/constants 同理。
            if (id.includes('engine/graph_style')) return 'app-core';
            // B3002：缓存管理面独立 chunk（dem_cache_admin ~7KB，零引擎依赖）。由来：
            // cache_service/clear_cache（设置抽屉链路）仅需「读 DEM 条数/清缓存」，此前动态+静态引
            // dem_client/geospatial_fetch → 被 /fengshui/ 通配卷入 engine-fengshui（1.6MB）及其
            // 静态依赖闭包（passages-data/engine-bazi/three-vendor 等），实测打开设置抽屉下载
            // 11.9MB/21 chunks。管理面拆出后抽屉链仅 KB 级；引擎模块经 registerMemoryClearHook
            // 向管理面注册内存清理（dem_client/geospatial_fetch 侧）。须先于 /fengshui/ 通配。
            if (id.includes('fengshui/dem_cache_admin')) return 'dem-cache-admin';
            if (id.includes('/fengshui/')) return 'engine-fengshui';
            if (id.includes('/cross_system/')) return 'engine-cross-system';
            if (id.includes('/liuyao/')) return 'engine-liuyao';
            // B3006：section_registry（纯数据零依赖）独立归组——否则被 components/report
            // 通配卷入 report-components→engine-verification→shaozi/tieban→条文桶链，
            // 使 FengshuiYangPanel（经 report_section_content）首开闭包多担 ~2.9MB 条文桶。
            if (id.includes('section_registry')) return 'section-registry';
            if (id.includes('components/report')) return 'report-components';
            return undefined;
          },
        },
      },
    },
  };
});
