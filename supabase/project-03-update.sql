-- ============================================================
-- CASE 03 内容更正：电商下单转化率分析与预测建模
-- 依据：张晓斌简历「项目 3」（2025.12 - 2026.08）
-- 用法：Supabase 控制台 → SQL Editor → 整段粘贴 → Run
-- 幂等：全部按 slug / id 定位，可重复执行
-- 前置：已执行过 schema.sql 与 english.sql（projects 表有 *_en 列）
-- ============================================================

update public.projects set
  idx        = 3,
  title      = '电商下单转化率分析与预测建模',
  summary    = '90,400 名用户与 5 张页面级行为表，把下单转化拆成四段漏斗，锁定产品页→支付页 13.3% 的断崖，再用可解释的分类模型排出优化优先级。',
  tags       = array['漏斗分析', '维度下钻', '特征工程', '分类模型'],
  year       = '2026',
  timeframe  = '2025.12 - 2026.08',
  outcome    = '随机森林调参后 F1 0.622，三模型最佳',
  content    = $json${"preview":{"cards":[{"icon":"filter_alt","label":"四段漏斗定位断崖","text":"主页→列表页 73.4%、列表页→产品页 68.1%、产品页→支付页 13.3%、支付页→完成页 33.1%，最大流失锁定在产品页→支付页。"},{"icon":"tune","label":"缺失字段与异常值治理","text":"按字段关联规律推断填补 source / operative_system / device 等缺失项；age 与 total_pages_visited 的异常值结合业务判断保留，不机械剔除。"},{"icon":"model_training","label":"2% 正样本下的建模取舍","tone":"accent","text":"逻辑回归、决策树、随机森林横向对比并调参，随机森林 precision 0.760 / recall 0.526 / F1 0.622；total_pages_visited 重要性约 0.78。"}]}}$json$::jsonb,
  title_en   = 'E-commerce Checkout Conversion Analysis & Prediction Modeling',
  summary_en = '90,400 users and five page-level behavior tables: a four-step checkout funnel pinned the 13.3% product-to-payment cliff, then an interpretable classifier ranked the fixes.',
  tags_en    = array['Funnel analysis', 'Segment drill-down', 'Feature engineering', 'Classification model'],
  outcome_en = 'Tuned random forest reached the best F1 of 0.622 across three models',
  content_en = $json${"preview":{"cards":[{"icon":"filter_alt","label":"Four-step funnel","text":"Home → list 73.4%, list → product 68.1%, product → payment 13.3%, payment → completion 33.1%. The cliff sits squarely between product and payment."},{"icon":"tune","label":"Missing values & outliers","text":"Missing source, operative_system and device fields were inferred from field-to-field regularities; age and total_pages_visited outliers were kept on business judgement rather than boxplot deletion."},{"icon":"model_training","label":"Modeling at a 2% positive rate","tone":"accent","text":"Logistic regression, decision tree and random forest were compared and tuned. The random forest reached precision 0.760 / recall 0.526 / F1 0.622, with total_pages_visited at roughly 0.78 importance."}]},"meta":{"timeline":"2025.12 — 2026.08","role":"Data cleaning & feature engineering, funnel drill-down, model tuning and explanation","stack":"Python · Pandas · NumPy · Scikit-learn · Matplotlib","link":""},"badges":["90,400 users","5 page-level tables","13.3% product → payment","RF P 0.760 · R 0.526 · F1 0.622"],"summary_lead":"A four-step funnel replaced “conversion is low” with “this exact step is the cliff, for this exact segment”.","sections":[{"id":"context","kicker":"01 / CONTEXT","title":"Where the conversion was actually lost","html":"<p>An international e-commerce business (app + web) knew its checkout conversion was low, but not which page to fix first. The data covered <strong>90,400 users</strong> and five page-level behavior tables: home, list, product, payment and payment completion.</p>","points":[{"label":"LEAK 01","text":"Product → payment converts at 13.3%, the steepest drop"},{"label":"LEAK 02","text":"Payment → completion is 35.6% on desktop but 31.2% on mobile"},{"label":"LEAK 03","text":"China converts 27.4% on the same step, well below the average"}]},{"id":"method","kicker":"02 / METHOD","title":"Clean, drill down, then model","html":"<p>Missing fields were filled by inference from related fields, and outliers kept on business judgement — deleting heavy browsers from boxplots would have removed the very signal we needed. A four-step funnel then isolated the cliff, and a classifier compared logistic regression, decision tree and random forest under a 2% positive rate.</p><ul><li>Continuous features standardized, categorical features One-Hot / Label encoded</li><li>Grid search and random search for tuning</li><li>Feature importance and partial dependence to explain the model</li></ul>","metrics":[{"label":"Users","value":"90,400","caption":"Five page-level behavior tables"},{"label":"Product → payment","value":"13.3%","caption":"Steepest funnel drop"},{"label":"Random forest F1","value":"0.622","caption":"Precision 0.760 / recall 0.526"},{"label":"Top feature","value":"0.78","caption":"total_pages_visited importance"}]},{"id":"result","kicker":"03 / RESULT","title":"Three actions with a way to verify each","html":"<p><strong>1. Product page:</strong> information completeness, shipping and payment options come first — 13.3% says the decision breaks before checkout.<br/><strong>2. Mobile checkout:</strong> completion trails desktop by about 4pp, so payment flow and page performance are the first lever.<br/><strong>3. Win-back &amp; China:</strong> re-target deep-browse non-buyers, and investigate China's payment step separately (27.4%) instead of copying other markets' conclusions.</p>"}]}$json$::jsonb,
  updated_at = now()
where slug = 'rfm-churn-prediction';

-- 首页 KPI：KPI-03 换成转化断崖，KPI-04 换成样本与链路
update public.profile set
  kpis = $json$[{"label":"KPI-01 / 指标收敛","icon":"dashboard_customize","value":"8","caption":"核心指标口径统一在一块看板，消除跨部门 25% 统计歧义","tone":"ink"},{"label":"KPI-02 / 分析阵列","icon":"view_kanban","value":"7","caption":"分析模块下钻结构：从亏损态势、回本门槛到决策落地清单","tone":"ink"},{"label":"KPI-03 / 转化断崖","icon":"filter_alt","value":"13.3%","caption":"产品页→支付页的转化断崖，四段漏斗中最低的一段","tone":"primary"},{"label":"KPI-04 / 样本与链路","icon":"dataset","value":"90,400","caption":"用户样本 + 5 张页面级行为表，覆盖首页到支付完成页","tone":"ink"}]$json$::jsonb,
  updated_at = now()
where id = 1;

-- 执行后自检
select slug, title, timeframe, outcome from public.projects order by idx;
