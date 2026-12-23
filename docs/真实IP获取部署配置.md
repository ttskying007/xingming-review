# 真实 IP 获取部署配置

> 背景：管理员后台「用户画像 / 活动日志」记录的客户端 IP 大量为 `127.0.0.1`，本文说明根因及两种部署场景下的配置方法。

## 1. 现象

管理员后台的画像与日志中，客户端 IP 大量显示为 `127.0.0.1`（或 `::1`），无法区分真实访问来源，归属统计失去意义。

## 2. 根因

服务端 IP 解析由 `server/middleware/activityLog.ts` 的 `parseClientIp` 完成：

- 默认配置（`TRUST_PROXY=0`）下，服务端**不采信** `X-Forwarded-For` 头，直接取 `req.socket.remoteAddress`；
- 当本服务部署在 nginx 等反向代理之后时，socket 对端恒为代理地址——本机反代场景固定为 `127.0.0.1`，因此所有请求都被记为 `127.0.0.1`。

## 3. 解法 A：nginx 反向代理部署

**第 1 步**：在服务端 `.env` 中开启信任代理：

```bash
TRUST_PROXY=1
```

**第 2 步**：在 nginx 配置中透传客户端真实 IP（示例 server 块 9 行）：

```nginx
server {
    listen 80;
    server_name your-domain.com;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header Host $host;
    }
}
```

`$proxy_add_x_forwarded_for` 会把上一跳的 XFF 链与当前客户端地址拼接；服务端取链上**最左非私有 IP** 即为真实客户端 IP。

**第 3 步**：重启 node 服务使 `.env` 生效。

## 4. 解法 B：直连部署

无反向代理、客户端直接连接本服务时，**保持 `TRUST_PROXY=0` 即可**，无需任何额外配置；服务端直接使用 socket 对端地址即为真实客户端 IP。

## 5. 验证

1. 重启 node 服务（使 `.env` 生效）；
2. 打开管理员后台 → 用户画像（或活动日志）；
3. 从外网发起一次真实访问，确认记录的 IP 为公网 IP，而非 `127.0.0.1`。

## 6. 安全提示

- **仅当本服务直接暴露于可信代理（nginx / Cloudflare 等）之后时**，才可置 `TRUST_PROXY=1`；
- 若应用直连公网（无代理）却误开 `TRUST_PROXY=1`，客户端可自行伪造 `X-Forwarded-For` 头，绕过限流、污染归属统计；
- 因此默认保持 `TRUST_PROXY=0`（防伪造 xff 默认关闭）；修改配置后需重启服务生效。
