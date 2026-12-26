# 虚环养成助手 · Xuhuan Planner

**[在线体验](https://xuhuan-plan-k78m.meanderingbadge6.chatgpt.site)**　·　[下载最新版](https://github.com/Tomiko111/xuhuan-planner/releases/latest)　·　[直接进入实时排班](https://xuhuan-plan-k78m.meanderingbadge6.chatgpt.site/plan)　·　[隐私说明](PRIVACY.md)

给《虚环》玩家用的非官方四人排班工具。在浏览器里导入角色总览和直播卡片，核对数值后安排训练、直播、约会、休息与夜间减压。支持桌面和手机，免账号，无需后台服务。

## 快速开始

**使用发布包**　把 ZIP 解压到任意目录，双击根目录下的 `虚环养成助手.html`。断网可以使用。请先解压，不要在压缩软件的预览窗口里保存进度。

**使用源码**　直接打开 `web/index.html`，或在仓库根目录运行下面的命令，再访问 [本机页面](http://127.0.0.1:8080/)。

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory web
```

`web/` 包含完整静态网站。只需发布这个目录。未使用第三方分析脚本、外部识别服务、数据库或前端包管理器。

## 一天怎么排

1. 进入「实时排班」，选择关卡总轮数和养成日。每轮有两个养成日，再单独结算比赛。
2. 要从空白队伍演示，先选「清空队员设置」。可保留关卡进度或从第 1 天重来。白天开始时粘贴队员总览，可分批导入，四人到齐后才排班。核对姓名、三项属性、压力与队伍位置。选择一位或两位核心，角色顺序可以调整。
3. 粘贴一张或多张直播截图，也可从模板中选择。核对四项专长门槛、主持人额外奖励和当前参播人数上限。只有一场最终会被安排。
4. 在「本轮条件」填入实际目标。手动指定部分队员的动作，其他人自动补位。发生约会时可以先减压再行动。
5. 白天结束后校正实际压力与属性增减。选择情绪管理或夜聊大会。抽中额外减压的角色后再结算，比赛日按游戏内结果操作。

## 适用范围

- 排班器按已知条件比较本轮剩余养成日的可行方案，优先避免白天压力达到 100，再考虑开播、门槛与核心意志。下一天未知的奖励不计入预估。它不能给出真实胜率或保证全局最优。
- 情绪管理、训练数值、专长、队员核心身份和关卡目标均可改。累计购买与当前持有的心得卡数量分开处理。格数和等级换算只覆盖已知样例，推算值可手动修正。
- 截图识别针对特定游戏界面。分辨率、压缩、字体和版本会影响结果。看不清的内容请手动填写，尤其是名称、主持人和红色缺口。首次遇到新标题时可能需要几秒。
- 在「进度与隐私」中导出或导入进度。默认忽略备注、历史和自定义名称。**进度码和带进度的链接没有加密，请勿贴在公开反馈里。**

## 版本和发布

版本号由功能开发确定。主体功能不变时，维护记录写在 [更新记录](CHANGELOG.md) 的当前版本下，保留原标签和下载链接。仓库的 [GitHub Actions](https://github.com/Tomiko111/xuhuan-planner/actions/workflows/release.yml) 会验证主分支上的提交，收到新的正式版本标签时自动生成 ZIP、SHA-256 校验文件和 GitHub Release。正式站点由维护者在发布流程中通过独立授权部署，公开仓库没有托管凭据。详细步骤见 [部署与维护](docs/DEPLOY.md)。

## 维护与开发

需要 Node.js 22 或更高版本运行测试和生成单文件版。发布 ZIP 还需 Python 3.10 或更高版本。本地构建只使用标准库。公开发行步骤另外需要 Git 和 GitHub CLI。

```sh
node --test tests/app.test.cjs
node scripts/offline.mjs
python -B scripts/release.py
```

| 位置 | 内容 |
| --- | --- |
| `web/engine.js`、`web/growth.js` | 压力、动作、收益、轮次和目标判定 |
| `web/site.js`、`web/data-ui.js`、`web/daily.js` | 页面状态、数值表与当日修正 |
| `web/scan.js`、`web/overview.js`、`web/title-reader.js` | 浏览器中的直播及队员识别 |
| `web/catalog.js`、`web/strokes.js`、`web/player-features.js` | 通用直播模板与识别特征 |
| `web/review.js`、`web/transfer.js` | 截图校对、进度分享与导入 |
| `scripts/`、`tests/` | 构建、发布检查和回归测试 |

[运行与部署](docs/DEPLOY.md) · [隐私说明](PRIVACY.md) · [安全反馈](SECURITY.md) · [参与贡献](CONTRIBUTING.md) · [版本记录](CHANGELOG.md)

本项目为独立玩家工具，与游戏官方及相关角色所属方无隶属关系。项目代码按 [MIT 许可证](LICENSE) 发布。游戏名称、角色名称和第三方内容的范围见 [说明](NOTICE.md)。
