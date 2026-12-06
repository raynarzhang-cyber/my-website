-- ============================================================
-- 站点更新（2026-12-07）
--   1) 今日访问统计：page_views 表 + track_view() + view_stats()
--   2) 三个项目案例的起止时间
--   3) 页脚数据说明改为中性表述（不再出现「数据集」「真实业务」）
-- 用法：Supabase 控制台 → SQL Editor → 整段粘贴 → Run
-- 幂等：可重复执行
-- 前置：已执行 schema.sql（依赖 is_owner()）
-- ============================================================

-- ---------- 1. 访问统计 ----------
create table if not exists public.page_views (
  day        date        not null,
  path       text        not null,
  views      bigint      not null default 0,
  updated_at timestamptz not null default now(),
  primary key (day, path)
);

comment on table public.page_views is '站点访问计数：按「上海时区的日期 + 页面路径」聚合';

alter table public.page_views enable row level security;
-- 不建立任何 policy，并收回匿名角色的表级权限：只能通过下面的函数读写
revoke all on public.page_views from anon, authenticated;

-- 访客上报一次浏览（匿名可调用）
create or replace function public.track_view(p_path text default '/')
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day  date := (now() at time zone 'Asia/Shanghai')::date;
  v_path text := coalesce(nullif(left(btrim(coalesce(p_path, '')), 120), ''), '/');
begin
  if v_path like '%admin.html%' then
    return;
  end if;

  insert into public.page_views (day, path, views)
  values (v_day, v_path, 1)
  on conflict (day, path) do update
    set views = public.page_views.views + 1,
        updated_at = now();
end;
$$;

comment on function public.track_view(text) is '记录一次页面浏览（按上海时区计入当天）';
revoke all on function public.track_view(text) from public;
grant execute on function public.track_view(text) to anon, authenticated;

-- 后台读取统计（仅站点本人）
create or replace function public.view_stats()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := (now() at time zone 'Asia/Shanghai')::date;
begin
  if not public.is_owner() then
    raise exception '仅站点本人可查看访问统计' using errcode = '42501';
  end if;

  return (
    select jsonb_build_object(
      'today',     coalesce(sum(views) filter (where day = v_today), 0),
      'yesterday', coalesce(sum(views) filter (where day = v_today - 1), 0),
      'last7',     coalesce(sum(views) filter (where day > v_today - 7), 0),
      'total',     coalesce(sum(views), 0),
      'top_paths', coalesce(
        (select jsonb_agg(t) from (
           select path, views
           from public.page_views
           where day = v_today
           order by views desc
           limit 5
         ) t),
        '[]'::jsonb
      )
    )
    from public.page_views
  );
end;
$$;

comment on function public.view_stats() is '返回今日 / 昨日 / 近 7 日 / 累计访问量（仅本人）';
revoke all on function public.view_stats() from public;
grant execute on function public.view_stats() to authenticated;

-- ---------- 2. 项目案例起止时间 ----------
update public.projects set
  timeframe  = '2026.06 - 2026.08',
  content    = jsonb_set(content,    '{meta,timeline}', '"2026.06 — 2026.08"', false),
  content_en = jsonb_set(content_en, '{meta,timeline}', '"2026.06 — 2026.08"', false),
  updated_at = now()
where slug = 'bi-dashboard';

update public.projects set
  timeframe  = '2026.04 - 2026.06',
  content    = jsonb_set(content,    '{meta,timeline}', '"2026.04 — 2026.06"', false),
  content_en = jsonb_set(content_en, '{meta,timeline}', '"2026.04 — 2026.06"', false),
  updated_at = now()
where slug = 'free-shipping-attribution';

update public.projects set
  timeframe  = '2026.01 - 2026.04',
  content    = jsonb_set(content,    '{meta,timeline}', '"2026.01 — 2026.04"', false),
  content_en = jsonb_set(content_en, '{meta,timeline}', '"2026.01 — 2026.04"', false),
  updated_at = now()
where slug = 'conversion-funnel';

-- ---------- 3. 页脚数据说明（中性表述） ----------
update public.profile set
  footer_note    = '数据说明：品牌名、商品名与合作方名称以通用名称代替；各项数值未作缩放、指数化或人为调整，分析框架与结论均可按原始口径复盘。',
  footer_note_en = 'Data note: brand, product and partner names are replaced with generic labels; figures are not scaled, indexed or otherwise adjusted, and every framework and conclusion can be re-derived from the original definitions.',
  updated_at     = now()
where id = 1;

-- ---------- 4. 自检（执行后看结果） ----------
select idx, slug, timeframe from public.projects order by idx;
select coalesce(sum(views), 0) as today_views
from public.page_views
where day = (now() at time zone 'Asia/Shanghai')::date;
