# 21:30 仰卧起坐打卡站

Next.js + Supabase + Web Push。每位用户注册、登录、开启浏览器通知；提醒按用户设备注册时识别的 IANA 时区，在当地每天 21:30 发送。用户每天可打卡一次，页面显示连续打卡天数和今日完成人数。

## 重要说明
这是可部署的项目源码，不是已经上线的网站。要让所有人通过公开网址访问，需要你创建 Supabase 和 Vercel 项目并配置环境变量、部署。浏览器推送还要求 HTTPS、用户主动授权；用户需要至少访问网站一次并点击“开启每天 21:30 推送提醒”。浏览器/操作系统可能限制通知，不能保证设备关机或浏览器环境受限时送达。

## 部署步骤
1. 在 Supabase 创建项目，在 SQL Editor 执行 `supabase/schema.sql`。
2. 在 Supabase Authentication 设置站点 URL 和允许的重定向 URL；按需要关闭或开启邮箱确认。
3. 本地安装 Node.js 20+，运行 `npm install`。
4. 生成 VAPID 密钥：`npx web-push generate-vapid-keys`。将公钥、私钥分别填入环境变量。
5. 复制 `.env.example` 为 `.env.local`，填入 Supabase Project URL、anon key、service_role key、VAPID 密钥、CRON_SECRET 和正式网址。**service_role key、VAPID 私钥和 CRON_SECRET 只能放在服务端环境变量，绝不能放进 NEXT_PUBLIC 变量。**
6. `npm run dev` 本地测试；部署到 Vercel 时导入 Git 仓库并设置相同环境变量。
7. `vercel.json` 设置每分钟执行一次提醒检查。Vercel 计划需要支持每分钟 Cron；若当前计划不支持，请使用支持每分钟调度的 Cron 服务调用 `/api/cron/reminders`，请求头设置 `Authorization: Bearer <CRON_SECRET>`。
8. 部署后用 HTTPS 打开网站，注册账号，登录并点击“开启每天 21:30 推送提醒”。

## 当前版本边界
- 采用邮箱+密码认证；Supabase 邮箱验证行为取决于项目设置。
- 每个账号每天一条打卡记录，数据库唯一约束防止重复打卡。
- 推送订阅按账号保存；一个账号当前仅保存一个浏览器/设备订阅。
- “今日完成打卡人数”是当日全站汇总；个人历史和连续天数按账号计算。
- 生产环境建议补充账号多设备订阅、注销/删除账号、隐私政策、滥用防护和邮件验证限流。

## 本次更新：今日完成名单
- 不再提供排行榜，改为展示当天已打卡的昵称名单。
- 注册时可填写昵称（最多 24 个字符）；名单不会展示注册邮箱。
- 如已部署旧版本，请在 Supabase SQL Editor 执行更新后的 `supabase/schema.sql` 中新增的 profiles、trigger 和 `today_checkin_list()` 部分；如果是新项目，直接执行完整 schema.sql。
