-- 注：本文件是 v3 建站基线种子。内容后续已按最终简历修订，
--     新装请依次执行 schema.sql → english.sql → site-revamp-2026-12-03.sql → site-update-2026-12-07.sql。

-- ============================================================
-- 英文内容迁移（可重复执行，幂等）
--   1) 为内容表补充 *_en 列
--   2) 用英文种子回填空列，不覆盖你已经填过的英文
--   3) 把首页顶部「招聘状态」规范为中文（仅当仍是旧英文值时）
-- 执行位置：Supabase → SQL Editor 整段粘贴运行
-- ============================================================

-- ---------- 1. 加列 ----------
alter table public.profile        add column if not exists name_intl text default '';
alter table public.profile        add column if not exists role_en text default '';
alter table public.profile        add column if not exists location_en text default '';
alter table public.profile        add column if not exists slogan_en text default '';
alter table public.profile        add column if not exists slogan_highlight_en text default '';
alter table public.profile        add column if not exists availability_en text default '';
alter table public.profile        add column if not exists status_text_en text default '';
alter table public.profile        add column if not exists hero_points_en jsonb not null default '[]'::jsonb;
alter table public.profile        add column if not exists kpis_en jsonb not null default '[]'::jsonb;
alter table public.profile        add column if not exists education_en jsonb not null default '{}'::jsonb;
alter table public.profile        add column if not exists cta_en jsonb not null default '{}'::jsonb;
alter table public.profile        add column if not exists footer_note_en text default '';
alter table public.projects       add column if not exists title_en text default '';
alter table public.projects       add column if not exists summary_en text default '';
alter table public.projects       add column if not exists tags_en text[] not null default '{}';
alter table public.projects       add column if not exists outcome_en text default '';
alter table public.projects       add column if not exists content_en jsonb not null default '{}'::jsonb;
alter table public.experiences    add column if not exists company_en text default '';
alter table public.experiences    add column if not exists role_en text default '';
alter table public.experiences    add column if not exists description_en text default '';
alter table public.experiences    add column if not exists bullets_en text[] not null default '{}';
alter table public.skills         add column if not exists category_en text default '';
alter table public.skills         add column if not exists name_en text default '';
alter table public.skills         add column if not exists subtitle_en text default '';
alter table public.skills         add column if not exists description_en text default '';
alter table public.certifications add column if not exists name_en text default '';
alter table public.certifications add column if not exists issuer_en text default '';

-- ---------- 2. 基本信息 ----------
update public.profile set
  name_intl           = coalesce(nullif(name_intl,''), 'Zhang Xiaobin'),
  role_en             = coalesce(nullif(role_en,''), 'E-commerce Data Analyst'),
  location_en         = coalesce(nullif(location_en,''), 'Quanzhou, China'),
  slogan_en           = coalesce(nullif(slogan_en,''), 'I break e-commerce metrics down to where they drive a decision: how GMV actually grew, who is losing money, and how much repeat purchase it takes to earn it back.'),
  slogan_highlight_en = coalesce(nullif(slogan_highlight_en,''), 'how GMV actually grew'),
  availability_en     = coalesce(nullif(availability_en,''), 'AVAILABLE FOR HIRE (2026)'),
  status_text_en      = coalesce(nullif(status_text_en,''), 'Open to work'),
  hero_points_en      = case when hero_points_en is null or hero_points_en = '[]'::jsonb then $json$[{"icon": "terminal", "text": "SQL & Python core modeling"}, {"icon": "monitoring", "text": "End-to-end BI governance"}, {"icon": "troubleshoot", "text": "Deep attribution & decision output"}]$json$::jsonb else hero_points_en end,
  kpis_en             = case when kpis_en is null or kpis_en = '[]'::jsonb then $json$[{"label": "KPI-01 / Metric alignment", "icon": "dashboard_customize", "value": "8", "caption": "Core metric definitions unified on one dashboard, removing 25% of cross-team statistical ambiguity", "tone": "ink"}, {"label": "KPI-02 / Analysis modules", "icon": "view_kanban", "value": "7", "caption": "Drill-down structure from loss posture and payback threshold to a decision-ready action list", "tone": "ink"}, {"label": "KPI-03 / Pareto skew", "icon": "pie_chart", "value": "60%", "caption": "60% of cumulative GMV comes from the top 15% repeat buyers, enabling precise segmentation", "tone": "primary"}, {"label": "KPI-04 / Sample throughput", "icon": "dataset", "value": "100K+", "caption": "Fine-grained transaction detail per analysis, supporting cross-source attribution checks", "tone": "ink"}]$json$::jsonb else kpis_en end,
  education_en        = case when education_en is null or education_en = '{}'::jsonb then $json${"school": "Quanzhou Vocational and Technical University", "major": "Software Engineering (B.Eng.)", "period": "2020.09 — 2024.06", "note": "Remote / on-site"}$json$::jsonb else education_en end,
  cta_en              = case when cta_en is null or cta_en = '{}'::jsonb then $json${"kicker": "BUSINESS CONVERSATION / 2026 INQUIRY", "title": "Do you also have a set of numbers nobody can explain?", "desc": "Whether it is inverted ad ROI, a fake AOV increase, or funnel attribution for high churn, email or call me — we will solve it with data and logic."}$json$::jsonb else cta_en end,
  footer_note_en      = coalesce(nullif(footer_note_en,''), 'Data note: all project metrics in this portfolio have been desensitized and index-normalized (Desensitized & Scaled Data) to demonstrate the analytical framework, attribution models and business reasoning objectively.')
