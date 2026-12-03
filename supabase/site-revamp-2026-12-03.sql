-- ============================================================
-- 站点内容对齐最终简历（2026-12-03 定稿版）
-- 用法：Supabase 控制台 → SQL Editor → 整段粘贴 → Run
-- 幂等：按 id / slug / 公司名定位，可重复执行
-- 前置：已执行 schema.sql 与 english.sql（存在 *_en 列）
-- 注意：会删除「海济屹」「厦门蓉尚时代」两段经历，并整体改两张技能卡
-- ============================================================

-- ---------- 1. 基本信息 ----------
update public.profile set
  location        = '厦门',
  location_en     = 'Xiamen, China',
  availability    = '可即时到岗',
  availability_en = 'AVAILABLE IMMEDIATELY',
  status_text     = '可即时到岗',
  status_text_en  = 'Available immediately',
  kpis            = $json$[{"label":"KPI-01 / 投放盘面","icon":"payments","value":"8,223 万","caption":"13 个月投放消耗（21 商品 × 12 渠道）","tone":"ink"},{"label":"KPI-02 / 缺口差额","icon":"compare_arrows","value":"17 元/单","caption":"天猫与京东每单缺口差，撤淘系的判断依据","tone":"ink"},{"label":"KPI-03 / 少亏金额","icon":"savings","value":"约 40 万","caption":"5-7 月 23,754 单折算少亏","tone":"primary"},{"label":"KPI-04 / 建议采纳","icon":"task_alt","value":"8 / 10","caption":"决策建议进入每周投放评审执行","tone":"ink"}]$json$::jsonb,
  kpis_en         = $json$[{"label":"KPI-01 / Ad spend under management","icon":"payments","value":"82.23M","caption":"CNY ad spend over 13 months (21 SKUs × 12 channels)","tone":"ink"},{"label":"KPI-02 / Gap per order","icon":"compare_arrows","value":"17 CNY","caption":"Per-order gap between Tmall and JD, the basis for pulling out of Taobao","tone":"ink"},{"label":"KPI-03 / Loss avoided","icon":"savings","value":"~400K","caption":"CNY, on 23,754 orders from May to July","tone":"primary"},{"label":"KPI-04 / Recommendations adopted","icon":"task_alt","value":"8 / 10","caption":"Entered the weekly ad review for execution","tone":"ink"}]$json$::jsonb,
  footer_note     = '数据说明：涉及真实业务的数据已隐去品牌名、商品名与合作方名称；所有数值取自原始报表或原始数据集，未作缩放、指数化或人为调整。分析框架与结论均可按原始口径复盘。',
  footer_note_en  = 'Data note: brand, product and partner names have been anonymized. All figures are taken from the original reports or raw datasets with no scaling, indexation or manual adjustment. Every framework and conclusion can be re-derived from the original definitions.',
  resume_url      = '/resume.pdf',
  updated_at      = now()
where id = 1;

-- ---------- 2. 工作经历：留 2 段 ----------
update public.experiences set
  role           = '数据分析师',
  role_en        = 'Data Analyst',
  period         = '2025.12 — 2026.08',
  description    = '医药电商投放分析：从指标定义、看板搭建到加量 / 止损决策的端到端交付。',
  description_en = 'E-commerce ad operations: end-to-end delivery from metric definition and dashboard build to scale / stop decisions.',
  bullets        = array['问题定义与看板搭建：接手时报表只能回答「是否亏损」，据此搭 8 项 KPI、7 个模块经营看板，覆盖 13 个月、8,223 万元消耗、21 个商品、12 个渠道。', '口径统一：客单价改为「实际 GMV ÷ 订单数」（与原列差约 25%）；ROI 按 SUM(实际 GMV)/SUM(消耗) 重算，消除 20 个百分点以上的大盘偏差。', '决策输出：据每单 17 元缺口差提出撤淘系（5-7 月 23,754 单折算少亏约 40 万元）；立效健肾片放量 20.9 倍至 460 万元，退款率 9.2% 降至 6.1%。']::text[],
  bullets_en     = array['Defined and built 8 KPIs and 7 modules covering 13 months, 82.23M CNY of ad spend, 21 SKUs and 12 channels.', 'Redefined AOV as actual GMV ÷ orders (about 25% off the legacy column); recomputed ROI as SUM(actual GMV)/SUM(spend), removing a 20+ percentage-point gap.', 'Used the 17 CNY per-order gap to recommend exiting Taobao (adopted, about 400K CNY of loss avoided on 23,754 orders); scaled one SKU 20.9× to 4.6M CNY while refund rate fell from 9.2% to 6.1%.']::text[],
  sort_order     = 1
where company = '厦门臻药网络科技有限公司';

delete from public.experiences
where company in ('海济屹（厦门）科技有限公司', '厦门蓉尚时代有限公司');

