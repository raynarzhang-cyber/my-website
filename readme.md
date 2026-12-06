# 张晓斌 · 电商数据分析师个人网站

基于 `swiss_metric_editorial/DESIGN.md` 设计系统与 5 份 UI 稿构建的正式站点：**访客只读、本人可编辑**，内容存于 Supabase，站点部署在 Netlify。

---

## 一、站点结构

| 页面 | 文件 | 说明 |
| :--- | :--- | :--- |
| 个人网站首页 | `index.html` | 身份区（含微博风格头像卡）、4 项量化指标、项目列表、技能矩阵、履历时间轴、教育/联系、页尾 CTA |
| 项目 01 | `project-01.html` | 电商投放经营分析与回本门槛判定（含毛利率回本模拟器） |
| 项目 02 | `project-02.html` | 免邮政策归因：订单 -20% 与 GMV +6.3% 的结构分解 |
| 项目 03 | `project-03.html` | 下单转化漏斗与转化预测建模（slug `conversion-funnel`） |
| 通用项目模板 | `project.html?id=<slug>` | **新增项目自动套用**，按后台填写的章节渲染 |
| 管理后台 | `admin.html`（或 `/admin`） | 登录后可编辑基本信息、头像、项目、履历、技能与认证，并导出/导入 JSON 备份 |
| 404 | `404.html` | 品牌化错误页 |

技术栈：原生 HTML + ES6 + 本地内置 Tailwind JIT（`assets/vendor/tailwind.js`，设计令牌见 `assets/js/tailwind-config.js`）+ 本地字体与 Material Symbols（`assets/fonts/`）+ Supabase（`assets/vendor/supabase.js`）。**零外部 CDN 依赖**，无构建步骤。

```
个人网站/
├── index.html / project.html / project-0X.html / admin.html / 404.html
├── resume.pdf                    简历下载入口（顶栏「简历」按钮指向它）
├── assets/
│   ├── css/site.css              共享基础样式（动效、灯箱、访客隔离）
│   ├── fonts/                    本地字体与图标字体（fonts.css）
│   ├── img/                      头像占位图、站点图标
│   ├── vendor/                   tailwind.js（本地 JIT）、supabase.js
│   └── js/
│       ├── tailwind-config.js    设计令牌（自设计稿逐字抽取）
│       ├── config.js             ★ 唯一需要手工填写的密钥文件
│       ├── i18n.js               中英切换、字典与内容本地化
│       ├── supabase-client.js    Supabase 客户端与错误信息
│       ├── content-store.js      取数层：缓存 → Supabase → 本地快照
│       ├── site-shell.js         公开页共享交互（头像、灯箱、提示）
│       ├── avatar-uploader.js    头像压缩 / 上传 / 移除（前后台共用）
│       ├── home.js / project.js  页面渲染
│       └── admin.js              后台登录、CRUD、头像上传、备份
├── data/content.json             全站内容快照（离线回退 + 导入种子，含英语字段）
├── supabase/schema.sql           建表 / RLS / RPC / Storage 策略
├── supabase/english.sql          中英双语字段迁移与英文种子（一次性执行）
├── supabase/site-revamp-2026-12-03.sql  按最终简历修订的线上内容（幂等，新装也需执行）
├── supabase/site-update-2026-12-07.sql  访问统计表 + 项目时间 + 页脚文案（幂等，需执行一次）
├── netlify.toml                  Netlify 发布配置
└── _1/ _2/ 01_bi/ 02_20_gmv_6.3/ 03/   ← 原始 UI 设计稿（仅本地参考，线上已屏蔽）
```

---

## 二、权限模型（访客只读，本人可写）

| 角色 | 能做什么 | 由什么保证 |
| :--- | :--- | :--- |
| 访客（未登录） | 浏览首页、项目详情、看到头像与联系方式 | 公开页不渲染任何编辑入口；`projects` 只返回 `is_published = true` |
| 本人（已登录） | 上传头像、新增/编辑/删除/上下架项目、新增履历、维护技能与认证 | Supabase Auth 登录 + 数据库 RLS |
| 任何其他人 | 即使拿到 URL 也无法写入 | 所有写策略都要求 `public.is_owner()`，即登录邮箱必须命中 `site_owner` 白名单 |

- 头像存放在 Storage 的 `avatars` 桶：公共可读、仅本人可写。
- `admin.html` 未登录时只渲染登录卡；前端隐藏入口只是体验层面，**真正的拦截在数据库**。
- 建议在 Supabase 关闭公开注册（Authentication → Providers → Email → 关闭 Allow new users to sign up），只保留下你自己创建的账号。

---

## 三、Supabase 配置（一次性，约 10 分钟）