where id = 1;

-- 顶部招聘状态：旧值仍是英文时改为中文；已自定义则不动
update public.profile set availability = '2026 可到岗'
where id = 1 and availability = 'AVAILABLE FOR HIRE (2026)';

-- ---------- 3. 项目 ----------
update public.projects set
  title_en   = coalesce(nullif(title_en,''), 'E-commerce Ad Operations BI Dashboard & Metric Governance'),
  summary_en = coalesce(nullif(summary_en,''), 'Turning “is this channel losing money?” into 8 monitorable metrics and 7 drill-down modules, so ads, operations and finance finally speak the same language.'),
  tags_en    = case when tags_en is null or cardinality(tags_en) = 0 then array['Metric governance','Metric system','BI dashboard']::text[] else tags_en end,
  outcome_en = coalesce(nullif(outcome_en,''), 'Ad budget allocation decisions 40% faster'),
  content_en = case when content_en is null or content_en = '{}'::jsonb then $json${"preview": {"cards": [{"icon": "psychology", "label": "The business problem", "text": "For multi-category ad spend, front-end delivery and P&L never reconciled. AOV definitions drifted by 25% across teams. Some “paper losses” were actually high-repeat products, so nobody could agree on scaling up or cutting spend."}, {"icon": "account_tree", "label": "Governance & architecture", "text": "Unified AOV as actual GMV ÷ orders and covered 8 core metrics (ROI, first-order gap, refund rate and more). Built a gross-margin sensitivity model (50% default) that outputs a prioritized execution schedule."}, {"icon": "task_alt", "label": "Business value", "tone": "accent", "text": "The dashboard became the weekly operating review baseline. Three strategic-loss categories with very high repeat purchase were identified, budget allocation decisions became 40% faster, and teams finally shared one data-driven view."}], "insight": {"icon": "lightbulb", "title": "Decision rule:", "text": "“Strategic loss” is quantified explicitly — even when actual ROI sits below 1.00, a category stays on the “allowed to scale” list if the first-order gap can be recovered through net margin within a controlled repeat-purchase window."}}, "meta": {"timeline": "2025.12 — 2026.08", "role": "Dashboard owner: metric definition / module build", "stack": "SQL · Power BI · Excel", "link": "https://bi-kanban.netlify.app"}, "badges": ["8 core metrics", "7 drill-down modules", "25% ambiguity removed"], "summary_lead": "Most “unprofitable” channels were not losing money — their AOV definition was simply wrong.", "sections": [{"id": "context", "kicker": "01 / CONTEXT", "title": "Why the numbers never agreed", "html": "<p>Ad spend was managed by category, but front-end delivery data and the P&amp;L used different AOV formulas. Roughly <strong>25% of the reported gap</strong> came from definition drift rather than real performance.</p><p>As a result, the weekly review could not decide whether to scale, hold or cut a channel.</p>", "points": [{"label": "QUESTION 01", "text": "How much are we actually losing, in absolute terms and marginal exposure?"}, {"label": "QUESTION 02", "text": "Who is losing it — specific SKUs or channel subsidies?"}, {"label": "QUESTION 03", "text": "How much repeat purchase is needed to earn it back?"}]}, {"id": "method", "kicker": "02 / METHOD", "title": "One definition, eight metrics, seven modules", "html": "<p>Rebuilt the metric layer around <strong>AOV = actual GMV ÷ orders</strong>, then standardized 8 core metrics and 7 drill-down modules. A gross-margin sensitivity model (50% default) translates first-order gaps into a payback period.</p><ul><li>Loss posture and marginal exposure</li><li>Payback threshold by category and channel</li><li>Prioritized action list: scale, stop, or refund governance</li></ul>", "metrics": [{"label": "Core metrics", "value": "8", "caption": "Unified definitions across teams"}, {"label": "Drill-down modules", "value": "7", "caption": "From loss posture to decisions"}, {"label": "Ambiguity removed", "value": "25%", "caption": "Cross-team statistical drift"}]}, {"id": "result", "kicker": "03 / RESULT", "title": "From reporting to a decision baseline", "html": "<p>The dashboard replaced ad-hoc spreadsheets in the weekly operating review. Three categories that looked unprofitable were proven to be <strong>strategic-loss bets with strong repeat purchase</strong>, and were kept on the scaling list with a controlled payback window.</p><p>Budget allocation decisions became <strong>40% faster</strong>, and ads, operations and finance now argue about strategy instead of definitions.</p>"}]}$json$::jsonb else content_en end
