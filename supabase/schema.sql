-- 注：本文件是 v3 建站基线种子。内容后续已按最终简历修订，
--     新装请依次执行 schema.sql → english.sql → site-revamp-2026-12-03.sql → site-update-2026-12-07.sql。

-- ============================================================
-- 张晓斌个人网站 · Supabase 初始化脚本
-- 在 Supabase 控制台 → SQL Editor 中整段执行（可重复执行，幂等）
--
-- 执行后还需两步手工操作：
--   1) 把你的登录邮箱写入白名单：
--      insert into public.site_owner(email) values ('你的邮箱@example.com');
--   2) Authentication → Users → Add user，创建你自己的账号
--      （并到 Authentication → Providers → Email 关闭 "Allow new users to sign up"）
-- ============================================================

create extension if not exists "pgcrypto";

-- ------------------------------------------------------------
-- 0. 本人邮箱白名单：只有这里的邮箱能写入任何数据
-- ------------------------------------------------------------
create table if not exists public.site_owner (
  email      text primary key,
  created_at timestamptz not null default now()
);

alter table public.site_owner enable row level security;
-- 不建立任何 policy：仅 service_role / SQL Editor 可读写

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    auth.role() = 'authenticated'
    and exists (
      select 1
      from public.site_owner o
      where lower(o.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    ),
    false
  );
$$;

comment on function public.is_owner() is '当前会话是否为站点本人（按 site_owner 白名单判定）';