update public.experiences set
  period         = '2024.03 — 2025.10',
  description    = '完成角色技能、关卡机制等 8 个以上模块的编码与调试；优化资源加载与 shader，中低端机型帧率提升 20%，参与 4 次版本迭代；2025 年底转向数据分析方向。',
  description_en = 'Implemented and debugged 8+ modules including character skills and level mechanics; optimized asset loading and shaders to raise frame rate by 20% on mid- and low-end devices; contributed to 4 release cycles and moved into data analysis at the end of 2025.',
  bullets        = array[]::text[],
  bullets_en     = array[]::text[],
  sort_order     = 2
where company = '福建源之宇宙科技有限公司';

-- ---------- 3. 技能 ----------
update public.skills set
  subtitle       = '多表关联 · 窗口函数 · 口径对齐与去重校验',
  subtitle_en    = 'Joins · Window functions · Definition alignment & de-duplication',
  description    = '独立构建投放报表底表，处理多平台账期错位、退款回溯导致的重复与口径冲突。',
  description_en = 'Builds ad-reporting base tables independently, handling platform billing lag, refund back-dating, duplicates and definition conflicts.',
  sort_order     = 1
where name = 'SQL';

update public.skills set
  category       = '工具 / TOOLS',
  category_en    = 'Tools',
  name           = 'Excel',
  name_en        = 'Excel',
  subtitle       = '数据透视 · 公式与函数 · 报表底表整理',
  subtitle_en    = 'Pivot tables · Formulas · Reporting base tables',
  description    = '用透视表与函数完成日常口径核对与快速验证；看板前端以 Supabase + 自建页面呈现，不依赖商用 BI 授权，业务方打开即用。',
  description_en = 'Uses pivot tables and formulas for daily metric reconciliation and quick validation; the dashboard front end runs on Supabase plus a self-built page, with no commercial BI licence and nothing to install.',
  icon           = 'table_chart',
  sort_order     = 3
where name = 'Power BI';

update public.skills set
  category       = '方法 / METHODOLOGIES',
  category_en    = 'Methods & Models',
  name           = '方法论与模型',
  name_en        = 'Methods & Models',
  subtitle       = '指标体系设计 · A/B 实验 · 归因拆解 · RFM 与漏斗 · DID / PSM / RDD',
  subtitle_en    = 'Metric system design · A/B tests · Attribution · RFM & funnel · DID / PSM / RDD',
  description    = '以恒等拆解定位指标背离的结构来源，用替代解释排除流程校验归因强度；因果推断方法用于评估策略净效应，落地前先确认可识别性假设是否成立。',
  description_en = 'Uses identity decomposition to locate the structural source of a metric divergence and a competing-explanation process to grade attribution strength; causal methods estimate net effects only after the identification assumptions are confirmed.',
  icon           = 'schema',
  sort_order     = 4
where name = 'RFM 分层 · 漏斗分析';

insert into public.skills (category, category_en, name, name_en, subtitle, subtitle_en, description, description_en, icon, sort_order)
select 'AI / APPLICATION', 'AI Application', 'AI 辅助分析', 'AI-assisted analysis',
       'SQL / Python 生成与调试 · 前端搭建 · 口径文档撰写', 'SQL / Python generation & debugging · front-end build · metric docs', '把大模型当作提效工具而非答案来源：生成初稿后逐段校验逻辑与口径，交付物仍以自己可解释、可复盘为准。', 'Treats LLMs as a speed tool, not an answer source: drafts are checked clause by clause for logic and definitions, and every deliverable stays explainable and reproducible.',
       'auto_awesome', 5
where not exists (select 1 from public.skills where name = 'AI 辅助分析');