where slug = 'bi-dashboard';

update public.projects set
  title_en   = coalesce(nullif(title_en,''), 'Free-Shipping Attribution: Decomposing -20% Orders and +6.3% GMV'),
  summary_en = coalesce(nullif(summary_en,''), 'Raising the free-shipping threshold from $10 to $15 cut orders by 20% while GMV rose 6.3%. Basket-set grouping proved the drop came entirely from order consolidation, not falling demand.'),
  tags_en    = case when tags_en is null or cardinality(tags_en) = 0 then array['Attribution','Identity decomposition','AOV trap','Set-theory modeling']::text[] else tags_en end,
  outcome_en = coalesce(nullif(outcome_en,''), 'Proved the order drop came from basket consolidation, not buyer churn'),
  content_en = case when content_en is null or content_en = '{}'::jsonb then $json${"preview": {"cards": [{"icon": "warning", "label": "The classic AOV trap", "text": "AOV rose 32.9%, but 81% of that came purely from the denominator collapsing (fewer orders). Only 19% reflected healthy absolute GMV growth. Reading AOV alone would have badly misjudged the business."}, {"icon": "device_hub", "label": "Basket-set decomposition", "text": "Instead of grouping customers by raw GMV change, we grouped them by the overlap between the item sets they bought before and after the price change: consolidation (200 buyers), strict superset, abandoned, and new."}, {"icon": "verified", "label": "Conclusion & actions", "tone": "accent", "text": "The order drop was caused by basket consolidation, not buyer churn. We recommended targeted consolidation coupons for the low-AOV abandoners, protecting high-AOV margin while restoring long-tail order activity."}]}, "meta": {"timeline": "2025", "role": "Attribution owner: hypothesis design / set modeling", "stack": "SQL · Python (Pandas)", "link": ""}, "badges": ["Orders -20%", "GMV +6.3%", "200 consolidation buyers"], "summary_lead": "A higher AOV looked like growth. In fact it was the denominator shrinking.", "sections": [{"id": "context", "kicker": "01 / CONTEXT", "title": "A policy change that looked like a collapse", "html": "<p>The free-shipping threshold moved from <strong>$10 to $15</strong>. Orders fell <strong>20%</strong> while GMV rose <strong>6.3%</strong>. AOV jumped 32.9%, which stakeholders read as strong growth.</p>", "points": [{"label": "SIGNAL 01", "text": "Orders down 20% — demand loss or basket merging?"}, {"label": "SIGNAL 02", "text": "GMV up 6.3% while order count falls"}, {"label": "SIGNAL 03", "text": "AOV up 32.9%, with 81% explained by the denominator"}]}, {"id": "method", "kicker": "02 / METHOD", "title": "Group by what people bought, not by how much", "html": "<p>We discarded the usual “GMV change per customer” grouping and compared each customer's <strong>purchased item set</strong> before and after the change:</p><ul><li><strong>Consolidation:</strong> the same items, merged into fewer orders (200 buyers)</li><li><strong>Strict superset:</strong> bought more items after the change</li><li><strong>Abandoned:</strong> stopped buying below the new threshold</li><li><strong>New:</strong> first purchase after the change</li></ul>", "metrics": [{"label": "Threshold", "value": "$10→$15", "caption": "Free-shipping policy change"}, {"label": "Orders", "value": "-20%", "caption": "Absolute order count"}, {"label": "GMV", "value": "+6.3%", "caption": "Gross merchandise value"}, {"label": "Consolidation group", "value": "200", "caption": "Buyers who merged baskets"}]}, {"id": "result", "kicker": "03 / RESULT", "title": "100% of the drop came from consolidation", "html": "<p>The decomposition showed the order decline was <strong>entirely explained by basket consolidation</strong>, not by buyers leaving. Platform GMV stayed healthy and margin improved.</p><p>Recommended action: send consolidation coupons only to the low-AOV abandoned segment, so high-AOV margin is protected while long-tail activity recovers.</p>"}]}$json$::jsonb else content_en end
