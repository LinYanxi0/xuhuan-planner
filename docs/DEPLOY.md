# 部署与维护手册

## 发布前

这是一套静态网页，核心计算、识别和存档由访客的浏览器完成。仓库根目录供开发者维护，**对外只发布 `web/`**。无需创建数据库、配置登录服务或给网页提供 GitHub 凭据。

在新的工作目录检出准备发布的版本并运行：

```sh
node --test tests/app.test.cjs
python -B scripts/release.py
python -m http.server 8080 --bind 127.0.0.1 --directory web
```

用浏览器打开 [本机预览](http://127.0.0.1:8080/)，检查速查、实时排班、撤回、奖励结算和导入。开发用 HTTP 服务器只绑定本机，正式服务用静态托管平台。

## 选择托管方式

| 情况 | 推荐操作 |
| --- | --- |
| 没有网站或预计访问集中 | 新建静态 Pages 项目，把输出目录设为 `web`。无构建工具时可用 `exit 0` 作为构建命令。也可上传该目录的静态文件。 |
| 已有在线站点 | 先在预览环境验证，再把同一个发布版本的 `web/` 内容同步到原站点的发布目录。保留原站点的独立部署配置。 |
| 只需要本机使用 | 解压发布包，打开根目录中的单文件 HTML。 |
| 希望保留故障备用入口 | 用独立的静态托管或 GitHub Releases 保存下载包。主站不可用时提供已验证的离线版本。 |

[Cloudflare 静态 HTML 部署说明](https://developers.cloudflare.com/pages/framework-guides/deploy-anything/) 和 [Pages 限制](https://developers.cloudflare.com/pages/platform/limits/) 描述的是该产品。使用其他托管商时先核对自身配额。GitHub Pages 有流量和速率限制，规划备用入口时请核对 [GitHub Pages 使用限制](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)。

## 访问量增加

1. 静态文件通过 CDN 和 HTTPS 分发。首访流量可用浏览器网络面板的实际传输量乘以首次访问次数估计，注意缓存和压缩。以每次传输 300 KB 作算例，10,000 次冷启动约 3 GB。这是容量估算，不能代表平台限额或并发承诺。
2. 当前的 JS、CSS 使用固定文件名。保持 HTML 与脚本可重新验证，整批原子发布，升级后检查旧浏览器缓存。只有带内容哈希的资源才适合极长的不可变缓存。参考 [Cloudflare Pages 缓存行为](https://developers.cloudflare.com/pages/configuration/serving-pages/)。
3. 上线前检查匿名访问和不同设备。上线后观察请求量、带宽、错误码、响应时间和缓存命中率，设成本告警。先记录平常基线，再按真实访问变化调整告警与限流。
4. 遇到流量突增，先判别真实用户增长、部署问题、配额或异常访问。优先保证静态资源能从边缘缓存命中。保留可回退版本及离线包。只在有授权的隔离预览环境按供应商规则做容量验证。
5. 只有在自己控制相应域名和防护面板时，才直接调整 [DDoS 防护](https://developers.cloudflare.com/ddos-protection/) 和 [WAF 限流](https://developers.cloudflare.com/waf/rate-limiting-rules/)。先观察再启用针对性规则，避免对全部资源一刀切。托管子域名没有这些控制权时联系平台支持。

## 安全与隐私

- 域名、代码仓库和发布账号开启双因素认证，妥善保管恢复码。授权按需分配，离职或不再维护时撤销。GitHub 支持 [双因素认证](https://docs.github.com/en/authentication/securing-your-account-with-two-factor-authentication-2fa/configuring-two-factor-authentication) 及 [阻止推送暴露私人邮箱的提交](https://docs.github.com/en/account-and-profile/how-tos/email-preferences/blocking-command-line-pushes-that-expose-your-personal-email-address)。
- 对 `main` 限制强制推送和删除。多人合作时要求审查与检查通过，单人项目注意不要设置自己无法满足的批准条件。参考 [受保护分支](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)。
- 仓库设置中按可用性开启 [密钥推送保护](https://docs.github.com/en/code-security/concepts/secret-security/push-protection) 和 [私密安全报告](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/configure-vulnerability-reporting/configure-for-a-repository)。检查每个外部变更，尤其是自动化脚本和新增网络请求。
- 发布工作流只响应主分支推送和正式版本标签，不运行定时任务。按 [安全使用建议](https://docs.github.com/en/actions/reference/security/secure-use) 限制令牌权限、固定依赖版本，避免让未经信任的拉取请求访问部署密钥。
- 用响应头限制第三方脚本、向外连接、被嵌入、摄像头和定位。随包提供 `web/_headers` 供兼容静态主机使用。部署后在浏览器网络面板检查真实响应头。HTML 内的 meta 规则只能覆盖部分功能。参考 [静态响应头](https://developers.cloudflare.com/pages/configuration/headers/)。
- 日志只保留排障所需的最少信息。不要录制完整 URL、截图、剪贴板或输入内容。公开反馈只用模拟数据。若密钥意外进入提交，应立刻撤销并替换，排查后再清理历史，不能只删文件。

## 维护者发布流程

以功能开发确定的版本号为准。主体功能没有变化时沿用当前版本，发布脚本不会推算下一个号码。在同步前先核对两页页脚和功能代码。只在确认发布的改动上执行，日常查询、草稿和试验不发版。

以下示例给当前版本补充维护记录。请按实际情况填写上次发布版本、功能版本与公开说明。

```sh
python -B scripts/versioning.py --from-version 1.3.0 --version 1.3.0 --change "补充回归测试"
python -B scripts/release.py
```

- `versioning.py` 校验页脚版本，更新 `CHANGELOG.md` 和 `docs/version.json` 中的版本与静态文件摘要。版本不变时追加说明，保留发布日期，重复运行不重复记录。只有开发方明确指定新版本时才新增版本章节。
- `release.py` 仅打包清单中的文件。网页内容或版本号发生未登记改动时，构建会失败。新增源码文件需同步更新打包清单，避免上传个人文件或遗漏依赖。
- 推送主分支触发只读验证。检查通过后，从相同提交导出静态文件，用站点所有者独立的授权发布到原站点，再检查在线页脚与页面功能。仅推送普通提交不会发布线上网页。
- 同版本维护时保留原标签，核对原离线包、文件校验值和网页功能文件。只改文档、测试或发布工具时沿用原包。如果离线功能文件有变化，在原发行页追加以提交短号区分的构建和校验文件，在说明中标明下载入口，原下载仍可用。
- 只有新功能版本在验证网页后才将同一提交标记为 `vX.Y.Z` 并推送。工作流再次校验版本、构建 ZIP 并上传两个附件，发布前先检查 GitHub 返回的 SHA-256。发布任务只在需要写入 Release 的步骤使用自动生成的 GitHub 令牌，外部托管凭据不进入仓库。
- 发生中断时先查 [工作流运行记录](https://github.com/Tomiko111/xuhuan-planner/actions)。修复环境问题后重跑同一次失败的标签工作流。只补同一版本缺失的附件。已有文件散列不同会中止，不自动覆盖。
- 没有自动定期巡检。需要排查时，再检查在线版本、已发布附件、未解决的反馈与安全设置。

## 发布与回滚

1. 在分支中修复问题，更新测试与 `CHANGELOG.md`。检查差异，避免引入本地数据。
2. 在干净源码上生成 ZIP。验证解压、离线运行和在线预览。确认分享内容与 [隐私说明](../PRIVACY.md) 一致。
3. 完成主分支验证和站点部署。新版本由标签触发 GitHub Release，同版本维护保留现有发行记录。GitHub 自带的 Source code 包不含生成的单文件版。
4. 从 Release 下载附件，检查哈希、源码与网页内容一致。若托管平台和 GitHub 状态不同，记录两者的版本再恢复发布。
5. 如出现错误，先回滚到上一个可用部署，再发布修复版本。保留旧发布包，不改写已经公开的版本。回退前评估旧版本读取新版存档的兼容性。

## 手动检查建议（未启用定时任务）

| 时间 | 检查项 |
| --- | --- |
| 每次发布 | 桌面、窄屏、进度迁移、截图识别、目标计算、匿名访问、回滚点 |
| 每周 | 公开反馈、私密报告、可用性、请求与错误变化 |
| 每月 | 发布权限、账号安全、带宽费用、依赖和平台政策 |
| 游戏版本更新后 | 重新核对训练增量、专长门槛、数值区间和识别版式 |
