<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/02ea0bd7-98ad-4650-8b11-49636ab6f011

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## ⚠️ 规则校勘与开发规范
- **禁止使用脚本生成** `verified_original` 规则。所有标记为 `verified_original` 且参与评分（`canScore: true`）的规则必须经过人工严谨校勘。
- 规则必须包含真实的古籍原文、规范化文本和结构化的触发条件（`conditionSchema`），不得使用 `"conditionSchema": "true"` 混淆视听。
- 伪规则、临时辅助规则应统一归入 `sourceVerification: "developer_note"`，并且设置 `canScore: false`。