where slug = 'free-shipping-attribution';

update public.projects set
  title_en   = coalesce(nullif(title_en,''), 'E-commerce Checkout Conversion Analysis & Prediction Modeling'),
  summary_en = coalesce(nullif(summary_en,''), '90,400 users and five page-level behavior tables: a four-step checkout funnel pinned the 13.3% product-to-payment cliff, then an interpretable classifier ranked the fixes.'),
  tags_en    = case when tags_en is null or cardinality(tags_en) = 0 then array['Funnel analysis', 'Segment drill-down', 'Feature engineering', 'Classification model']::text[] else tags_en end,
  outcome_en = coalesce(nullif(outcome_en,''), 'Tuned random forest reached the best F1 of 0.622 across three models'),
  content_en = case when content_en is null or content_en = '{}'::jsonb then $json${"preview":{"cards":[{"icon":"filter_alt","label":"Four-step funnel","text":"Home → list 73.4%, list → product 68.1%, product → payment 13.3%, payment → completion 33.1%. The cliff sits squarely between product and payment."},{"icon":"tune","label":"Missing values & outliers","text":"Missing source, operative_system and device fields were inferred from field-to-field regularities; age and total_pages_visited outliers were kept on business judgement rather than boxplot deletion."},{"icon":"model_training","label":"Modeling at a 2% positive rate","tone":"accent","text":"Logistic regression, decision tree and random forest were compared and tuned. The random forest reached precision 0.760 / recall 0.526 / F1 0.622, with total_pages_visited at roughly 0.78 importance."}]},"meta":{"timeline":"2025.12 — 2026.08","role":"Data cleaning & feature engineering, funnel drill-down, model tuning and explanation","stack":"Python · Pandas · NumPy · Scikit-learn · Matplotlib","link":""},"badges":["90,400 users","5 page-level tables","13.3% product → payment","RF P 0.760 · R 0.526 · F1 0.622"],"summary_lead":"A four-step funnel replaced “conversion is low” with “this exact step is the cliff, for this exact segment”.","sections":[{"id":"context","kicker":"01 / CONTEXT","title":"Where the conversion was actually lost","html":"<p>An international e-commerce business (app + web) knew its checkout conversion was low, but not which page to fix first. The data covered <strong>90,400 users</strong> and five page-level behavior tables: home, list, product, payment and payment completion.</p>","points":[{"label":"LEAK 01","text":"Product → payment converts at 13.3%, the steepest drop"},{"label":"LEAK 02","text":"Payment → completion is 35.6% on desktop but 31.2% on mobile"},{"label":"LEAK 03","text":"China converts 27.4% on the same step, well below the average"}]},{"id":"method","kicker":"02 / METHOD","title":"Clean, drill down, then model","html":"<p>Missing fields were filled by inference from related fields, and outliers kept on business judgement — deleting heavy browsers from boxplots would have removed the very signal we needed. A four-step funnel then isolated the cliff, and a classifier compared logistic regression, decision tree and random forest under a 2% positive rate.</p><ul><li>Continuous features standardized, categorical features One-Hot / Label encoded</li><li>Grid search and random search for tuning</li><li>Feature importance and partial dependence to explain the model</li></ul>","metrics":[{"label":"Users","value":"90,400","caption":"Five page-level behavior tables"},{"label":"Product → payment","value":"13.3%","caption":"Steepest funnel drop"},{"label":"Random forest F1","value":"0.622","caption":"Precision 0.760 / recall 0.526"},{"label":"Top feature","value":"0.78","caption":"total_pages_visited importance"}]},{"id":"result","kicker":"03 / RESULT","title":"Three actions with a way to verify each","html":"<p><strong>1. Product page:</strong> information completeness, shipping and payment options come first — 13.3% says the decision breaks before checkout.<br/><strong>2. Mobile checkout:</strong> completion trails desktop by about 4pp, so payment flow and page performance are the first lever.<br/><strong>3. Win-back &amp; China:</strong> re-target deep-browse non-buyers, and investigate China's payment step separately (27.4%) instead of copying other markets' conclusions.</p>"}]}$json$::jsonb else content_en end
where slug = 'rfm-churn-prediction';

