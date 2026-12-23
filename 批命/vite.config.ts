import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // Load env file based on `mode` in the current working directory.
  // We use (process as any).cwd() to resolve the TS error in environments where global 'process' types are restricted.
  const env = loadEnv(mode, (process as any).cwd(), '');
  const injectedKey = (env.GEMINI_API_KEY || process.env.GEMINI_API_KEY || '').trim();
  if (injectedKey.length >= 10) {
    const NL = String.fromCharCode(10);
    console.warn(
      '[security] 检测到构建时注入了 GEMINI_API_KEY —— 它会被内联进前端 JS（可被任何人提取）。' + NL +
      '           建议：不注入 key 构建，改用页面内「密钥」按钮录入（仅存本机 localStorage）。',
    );
  }
  return {
    plugins: [react()],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY || process.env.GEMINI_API_KEY)
    },
    // B4290：构建时注入的 key 会被**内联进前端 bundle**（任何人可 grep 出明文）——在加载配置时就告警。
    server: {
      host: true,
      // 需求⑤：开发时 /api 代理到主服务（server.ts，端口 3000）——手机号资料库等端点同源访问
      proxy: {
        '/api': {
          target: 'http://localhost:3000',
          changeOrigin: true,
          configure(proxy) {
            // 主服务未启动时给出醒目提示，避免误判为资料库为空
            proxy.on('error', (err) => {
              console.error('[proxy] /api 代理失败（主服务 server.ts:3000 未启动？）：', err.message);
            });
          }
        }
      }
    }
  };
});