-- ---------- 4. 项目 1 ----------
update public.projects set
  title      = '电商投放经营分析与回本门槛判定',
  title_en   = 'E-commerce Ad Operations Analysis & Payback Threshold Decision',
  summary    = '13 个月、8,223 万元投放消耗，把「这个渠道是不是在亏」拆成 8 个指标、7 个模块，并给出加量 / 止损的优先排序。',
  summary_en = '13 months and 82.23M CNY of ad spend, turned into 8 metrics and 7 modules that answer not only whether a channel is losing money, but by how much and who should stop.',
  tags       = array['经营分析', '回本门槛', '看板搭建']::text[],
  tags_en    = array['Operations analysis', 'Payback threshold', 'Dashboard build']::text[],
  outcome    = '10 项决策建议 8 项进入每周投放评审执行',
  outcome_en = '8 of 10 recommendations adopted into the weekly ad review',
  content    = $json${"preview":{"cards":[{"icon":"psychology","label":"业务挑战与痛点","text":"电商多品类日常投放，13 个月、8,223 万元消耗、21 个商品、12 个渠道。前端投放与损益长期难以对齐，客单价口径在不同部门存在约 25% 漂移，各方无法就加量或止损达成一致。"},{"icon":"account_tree","label":"治理与架构方案","text":"统一口径为「客单价 = 实际 GMV ÷ 订单数」，覆盖 8 项核心指标（ROI、首单缺口、退款率等）。回本门槛不给单点，改给毛利率 40% / 50% / 60% 三档所需复购单数（50% 档需 0.57 单）。"},{"icon":"task_alt","label":"商业价值与成果","tone":"accent","text":"看板成为周经营会决策基准：10 项决策建议 8 项进入每周投放评审执行；识别出 3 个战略性亏损但高复购的黑马品类，投放、运营、财务共用同一套口径。"}],"insight":{"icon":"lightbulb","title":"决策支持规则：","text":"明确量化「战略性亏损」判定逻辑 —— 实际 ROI 低于盈亏线 1.00，但首单缺口能在可控复购周期内通过净毛利补平，即纳入“允许继续加量投放”准入清单。"}}}$json$::jsonb,
  content_en = $json${"preview":{"cards":[{"icon":"psychology","label":"The business problem","text":"Ad spend of 82.23M CNY over 13 months, 21 SKUs and 12 channels, never reconciled with the P&L: AOV drifted about 25% across teams, so nobody could agree on scaling up or cutting spend."},{"icon":"account_tree","label":"Governance & architecture","text":"AOV was redefined as actual GMV ÷ orders, covering 8 core metrics. The payback threshold is not a single number but three gross-margin tiers (40% / 50% / 60%); at the 50% tier the gap needs 0.57 repeat orders per order."},{"icon":"task_alt","label":"Business value","tone":"accent","text":"The dashboard became the weekly review baseline: 8 of 10 recommendations were adopted, and three categories that looked unprofitable proved to be strategic-loss bets with strong repeat purchase."}],"insight":{"icon":"lightbulb","title":"Decision rule:","text":"“Strategic loss” is quantified explicitly — even when actual ROI sits below 1.00, a category stays on the “allowed to scale” list if the first-order gap can be recovered through net margin within a controlled repeat-purchase window."}},"meta":{"timeline":"2025.12 — 2026.08","role":"Built from scratch / metric definitions & governance / front-end interaction / deployment","stack":"SQL · Supabase (PostgreSQL) · self-built front end · Netlify","link":"https://bi-kanban.netlify.app"},"badges":["82.23M CNY spend","8 of 10 adopted","25% ambiguity removed"],"summary_lead":"Most “unprofitable” channels were not losing money — their AOV definition was simply wrong.","sections":[{"id":"context","kicker":"01 / CONTEXT","title":"Why the numbers never agreed","html":"<p>Over <strong>13 months, 82.23M CNY of ad spend, 21 SKUs and 12 channels</strong>, front-end delivery data and the P&amp;L used different AOV formulas. Roughly <strong>25% of the reported gap</strong> came from definition drift rather than real performance.</p><p>As a result, the weekly review could not decide whether to scale, hold or cut a channel.</p>","points":[{"label":"QUESTION 01","text":"How much are we actually losing, in absolute terms and marginal exposure?"},{"label":"QUESTION 02","text":"Who is losing it — specific SKUs or channel subsidies?"},{"label":"QUESTION 03","text":"How much repeat purchase is needed to earn it back?"}]},{"id":"method","kicker":"02 / METHOD","title":"One definition, eight metrics, seven modules","html":"<p>Rebuilt the metric layer around <strong>AOV = actual GMV ÷ orders</strong>, then standardized 8 core metrics and 7 drill-down modules. The payback threshold is deliberately not a single point: it returns the repeat orders needed at <strong>40% / 50% / 60% gross margin</strong> (0.57 orders per order at the 50% tier).</p><ul><li>Loss posture and marginal exposure</li><li>Payback threshold by category and channel</li><li>Prioritized action list: scale, stop, or refund governance</li></ul>","metrics":[{"label":"Core metrics","value":"8","caption":"Unified definitions across teams"},{"label":"Drill-down modules","value":"7","caption":"From loss posture to decisions"},{"label":"Ambiguity removed","value":"25%","caption":"Cross-team statistical drift"}]},{"id":"result","kicker":"03 / RESULT","title":"From reporting to a decision baseline","html":"<p>The dashboard replaced ad-hoc spreadsheets in the weekly operating review. Three categories that looked unprofitable were proven to be <strong>strategic-loss bets with strong repeat purchase</strong>, and were kept on the scaling list with a controlled payback window.</p><p>Of <strong>10 recommendations, 8 were adopted</strong> into the weekly ad review, and ads, operations and finance now argue about strategy instead of definitions.</p>"}]}$json$::jsonb,
  updated_at = now()
