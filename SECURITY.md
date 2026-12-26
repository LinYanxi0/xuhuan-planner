# 安全政策

首版维护范围为最新的 1.x 正式版。发现疑似安全问题时，请优先使用仓库 Security 页面里的私密漏洞报告功能。若仓库尚未开启，只在公开 Issue 中请求维护者开启私密通道，不要发布问题细节。[GitHub 私密报告说明](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/report-privately)

请提供版本号、浏览器、受影响功能、简短复现条件和影响。只用模拟数据。请勿附带截图原图、完整进度链接、令牌、个人账号或真实访问日志。不要在公共网站上发起压测。

## 部署边界

- 只部署 `web/`，不部署源码仓库、个人目录或构建机配置。仅允许 HTTPS。网页无需服务器密钥。
- 进度、截图、OCR 输出及本地存储都应视为外部输入。导入前检查类型、范围、人数与长度。动态文本使用 `textContent` 或对应上下文的转义。
- 保持脚本同源。HTML 内含基础 CSP，`web/_headers` 供兼容它的静态托管商使用。其他平台请在响应头中配置等效规则。[MDN 内容安全策略](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP)
- 合并外部贡献前检查新增网络请求、存储项、外部依赖、脚本来源与打包规则。前端文件对访问者可见，切勿写入密钥。

更多操作见 [部署与维护](docs/DEPLOY.md)。本项目没有承诺全年无故障或固定响应时限。
