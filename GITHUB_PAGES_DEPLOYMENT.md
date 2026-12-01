# GitHub Pages 部署说明

本方案把公开页面和已核验的数据文件放在 GitHub Pages，GitHub Actions 每天北京时间 23:00 计划采集一次。页面只读取同一站点的静态 JSON，不调用 Netlify 或 Cloudflare。页面按实际执行结果显示数据日期和采集时间。

## 数据更新

- `.github/workflows/publish-pages.yml` 在 `15:00 UTC`（北京时间 23:00）计划采集；`15:40 UTC` 和 `16:20 UTC` 只检查当日是否已有有效采集记录，漏跑或失败才补采。GitHub 官方说明定时任务可能排队或丢弃，因此页面显示实际执行时间；不能承诺准点或绝对不漏。
- `scripts/github-collect.mjs` 直接读取挖财公开组合详情接口、天天基金公开历史净值及基金披露。若组合源失败，保留前次有效组合数据并写明失败。组合收益直接取挖财披露序列，不用当前持仓倒推。
- `pages-data/history/` 保存每日组合和单基金摘要。`pages-data/status.json` 记录最近一次计划采集归属日期和实际运行时间；补查发现当日有效采集已完成时不重复抓取。
- `scripts/build-github-pages.mjs` 从现有 `public/` 页面构建 Pages 工件，保留原有三部分及交互。每次正式采集核验全部 1182 只池内基金档案；名单是否增减仍取决于两份原始名单的新版本。

## 上线前必须确认

1. 当前仓库已公开，GitHub Pages 地址为 `https://liwuhao1357-cyber.github.io/crystal-fund-workbench/`。
2. 首次全池采集已成功核验 1182 只基金。以后核对 Actions 成功、Pages 实际地址、页面数据日期和基金池档案覆盖率。
3. 检查 GitHub Actions 在实际运行环境是否能取得挖财与天天基金的原始响应。若失败，不发布伪造或拼接的收益序列。
4. 组合收益日期以挖财实际披露为准；节假日运行仍保留最近的有效数据，不将采集日冒充交易日。

免费 GitHub Pages 只能提供公开站点。GitHub Actions 定时执行可能延迟，公开仓库 60 天没有活动时定时任务可能被自动停用。以上限制必须以页面实际更新记录持续检查。