1. 打开 [supabase.com](https://supabase.com) 新建项目，记下 **Project URL** 与 **anon public key**（Project Settings → API）。
2. 进入 **SQL Editor**，先整段执行 `supabase/schema.sql`（幂等，可重复执行）。它会创建：
   - 表：`profile`（单行）、`projects`、`experiences`、`skills`、`certifications`、`site_owner`
   - 权限：`is_owner()` 函数 + 各表 RLS 策略 + **表级 GRANT**
   - 接口：`public_content()`（一次往返取回整站数据）
   - 存储：`avatars` 桶与读写策略
   - 种子：当前站点内容（仅在表为空时写入，不会覆盖你的修改）

   > Supabase 新项目默认不把新表权限授予 `anon` / `authenticated`，而 RLS 只管「行」，表级权限必须显式 `GRANT`。`schema.sql` 已内置这段授权；若后台报 `permission denied for table profile`，说明执行的是旧版脚本，补跑一次 `schema.sql` 末尾的授权段即可。
3. 再执行一次 `supabase/english.sql`（同样幂等）。它给各表补上 `*_en` 字段，并把现有中文内容翻译成英文种子写入；**没有这一步，后台保存英文内容会报 `column ... does not exist`**。
4. 把你的登录邮箱加入白名单（**必做，否则任何写入都会被拒绝**）：

   ```sql
   insert into public.site_owner (email) values ('你的邮箱@example.com')
   on conflict (email) do nothing;
   ```

5. 创建账号：**Authentication → Users → Add user**，填写邮箱与密码（勾选 Auto Confirm）。
6. 关闭公开注册：**Authentication → Providers → Email**，关掉 *Allow new users to sign up*。
7. 打开 `assets/js/config.js` 填入前两行：

   ```js
   SUPABASE_URL: 'https://xxxxxxxx.supabase.co',
   SUPABASE_ANON_KEY: 'eyJhbGciOi...',
   OWNER_EMAIL: '', // 可留空：是否本人由数据库 site_owner 白名单决定
   ```

   > `anon key` 是设计上可公开的密钥，真正的写入控制由 RLS 完成；**绝对不要**把 `service_role` key 写进前端。

8. 打开 `admin.html` 登录，看到「数据源 Supabase / Live」即配置成功。

> 未填 key 时站点仍可正常浏览：内容自动回退到 `data/content.json` 静态快照，只是无法登录后台。

---

## 四、本地预览

```bash
# 任选其一，务必用 HTTP 服务而不是 file://（否则跨域请求会失败）
# 推荐：用 --directory 显式指定站点目录，不依赖当前所在目录
python -m http.server 5180 --directory "e:/WorkBuddy工作空间/个人简历/个人网站"

# 或者先进入站点根目录再启动
cd "e:/WorkBuddy工作空间/个人简历/个人网站" && python -m http.server 5180

npx serve .
```

> 服务的文档根目录必须是站点根目录（`index.html` 所在层级）。若在别的目录启动，访问 `/project-03.html` 会返回 **404**，虽然服务本身是「启动成功」的。用浏览器打开 `http://127.0.0.1:5180/` 看到的若不是站点目录列表，就说明启动目录不对。

- 首页：<http://127.0.0.1:5180/index.html>
- 后台：<http://127.0.0.1:5180/admin.html>
- 只想看后台界面、还没配 Supabase：<http://127.0.0.1:5180/admin.html?demo=1>（仅 localhost 生效，写入被禁用）

---

## 五、部署到 Netlify（GitHub 自动发布）

1. 在 GitHub 新建仓库，把本项目推上去（`.gitignore` 已排除 IDE 与临时文件）：

   ```bash
   git init
   git add .
   git commit -m "feat: personal site with supabase backend"
   git branch -M main
   git remote add origin https://github.com/<你的账号>/<仓库名>.git
   git push -u origin main
   ```

2. Netlify → **Add new site → Import an existing project → GitHub**，选择该仓库。
3. 构建设置（`netlify.toml` 已声明，保持一致即可）：
   - Build command：**留空**
   - Publish directory：**`.`**
4. Deploy。之后每次 `git push` 都会自动重新发布；后台改动数据**无需重新部署**（数据在 Supabase，即时生效）。
5. 可在 Netlify 的 *Domain management* 里改成自定义域名。

`netlify.toml` 同时做了这些事：`/admin` 短链、屏蔽设计稿与 `supabase/` 目录、`/admin.html` 加 `noindex`、静态资源长缓存、`data/` 不缓存。

---

## 六、日常使用

**上传 / 更换头像**：两种入口，效果一致——
- 公开主页：本人登录后，鼠标移到首页圆形头像上会出现相机浮层，点击即可选图；
- 后台：基本信息 → 选择图片。

都会自动压缩至 512×512 的 JPEG 再上传，公开主页的圆形头像、认证角标、状态点立即刷新。

**新增项目**：后台 → 项目案例 → 新增项目。

1. 上方语言无关字段：URL 标识（slug，仅小写字母/数字/连字符）、序号、年份、周期、排序值、详情页类型、是否上架；
2. 「中文」页签填写标题、摘要、标签、成果一句话、头图徽标、导语、元信息；
3. 切到「English」页签填写对应英文，留空会自动回退中文；
4. 「详情页内容」按语言分开：中文在「中文」页签、英文在「English」页签，各自按顺序添加章节：
   - 正文支持 `<p>` `<strong>` `<ul>` `<li>` 等基础标签
   - 要点每行一条：`标签|内容`
   - 指标每行一条：`数值|标签|说明`

保存后项目自动出现在首页，点击进入 `project.html?id=<slug>`。新建项目默认 `detail_type = template`，两种语言都走通用模板，因此**英文内容必须填**，否则英文模式只有中文回退内容。

**编辑已有 3 个手写案例页**：`project-01/02/03.html` 是完整手写页面（含模拟器），其后台上对应记录的 `detail_type = static`、`static_file` 指向这些文件。

- 改这些页的**正文**：直接编辑对应 HTML 文件；
- 改**卡片标题/摘要/标签/年份**：在后台改即可，专属页正文不受影响；
- 改**英文版**：后台该项目的「English」页签 + 英文章节（`content_en`），英文模式由通用模板渲染。

**下架项目**：项目列表点击眼睛图标即可，公开页立即隐藏，专属页仍可通过直链访问（如需彻底移除请删除）。

**新增工作经历**：后台 → 工作履历 → 新增履历。中文与英文各一个页签，`排序值` 越小越靠前。

**新增技能 / 证书**：后台 → 技能与认证，同样分中英页签。图标名可在 [Material Symbols](https://fonts.google.com/icons) 查询（如 `database`、`analytics`）。

**自检连接**：基本信息右侧「CONNECTION CHECK → 运行自检」，会依次检查登录态、白名单、头像桶与 profile 行，保存失败时先看这里。

---

## 七、中英双语

- 公开页右上角 `EN / 中文` 一键切换，选择存在 `localStorage['zxb:lang']`，刷新和站内跳转后保持。
- 界面文案集中在 `assets/js/i18n.js`（`DICT.zh` / `DICT.en`）；页面内容来自 Supabase 的 `*_en` 字段（`title_en`、`summary_en`、`content_en`、`role_en`、`name_intl` 等）。
- 英文缺失时按字段回退中文，保证不会出现空白；要「全英文」，把对应 `*_en` 填完整即可。
- 后台的项目 / 履历 / 技能抽屉和基本信息页都有「中文 / English」页签，英文留空不会清空中文。
- 3 个手写案例页在英文模式下会自动跳到通用模板 `project.html?id=<slug>`，正文读 `content_en`；中文模式仍访问原静态页。
- 首次上线顺序：`schema.sql` → `english.sql` → `site-revamp-2026-12-03.sql` → `site-update-2026-12-07.sql`。`public_content()` 用 `to_jsonb` 整行返回，新增列无需改函数。
- 访问统计：公开页加载时调用 `track_view()` 计一次（同会话同页面不重复、本地预览与后台不计），后台概览的「今日访问」读 `view_stats()`（仅本人可调用）。表 `page_views` 无 RLS policy，匿名角色只能通过函数写入，不能直接查询。
- 已有数据若 `*_en` 为空，重跑 `english.sql` 会补英文种子；已填过的英文不会被覆盖。

---

## 八、备份与恢复

- **导出**：后台底部「导出备份 JSON」，得到包含 profile / projects / experiences / skills / certifications 的完整快照。
- **导入**：会**覆盖**数据库中上述四类集合（profile 为覆盖更新），执行前有二次确认。
- `data/content.json` 同时是离线回退数据；修改它需要重新部署，适合在没有后台环境时手工维护。

---

## 九、原始设计稿

`_1/`、`_2/`、`01_bi/`、`02_20_gmv_6.3/`、`03/` 保留为视觉基准与回滚参照：

| 设计稿 | 对应线上页面 |
| :--- | :--- |
| `_2/code.html` | `index.html` |
| `01_bi/code.html` | `project-01.html` |
| `02_20_gmv_6.3/code.html` | `project-02.html` |
| `03/code.html` | `project-03.html` |
| `_1/code.html` | `admin.html` |

设计规范见 `swiss_metric_editorial/DESIGN.md`（色板、字号阶梯、间距 token、组件形态）。