-- ---------- 4. 工作履历 ----------
update public.experiences set
  company_en     = coalesce(nullif(company_en,''), 'Xiamen Zhenyao Network Technology Co., Ltd.'),
  role_en        = coalesce(nullif(role_en,''), 'Data Analyst'),
  description_en = coalesce(nullif(description_en,''), 'Maintained the e-commerce ad operations BI dashboard covering 8 core metrics and 7 analysis modules; unified the AOV definition (replacing roughly 25% of inconsistent legacy logic); built anomaly tagging and exclusion rules; quantified the “strategic loss” rule and produced a prioritized list for scaling, stopping and refund governance.'),
  bullets_en     = case when bullets_en is null or cardinality(bullets_en) = 0 then array[]::text[] else bullets_en end
where company = '厦门臻药网络科技有限公司';

update public.experiences set
  company_en     = coalesce(nullif(company_en,''), 'Haijiyi (Xiamen) Technology Co., Ltd.'),
  role_en        = coalesce(nullif(role_en,''), 'Operations Specialist'),
  description_en = coalesce(nullif(description_en,''), 'Tracked campaign participation and conversion with data, delivered 15+ structured retrospectives, and lifted campaign ROI by 25%; planned 100+ promotional assets across the website, Xiaohongshu and Douyin.'),
  bullets_en     = case when bullets_en is null or cardinality(bullets_en) = 0 then array[]::text[] else bullets_en end
where company = '海济屹（厦门）科技有限公司';

update public.experiences set
  company_en     = coalesce(nullif(company_en,''), 'Xiamen Rongshang Times Co., Ltd.'),
  role_en        = coalesce(nullif(role_en,''), 'Unity Game Developer'),
  description_en = coalesce(nullif(description_en,''), 'Led core game module development and delivered 10+ features from coding to integration; optimized scene assets and code structure to hold 60FPS+; wrote 2 module development standards that cut similar work by about 20%.'),
  bullets_en     = case when bullets_en is null or cardinality(bullets_en) = 0 then array[]::text[] else bullets_en end
where company = '厦门蓉尚时代有限公司';

update public.experiences set
  company_en     = coalesce(nullif(company_en,''), 'Fujian Yuanzhi Universe Technology Co., Ltd.'),
  role_en        = coalesce(nullif(role_en,''), 'Unity Game Developer'),
  description_en = coalesce(nullif(description_en,''), 'Implemented and debugged 8+ features including character skills and level mechanics; optimized asset loading and shaders to raise frame rate by 20% on mid- and low-end devices; contributed to 4 release cycles and lifted test pass rate to 92%.'),
  bullets_en     = case when bullets_en is null or cardinality(bullets_en) = 0 then array[]::text[] else bullets_en end
where company = '福建源之宇宙科技有限公司';

-- ---------- 5. 技能 ----------
update public.skills set
  category_en    = coalesce(nullif(category_en,''), 'Data Extraction'),
  name_en        = coalesce(nullif(name_en,''), 'SQL'),
  subtitle_en    = coalesce(nullif(subtitle_en,''), 'Joins · Window functions · 10M+ row processing'),
  description_en = coalesce(nullif(description_en,''), 'Builds complex reporting base tables, processes tens of millions of e-commerce transaction logs, and validates cross-source joins with de-duplication.')
where name = 'SQL';

update public.skills set
  category_en    = coalesce(nullif(category_en,''), 'Analytics'),
  name_en        = coalesce(nullif(name_en,''), 'Python'),
  subtitle_en    = coalesce(nullif(subtitle_en,''), 'Pandas · NumPy · Matplotlib · Scikit-learn'),
  description_en = coalesce(nullif(description_en,''), 'Handles cleaning, feature engineering, logistic regression, decision trees, random forests and feature-importance explanations.')
where name = 'Python';

update public.skills set
  category_en    = coalesce(nullif(category_en,''), 'BI & Visualization'),
  name_en        = coalesce(nullif(name_en,''), 'Power BI'),
  subtitle_en    = coalesce(nullif(subtitle_en,''), 'Interactive reporting · Metric governance'),
  description_en = coalesce(nullif(description_en,''), 'Full-cycle experience from dashboard scoping and module design to maintenance, paired with lightweight cloud database deployment.')
where name = 'Power BI';

update public.skills set
  category_en    = coalesce(nullif(category_en,''), 'Methodologies'),
  name_en        = coalesce(nullif(name_en,''), 'RFM segmentation · Funnel analysis'),
  subtitle_en    = coalesce(nullif(subtitle_en,''), 'Identity decomposition · Structural decomposition · A/B testing'),
  description_en = coalesce(nullif(description_en,''), 'Runs a rigorous alternative-explanation elimination process, avoids common AOV traps, and converts metric movements into concrete actions.')
where name = 'RFM 分层 · 漏斗分析';

-- 完成后回后台「基本信息」会出现 English 页签；
-- 若页签保存报 column ... does not exist，说明本脚本未执行成功。
