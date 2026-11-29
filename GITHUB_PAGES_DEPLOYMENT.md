# GitHub Pages 部署说明

本方案把公开页面和已核验的数据文件放在 GitHub Pages，GitHub Actions 在中国市场交易日北京时间 22:00 计划运行一次采集。页面只读取同一站点的静态 JSON，不调用 Netlify 或 Cloudflare。首次迁移的旧数据明确保留原来源和日期；首次 GitHub 定时采集成功后才将其标为 GitHub 任务的结果。

## 数据更新

- `.github/workflows/publish-pages.yml` 触发采集、计算检查、静态构建和 Pages 发布。`14:00 UTC` 对应北京时间 `22:00`。GitHub 官方说明定时任务可能排队或丢弃，因此页面显示实际执行时间；不能承诺秒级准时。
- `scripts/github-collect.mjs` 直接读取挖财公开组合详情接口、天天基金公开历史净值及基金披露。若组合源失败，保留前次有效组合数据并写明失败。组合收益直接取挖财披露序列，不用当前持仓倒推。
- `pages-data/history/` 保存每日组合和单基金摘要。`pages-data/status.json` 记录最近一次计划任务；日期重复时不再采集。
- `scripts/build-github-pages.mjs` 从现有 `public/` 页面构建 Pages 工件，保留原有三部分及交互。基金池档案由首次 `bootstrap_options` 手动运行生成，之后交易日轮换更新池内档案，同时每天更新当前持仓基金。

## 上线前必须确认

1. GitHub Free 的 Pages 需要公开仓库。当前 `crystal-fund-workbench` 仓库为 private，需先确认公开源代码、基金池和组合数据可接受，再改为 public 并在 Settings → Pages 选择 GitHub Actions。
2. 手动运行一次 `Update and publish fund workbench`，勾选 `bootstrap_options`。核对 Actions 成功、Pages 实际地址、内地节点和微信访问、页面数据日期、基金池档案覆盖率。
3. 检查 GitHub Actions 在实际运行环境是否能取得挖财与天天基金的原始响应。若失败，不发布伪造或拼接的收益序列。
4. 下一年度交易日历需依据交易所正式公告更新。当前日历只核实到 2026 年，未核实的日期不会自动采集。

免费 GitHub Pages 只能提供公开站点。GitHub Actions 定时执行可能延迟，公开仓库 60 天没有活动时定时任务可能被自动停用。以上限制必须以页面实际更新记录持续检查。
