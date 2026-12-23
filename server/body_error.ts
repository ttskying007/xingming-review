/**
 * B1021（服务端日志驱动迭代）：body-parser 错误的**纯映射**函数
 *
 * 由来：`prod_server_err.log` 出现 `PayloadTooLargeError: request entity too large` 完整堆栈
 * （Express 默认错误处理 = 500 + 栈刷屏）；且**畸形 JSON**（`entity.parse.failed`）此前无映射。
 * 二者均属**请求侧**问题，应如实返回 413 / 400，并以单行结构化信息记录。
 *
 * 抽为纯函数便于单测（server.ts 内仅调用，不重复逻辑）。
 */

export interface BodyErrorShape {
  type?: string;
  status?: number;
  message?: string;
  /** B3596：`URIError` 需要按名字识别（Express 路径解码失败，没有 type/status） */
  name?: string;
}

export interface BodyErrorMapping {
  /** 建议状态码；undefined 表示非本模块处理（调用方应 `next(err)`） */
  /** B4006：新增 415（请求体内容编码不受支持） */
  status?: 400 | 413 | 415;
  /** 是否静默处理（客户端已断开，无需响应体） */
  silent?: boolean;
  /** 面向客户端的错误文案 */
  error?: string;
  /** 面向服务端日志的一行信息（不含堆栈） */
  logLine?: string;
}

/** 判定「请求体不是合法 JSON」类错误（body-parser `entity.parse.failed` 或下游 SyntaxError） */
export function isJsonParseError(err: BodyErrorShape | null | undefined): boolean {
  if (!err) return false;
  if (err.type === 'entity.parse.failed') return true;
  return err.status === 400 && /JSON|Unexpected token|parse/i.test(err.message ?? '');
}

/** 请求体过大（body-parser `entity.too.large` 或任何 413） */
export function isPayloadTooLarge(err: BodyErrorShape | null | undefined): boolean {
  return !!err && (err.type === 'entity.too.large' || err.status === 413);
}

/** 客户端已断开（超时/关闭页面）：静默吞掉，不写响应 */
export function isClientDisconnect(err: BodyErrorShape | null | undefined): boolean {
  if (!err) return false;
  if (err.type === 'request.aborted' || err.type === 'request timeout') return true;
  return /aborted|ECONNRESET/i.test(err.message ?? '');
}

/**
 * B3596：**请求路径编码非法**（Express `decode_param` 抛 `URIError: Failed to decode param`）。
 *
 * 现象（真实日志）：扫描器打 `/cgi-bin/%%32%65%%32%65/.../bin/sh`，Express 在路由匹配阶段解码路径失败，
 * 抛 URIError → 落到全局错误中间件 → `next(err)` → 带**完整堆栈**写进 `server_errors`。
 * 状态码其实是对的（400），但它和真正的服务端异常混在一起，把"我们自己的 bug"淹掉。
 * 处置：明确识别 → 400 JSON 文案 + **单行**留痕（无堆栈）。
 */
export function isMalformedUriError(err: BodyErrorShape | null | undefined): boolean {
  if (!err) return false;
  const isUri = err.name === 'URIError' || (err as { constructor?: { name?: string } }).constructor?.name === 'URIError';
  if (!isUri) return false;
  return /Failed to decode param|malformed URI|URI malformed/i.test(err.message ?? '');
}

/**
 * B4006：**请求体内容编码不受支持**（`UnsupportedMediaTypeError: unsupported content encoding "br"`）。
 *
 * 现象（真实日志 2026-11-04T21:27Z，pid 54408）：`POST /api/json`（**本仓没有这个路由**，属外部探测）
 * 带 `Content-Encoding: br` ⇒ body-parser 抛 UnsupportedMediaTypeError ⇒ 落全局错误中间件 ⇒
 * 带完整堆栈写进 `server_errors` —— 与 B3886「我们正确拒绝了它 ≠ 这是我们的错误」完全同族。
 *
 * 处置：识别 → 415 JSON + **单行**留痕（不写错误台账）。
 */
export function isUnsupportedEncodingError(err: BodyErrorShape | null | undefined): boolean {
  if (!err) return false;
  const name = err.name ?? (err as { constructor?: { name?: string } }).constructor?.name;
  if (name === 'UnsupportedMediaTypeError') return true;
  return /unsupported content encoding/i.test(err.message ?? '');
}