where slug = 'bi-dashboard';

-- ---------- 5. 项目 2 ----------
update public.projects set
  timeframe  = '2025.05 - 2025.06',
  content    = $json${"preview":{"cards":[{"icon":"warning","label":"经典 AOV 陷阱","text":"客单价上涨 +32.9% 中，81% 仅仅来自于分母（订单数）的骤降，仅 19% 真正源于 GMV 绝对值的健康增长。如果只看平均客单价会严重误判商业基本面。"},{"icon":"device_hub","label":"购物篮集合关系拆解","text":"改用购物篮集合包含关系分组，精准划为三类：合并组 200 人（商品集合与上月完全相同）、凑单组 320 人（严格超集）、弃购组 280 人（严格子集）；800 人全量对齐，金额与人数双向互证。"},{"icon":"verified","label":"核心结论与运营建议","tone":"accent","text":"证明订单降幅由凑单合并导致而非买家流失。建议针对弃购低客单人群定向发放凑单券，既保住高客单毛利优势，又补足长尾订单活跃度。"}]}}$json$::jsonb,
  content_en = $json${"preview":{"cards":[{"icon":"warning","label":"The classic AOV trap","text":"AOV rose 32.9%, but 81% of that came purely from the denominator collapsing (fewer orders). Only 19% reflected healthy absolute GMV growth. Reading AOV alone would have badly misjudged the business."},{"icon":"device_hub","label":"Basket-set decomposition","text":"Customers were grouped by the overlap between the item sets they bought before and after the change: identical set (200 buyers), strict superset / consolidation (320) and strict subset / abandoned (280). All 800 users reconcile on both headcount and amount."},{"icon":"verified","label":"Conclusion & actions","tone":"accent","text":"The order drop was caused by basket consolidation, not buyer churn. We recommended targeted consolidation coupons for the low-AOV abandoners, protecting high-AOV margin while restoring long-tail order activity."}]},"meta":{"timeline":"2025.05 — 2025.06","role":"Attribution owner: hypothesis design / set modeling","stack":"SQL · Python (Pandas)","link":""},"badges":["Orders -20%","GMV +6.3%","200 consolidation buyers"],"summary_lead":"A higher AOV looked like growth. In fact it was the denominator shrinking.","sections":[{"id":"context","kicker":"01 / CONTEXT","title":"A policy change that looked like a collapse","html":"<p>The free-shipping threshold moved from <strong>$10 to $15</strong>. Orders fell <strong>20%</strong> while GMV rose <strong>6.3%</strong>. AOV jumped 32.9%, which stakeholders read as strong growth.</p>","points":[{"label":"SIGNAL 01","text":"Orders down 20% — demand loss or basket merging?"},{"label":"SIGNAL 02","text":"GMV up 6.3% while order count falls"},{"label":"SIGNAL 03","text":"AOV up 32.9%, with 81% explained by the denominator"}]},{"id":"method","kicker":"02 / METHOD","title":"Group by what people bought, not by how much","html":"<p>We discarded the usual “GMV change per customer” grouping and compared each customer's <strong>purchased item set</strong> before and after the change:</p><ul><li><strong>Consolidation:</strong> the same items, merged into fewer orders (200 buyers)</li><li><strong>Strict superset:</strong> bought more items after the change</li><li><strong>Abandoned:</strong> stopped buying below the new threshold</li><li><strong>New:</strong> first purchase after the change</li></ul>","metrics":[{"label":"Threshold","value":"$10→$15","caption":"Free-shipping policy change"},{"label":"Orders","value":"-20%","caption":"Absolute order count"},{"label":"GMV","value":"+6.3%","caption":"Gross merchandise value"},{"label":"Consolidation group","value":"200","caption":"Buyers who merged baskets"}]},{"id":"result","kicker":"03 / RESULT","title":"100% of the drop came from consolidation","html":"<p>The decomposition showed the order decline was <strong>entirely explained by basket consolidation</strong>, not by buyers leaving. Platform GMV stayed healthy and margin improved.</p><p>Recommended action: send consolidation coupons only to the low-AOV abandoned segment, so high-AOV margin is protected while long-tail activity recovers.</p>"}]}$json$::jsonb,
  updated_at = now()
where slug = 'free-shipping-attribution';

-- ---------- 6. 项目 3（slug 改名 + 标题对齐简历） ----------
update public.projects set
  slug       = 'conversion-funnel',
  title      = '下单转化漏斗与转化预测建模',
  title_en   = 'Checkout Conversion Funnel & Conversion Prediction Modeling',
  updated_at = now()
where slug = 'rfm-churn-prediction';

-- 自检
select idx, slug, title, timeframe, outcome from public.projects order by idx;
select role, company, period from public.experiences order by sort_order;
select name, subtitle from public.skills order by sort_order;