-- ------------------------------------------------------------
-- 1. 基本信息（单行表，id 恒为 1）
-- ------------------------------------------------------------
create table if not exists public.profile (
  id             int primary key default 1 check (id = 1),
  name           text not null default '',
  name_en        text default '',
  role           text default '',
  location       text default '',
  birthday       text default '',
  slogan         text default '',
  slogan_highlight text default '',
  availability   text default '',
  status_text    text default '随时可到岗',
  status_tone    text default 'emerald' check (status_tone in ('emerald', 'primary', 'neutral')),
  email          text default '',
  phone          text default '',
  wechat         text default '',
  avatar_path    text default '',
  avatar_updated_at timestamptz,
  hero_points    jsonb not null default '[]'::jsonb,  -- [{ "icon": "terminal", "text": "SQL & Python 核心建模" }]
  kpis           jsonb not null default '[]'::jsonb,  -- [{ "label": "KPI-01 / 指标收敛", "icon": "dashboard_customize", "value": "8", "caption": "…", "tone": "ink" }]
  education      jsonb not null default '{}'::jsonb,  -- { "school": "", "major": "", "period": "", "note": "" }
  cta            jsonb not null default '{}'::jsonb,  -- { "kicker": "", "title": "", "desc": "" }
  footer_note    text default '',
  resume_url     text default '',
  updated_at     timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 2. 项目案例
--    detail_type = 'static'   → 打开 static_file（手写的专属详情页）
--    detail_type = 'template' → 打开 project.html?id=<slug>，由 content 渲染
--    content 结构见文件末尾示例
-- ------------------------------------------------------------
create table if not exists public.projects (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique,
  idx          int  not null default 1,
  title        text not null default '',
  summary      text default '',
  tags         text[] not null default '{}',
  year         text default '',
  timeframe    text default '',
  outcome      text default '',
  detail_type  text not null default 'template' check (detail_type in ('static', 'template')),
  static_file  text default '',
  external_url text default '',
  content      jsonb not null default '{}'::jsonb,
  is_published boolean not null default true,
  sort_order   int not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists projects_sort_idx on public.projects (sort_order, idx);

-- ------------------------------------------------------------
-- 3. 工作经历
-- ------------------------------------------------------------
create table if not exists public.experiences (
  id          uuid primary key default gen_random_uuid(),
  company     text not null default '',
  role        text not null default '',
  period      text default '',   -- 展示用，如 2025.12 — 2026.08
  period_start date,
  period_end   date,
  description text default '',
  bullets     text[] not null default '{}',
  sort_order  int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists experiences_sort_idx on public.experiences (sort_order);

-- ------------------------------------------------------------
-- 4. 技能矩阵
-- ------------------------------------------------------------
create table if not exists public.skills (
  id          uuid primary key default gen_random_uuid(),
  category    text not null default '',  -- 取数 / DATA EXTRACT
  name        text not null default '',  -- SQL
  subtitle    text default '',           -- 多表关联 · 窗口函数
  description text default '',
  icon        text default 'database',
  sort_order  int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists skills_sort_idx on public.skills (sort_order);

-- ------------------------------------------------------------
-- 5. 证书 / 认证
-- ------------------------------------------------------------
create table if not exists public.certifications (
  id         uuid primary key default gen_random_uuid(),
  name       text not null default '',
  issuer     text default '',
  year       text default '',
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 6. updated_at 自动维护
-- ------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_profile_touch on public.profile;
create trigger trg_profile_touch before update on public.profile
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_projects_touch on public.projects;
create trigger trg_projects_touch before update on public.projects
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_experiences_touch on public.experiences;
create trigger trg_experiences_touch before update on public.experiences
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_skills_touch on public.skills;
create trigger trg_skills_touch before update on public.skills
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_certifications_touch on public.certifications;
create trigger trg_certifications_touch before update on public.certifications
  for each row execute function public.touch_updated_at();

-- ------------------------------------------------------------
-- 7. 行级权限：访客只读，本人可写
-- ------------------------------------------------------------
alter table public.profile        enable row level security;
alter table public.projects       enable row level security;
alter table public.experiences    enable row level security;
alter table public.skills         enable row level security;
alter table public.certifications enable row level security;

-- profile：公开可读，仅本人可写
drop policy if exists profile_read on public.profile;
create policy profile_read on public.profile
  for select to anon, authenticated using (true);

drop policy if exists profile_insert on public.profile;
create policy profile_insert on public.profile
  for insert to authenticated with check (public.is_owner());

drop policy if exists profile_update on public.profile;
create policy profile_update on public.profile
  for update to authenticated using (public.is_owner()) with check (public.is_owner());

-- projects：公开仅可见已发布，本人可见全部并可写
drop policy if exists projects_read_public on public.projects;
create policy projects_read_public on public.projects
  for select to anon using (is_published = true);

drop policy if exists projects_read_owner on public.projects;
create policy projects_read_owner on public.projects
  for select to authenticated using (is_published = true or public.is_owner());

drop policy if exists projects_insert on public.projects;
create policy projects_insert on public.projects
  for insert to authenticated with check (public.is_owner());

drop policy if exists projects_update on public.projects;
create policy projects_update on public.projects
  for update to authenticated using (public.is_owner()) with check (public.is_owner());

drop policy if exists projects_delete on public.projects;
create policy projects_delete on public.projects
  for delete to authenticated using (public.is_owner());

-- experiences / skills / certifications：同样的读写分离
drop policy if exists experiences_read on public.experiences;
create policy experiences_read on public.experiences
  for select to anon, authenticated using (true);
drop policy if exists experiences_insert on public.experiences;
create policy experiences_insert on public.experiences
  for insert to authenticated with check (public.is_owner());
drop policy if exists experiences_update on public.experiences;
create policy experiences_update on public.experiences
  for update to authenticated using (public.is_owner()) with check (public.is_owner());
drop policy if exists experiences_delete on public.experiences;
create policy experiences_delete on public.experiences
  for delete to authenticated using (public.is_owner());

drop policy if exists skills_read on public.skills;
create policy skills_read on public.skills
  for select to anon, authenticated using (true);
drop policy if exists skills_insert on public.skills;
create policy skills_insert on public.skills
  for insert to authenticated with check (public.is_owner());
drop policy if exists skills_update on public.skills;
create policy skills_update on public.skills
  for update to authenticated using (public.is_owner()) with check (public.is_owner());
drop policy if exists skills_delete on public.skills;
create policy skills_delete on public.skills
  for delete to authenticated using (public.is_owner());

drop policy if exists certifications_read on public.certifications;
create policy certifications_read on public.certifications
  for select to anon, authenticated using (true);
drop policy if exists certifications_insert on public.certifications;
create policy certifications_insert on public.certifications
  for insert to authenticated with check (public.is_owner());
drop policy if exists certifications_update on public.certifications;
create policy certifications_update on public.certifications
  for update to authenticated using (public.is_owner()) with check (public.is_owner());
drop policy if exists certifications_delete on public.certifications;
create policy certifications_delete on public.certifications
  for delete to authenticated using (public.is_owner());

-- 匿名角色无需 insert/update/delete 权限
revoke insert, update, delete on public.profile, public.projects, public.experiences,
  public.skills, public.certifications from anon;

-- ------------------------------------------------------------
-- 7.1 表级授权（必须显式声明）
--   Supabase 新项目不再自动把新表权限授予 anon / authenticated，
--   只写 RLS 策略而不写 GRANT 时，后台会报：
--     permission denied for table profile
--   RLS 负责「行」级别，GRANT 负责「表」级别，两者缺一不可。
--   本段幂等，可重复执行。
-- ------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on public.profile, public.projects, public.experiences,
  public.skills, public.certifications to anon, authenticated;
grant insert, update, delete on public.profile, public.projects, public.experiences,
  public.skills, public.certifications to authenticated;

-- ------------------------------------------------------------
-- 8. 公开内容聚合接口：一次往返取回整站数据
-- ------------------------------------------------------------
create or replace function public.public_content()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'profile', coalesce((select to_jsonb(p) from public.profile p where p.id = 1), '{}'::jsonb),
    'projects', coalesce((
      select jsonb_agg(to_jsonb(t) order by t.sort_order, t.idx)
      from (select * from public.projects where is_published = true) t
    ), '[]'::jsonb),
    'experiences', coalesce((
      select jsonb_agg(to_jsonb(t) order by t.sort_order)
      from (select * from public.experiences) t
    ), '[]'::jsonb),
    'skills', coalesce((
      select jsonb_agg(to_jsonb(t) order by t.sort_order)
      from (select * from public.skills) t
    ), '[]'::jsonb),
    'certifications', coalesce((
      select jsonb_agg(to_jsonb(t) order by t.sort_order)
      from (select * from public.certifications) t
    ), '[]'::jsonb),
    'generated_at', now()
  );
$$;

revoke all on function public.public_content() from public;
grant execute on function public.public_content() to anon, authenticated;

-- ------------------------------------------------------------
-- 9. 头像存储桶：公开读、仅本人写
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = true,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists avatars_public_read on storage.objects;
create policy avatars_public_read on storage.objects
  for select to anon, authenticated using (bucket_id = 'avatars');

drop policy if exists avatars_owner_insert on storage.objects;
create policy avatars_owner_insert on storage.objects
  for insert to authenticated with check (bucket_id = 'avatars' and public.is_owner());

drop policy if exists avatars_owner_update on storage.objects;
create policy avatars_owner_update on storage.objects
  for update to authenticated using (bucket_id = 'avatars' and public.is_owner())
  with check (bucket_id = 'avatars' and public.is_owner());

drop policy if exists avatars_owner_delete on storage.objects;
create policy avatars_owner_delete on storage.objects
  for delete to authenticated using (bucket_id = 'avatars' and public.is_owner());

-- ------------------------------------------------------------
-- 10. 种子数据（仅首次为空时写入，不覆盖你的修改）
-- ------------------------------------------------------------
insert into public.profile (id, name, name_en, role, location, birthday, slogan, slogan_highlight,
  availability, status_text, status_tone, email, phone, hero_points, kpis, education, cta, footer_note)
select 1, '张晓斌', 'ZXB', '电商数据分析师', '泉州', '2002.04',
  '我把电商指标拆到能直接下判断的程度：GMV 是怎么涨的、亏在谁身上、要多少复购才补得回来。',
  'GMV 是怎么涨的', 'AVAILABLE FOR HIRE (2026)', '随时可到岗', 'emerald',
  '168334324@qq.com', '181 6093 1321',
  '[{"icon":"terminal","text":"SQL & Python 核心建模"},{"icon":"monitoring","text":"全链路 BI 看板治理"},{"icon":"troubleshoot","text":"深度归因与决策输出"}]'::jsonb,
  '[{"label":"KPI-01 / 指标收敛","icon":"dashboard_customize","value":"8","caption":"核心指标口径统一在一块看板，消除跨部门 25% 统计歧义","tone":"ink"},{"label":"KPI-02 / 分析阵列","icon":"view_kanban","value":"7","caption":"分析模块下钻结构：从亏损态势、回本门槛到决策落地清单","tone":"ink"},{"label":"KPI-03 / 转化断崖","icon":"filter_alt","value":"13.3%","caption":"产品页→支付页的转化断崖，四段漏斗中最低的一段","tone":"primary"},{"label":"KPI-04 / 样本与链路","icon":"dataset","value":"90,400","caption":"用户样本 + 5 张页面级行为表，覆盖首页到支付完成页","tone":"ink"}]'::jsonb,
  '{"school":"泉州职业技术大学","major":"软件工程（本科）","period":"2020.09 — 2024.06","note":"可远程 / 可到岗"}'::jsonb,
  '{"kicker":"BUSINESS CONVERSATION / 2026 INQUIRY","title":"你手上也有一组「说不清为什么」的数字？","desc":"无论是投放 ROI 倒挂、AOV 虚假上升，还是高流失率的漏斗归因，欢迎直接发邮件或电话交流，我们用数据与逻辑解决它。"}'::jsonb,
  '数据规范与保密说明：本作品集所呈现项目指标均经过脱敏与指数化标准化转换处理（Desensitized & Scaled Data），用以客观展示分析框架、归因模型及业务推导逻辑。'
where not exists (select 1 from public.profile);

insert into public.projects (slug, idx, title, summary, tags, year, timeframe, detail_type, static_file, external_url, sort_order)
select * from (values
  ('bi-dashboard', 1, '电商投放经营 BI 看板维护与指标口径治理',
   '把「这个渠道是不是在亏」拆成 8 个可监控指标、7 个可下钻模块，让投放、运营、财务第一次用同一套口径说话。',
   array['口径治理','指标体系','BI 看板'], '2026', '2025.12 - 2026.08', 'static', 'project-01.html', 'https://bi-kanban.netlify.app', 1),
  ('free-shipping-attribution', 2, '免邮政策归因分析：订单 -20% 与 GMV +6.3% 的结构分解',
   '门槛从 $10 提到 $15，订单 -20%、GMV +6.3%。用购物篮集合关系分组，证明订单降幅 100% 来自「订单合并」，而非需求下滑。',
   array['归因分析','恒等拆解','AOV 陷阱','集合论建模'], '2025', '', 'static', 'project-02.html', '', 2),
  ('rfm-churn-prediction', 3, '电商下单转化率分析与预测建模',
   '90,400 名用户与 5 张页面级行为表，把下单转化拆成四段漏斗，锁定产品页→支付页 13.3% 的断崖，再用可解释的分类模型排出优化优先级。',
   array['漏斗分析','维度下钻','特征工程','分类模型'], '2026', '2025.12 - 2026.08', 'static', 'project-03.html', '', 3)
) as seed(slug, idx, title, summary, tags, year, timeframe, detail_type, static_file, external_url, sort_order)
where not exists (select 1 from public.projects);

insert into public.experiences (company, role, period, description, sort_order)
select * from (values
  ('厦门臻药网络科技有限公司', '数据分析师', '2025.12 — 2026.08',
   '维护电商投放经营 BI 看板，覆盖 8 项核心指标与 7 个分析模块；统一客单价口径（替换约 25% 不符的旧口径），建立异常数据标注与排除规则；量化「战略性亏损」判定逻辑，输出加量、止损、退款治理的优先排序。', 1),
  ('海济屹（厦门）科技有限公司', '运营专员', '2025.10 — 2025.12',
   '用数据跟踪追踪活动参与度与用户转化，输出 15+ 份结构化复盘报告，推动活动 ROI 提升 25%；策划 100+ 条推广素材，覆盖官网、小红书、抖音等渠道。', 2),
  ('厦门蓉尚时代有限公司', 'Unity 游戏开发', '2025.03 — 2025.10',
   '主导游戏核心模块开发，完成 10+ 功能模块的编码与联调；优化场景资源与代码结构，帧率稳定 60FPS 以上；输出 2 份模块开发规范，缩短同类开发周期约 20%。', 3),
  ('福建源之宇宙科技有限公司', 'Unity 游戏开发', '2024.03 — 2025.03',
   '完成角色技能、关卡机制等 8+ 功能的编码与调试；优化资源加载与 shader，使中低端机型帧率提升 20%；参与 4 次版本迭代，测试通过率提升至 92%。', 4)
) as seed(company, role, period, description, sort_order)
where not exists (select 1 from public.experiences);

insert into public.skills (category, name, subtitle, description, icon, sort_order)
select * from (values
  ('取数 / DATA EXTRACT', 'SQL', '多表关联 · 窗口函数 · 千万级数据处理',
   '熟练构建复杂业务报表底表、处理千万级电商交易日志与多端联表去重校验。', 'database', 1),
  ('分析 / ALGORITHMS', 'Python', 'Pandas · NumPy · Matplotlib · Scikit-learn',
   '掌握清洗、特征工程、逻辑回归、决策树、随机森林及特征重要性归因解释。', 'data_object', 2),
  ('BI / VISUALIZATION', 'Power BI', '交互式报表搭建 · 指标口径治理与维护',
   '具备 BI 看板标定、模块设计到维护的完整经验；熟练配合云端轻量数据库部署。', 'analytics', 3),
  ('方法 / METHODOLOGIES', 'RFM 分层 · 漏斗分析', '归因恒等拆解 · 结构分解 · A/B 测试',
   '建立科学替代解释排除流程，杜绝常见 AOV 陷阱，将指标变化落到可落地动作。', 'schema', 4)
) as seed(category, name, subtitle, description, icon, sort_order)
where not exists (select 1 from public.skills);

-- ============================================================
-- 附：projects.content（detail_type = 'template' 时）结构约定
-- {
--   "meta": { "timeline": "2026.01 — 2026.06", "role": "…", "stack": "…", "link": "https://…" },
--   "badges": ["样本 12 万", "转化 +3.1%"],
--   "summary_lead": "一句话结论…",
--   "sections": [
--     { "id": "context", "kicker": "01 / CONTEXT", "title": "项目背景",
--       "html": "<p>…</p>",
--       "points": [ { "label": "QUESTION 01", "text": "…" } ],
--       "metrics": [ { "label": "样本量", "value": "12万", "caption": "…" } ] }
--   ]
-- }
-- ============================================================