/** 统一映射（顺序敏感：过大 → 路径编码非法 → **内容编码不受支持** → 解析失败 → 断开 → 交回 Express） */
export function mapBodyError(err: BodyErrorShape | null | undefined): BodyErrorMapping {
  if (isPayloadTooLarge(err)) {
    // B3502：413 也要有**可区分的单行日志标签**（B1878 原始意图），
    // 由调用方（server.ts 错误中间件）追加 method/url/content-length 后落盘。
    return {
      status: 413,
      error: '请求体过大：单次请求上限 10MB，请精简后重试',
      logLine: '[body] 413 entity too large',
    };
  }
  if (isMalformedUriError(err)) {
    return {
      status: 400,
      error: '请求路径编码非法',
      logLine: '[uri] 400 malformed path',
    };
  }
  if (isUnsupportedEncodingError(err)) {
    // B4006：415 —— 「我们不支持你这种压缩体」是**请求侧**问题，不该进服务端错误台账
    return {
      status: 415,
      error: '请求体内容编码不受支持（仅支持 identity / gzip / deflate）',
      logLine: '[body] 415 unsupported content encoding',
    };
  }
  if (isJsonParseError(err)) {
    return {
      status: 400,
      error: '请求体不是合法 JSON：请检查请求格式后重试',
      logLine: `[body] 请求体 JSON 解析失败：${String(err?.message ?? '').slice(0, 120)}`,
    };
  }
  if (isClientDisconnect(err)) {
    return { status: undefined, silent: true };
  }
  return {};
}

/**
 * B3596：把「请求侧错误」的响应逻辑收进本模块（原本内联在 `server.ts` 的错误中间件里）。
 *
 * 为什么搬出来：那段逻辑有 4 个分支（413 / 400-URI / 400-JSON / 客户端断开），
 * 内联在 `app.listen` 之前**只能靠读源码断言**，无法真跑——本批要给"畸形路径 400"上锁，
 * 就必须能起一个真 app 打真请求。搬出来后可单测可集成测，`server.ts` 只负责注册。
 */
export interface BodyErrorHandlerDeps {
  /** 一行留痕（不含堆栈）；由调用方决定写哪里（B3498 起写 server_errors） */
  appendError?: (line: string) => void;
  warn?: (line: string) => void;
}

/** 生成 Express 错误中间件（**必须注册在所有路由之后**） */
export function createBodyErrorHandler(deps: BodyErrorHandlerDeps = {}) {
  const warn = deps.warn ?? ((line: string) => console.warn(line));
  const appendError = deps.appendError ?? (() => undefined);
  return function bodyErrorHandler(
    err: BodyErrorShape,
    req: { method?: string; url?: string; headers?: Record<string, unknown> },
    res: {
      headersSent?: boolean;
      status: (n: number) => { json: (b: unknown) => unknown };
      end: () => unknown;
    },
    next: (e?: unknown) => void,
  ): unknown {
    const mapped = mapBodyError(err);
    // B4006：415（内容编码不受支持）也走这条「请求侧」路径 —— 只 warn、不写错误台账
    if (mapped.status === 413 || mapped.status === 400 || mapped.status === 415) {
      const len = (req.headers?.['content-length'] as string | undefined) ?? 'unknown';
      const line = `${mapped.logLine ?? '[body] 请求体错误'} | ${req.method} ${req.url} content-length=${len}`;
      warn(line);
      /**
       * B3886：**路径编码非法（`URIError`）不进"服务端错误"台账**。
       * 实况（2026-10-28 prod.log）：`[uri] 400 malformed path | POST /cgi-bin/%%32%65…/bin/sh`
       * —— 这是**扫描器**的路径穿越尝试，被我们正确 400 掉；但原来它也 `appendError`，
       * 于是 `server_errors-*.jsonl` 里混进"客户端畸形路径"，`verify:prod` 的
       * "近 10 分钟无真实错误"与 `patrol:log` 的错误计数都会被污染（B3753「降级不许写成 error」同族）。
       * 处置：URI 400 **只 warn 留痕**（控制台仍看得见），**不写入服务端错误台账**；
       * 413 仍然写入（体积异常可能是应用侧问题，值得进台账）。
       */
      // B3886/B4006：400（畸形路径）与 415（不支持的压缩体）都是**客户端**问题 ⇒ 不写服务端错误台账；413 仍写
      if (mapped.status === 413) appendError(line);
      return res.status(mapped.status).json({ error: mapped.error });
    }
    if (mapped.silent) {
      if (!res.headersSent) res.status(499);
      return res.end();
    }
    return next(err);
  };
}
