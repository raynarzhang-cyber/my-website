/* ============================================================
   双语层（界面文案 + 内容本地化）
   - 默认中文；语言选择存 localStorage['zxb:lang']
   - 页面源码直接写中文，本文件只在英文模式下覆盖，避免首屏闪烁
   - 内容本地化：英文取 *_en 字段，为空自动回退中文
   - 静态案例页（body[data-case-slug]）切到英文时跳到通用模板
   ============================================================ */

(function (global) {
  'use strict';

  var doc = global.document;
  var STORE_KEY = 'zxb:lang';

  var DICT = {
    zh: {
      'nav.projects': '项目',
      'nav.skills': '技能',
      'nav.experience': '经历',
      'nav.contact': '联系',
      'nav.resume': '简历',
      'nav.resumeTitle': '下载简历',
      'brand.badge': '电商数据分析',
      'brand.tag': '/ 2026 作品集',
      'doc.title': '张晓斌 / ZXB 2026 - 电商数据分析师作品集',

      'section.projects': '项目案例',
      'section.skills': '技能矩阵',
      'section.experience': '工作经历',
      'section.education': '教育背景',
      'section.projectsHint': '点击项目进入完整推导过程与执行方案',
      'section.addProject': '添加新案例',
      'section.skillsCaption': '四大核心能力象限',
      'section.contactHint': '随 时 可 聊',
      'section.verified': '已实名认证与脱敏认证',

      'card.addTitle': '+ 添加新的商业数据分析项目',
      'card.addDesc': '支持一键新增 SQL 指标项目、Python 算法模型或 Power BI 看板成果',
      'card.addAction': '新增案例',

      'contact.tel': '电话',
      'cms.manage': '管理与更新档案',
      'cms.skills': '管理技能点',
      'cms.experience': '添加工作履历',
      'nav.adminAria': '管理后台',
      'nav.pageSections': '页面章节',
      'avatar.change': '更换头像',
      'avatar.view': '查看头像大图',

      'footer.rights': '版权所有',
      'footer.backToTop': '返回顶部',
      'footer.admin': '管理入口',

      'empty.projects': '暂时还没有公开的项目案例。',
      'empty.skills': '技能矩阵待补充。',
      'empty.experiences': '暂无公开的工作履历。',
      'skills.count': '{n} 项核心能力',
      'experience.spanSuffix': ' 履历历程',

      'project.onlinePreview': '线上预览',
      'project.previewOn': '速览要点 +',
      'project.previewOff': '收起速览 −',
      'project.detailAria': '查看项目详情',
      'project.kicker': '项目案例',
      'project.crumb': '案例',
      'project.backToList': '返回项目列表',
      'project.edit': '编辑此案例',
      'project.prev': '上一个案例',
      'project.next': '下一个案例',
      'project.missingId': '链接缺少项目标识（?id=…），请回到项目列表重新进入。',
      'project.loadFail': '内容暂时无法加载，请检查网络后刷新重试。',
      'project.removed': '该案例可能已被下架或链接有误。',
      'project.notFoundTitle': '没有找到这个项目案例',
      'project.notFoundKicker': '未找到案例',
      'project.notFoundDesc': '该案例可能已被下架、链接有误，或尚未发布。你可以回到项目列表查看全部公开案例。',
      'project.noSections': '这个案例的正文还在整理中，可先通过邮件或电话直接交流细节。',
      'project.sectionFallback': '章节',
      'project.pagerPrev': '上一个案例',
      'project.pagerNext': '下一个案例',
      'project.metaTitle': '项目元数据',
      'project.deepDive': '案例深度解析',

      'meta.timeline': '周期',
      'meta.role': '角色',
      'meta.stack': '工具栈',
      'meta.link': '线上看板',

      'toast.resumeMissing': '简历文件尚未上传，可在后台「基本信息」中填写链接',
      'toast.avatarUploading': '正在上传头像…',
      'toast.avatarUpdated': '头像已更新',
      'toast.avatarRemoved': '头像已恢复默认',
      'toast.avatarNoSession': '请先登录本人账号',
    },
    en: {
      'nav.projects': 'Projects',
      'nav.skills': 'Skills',
      'nav.experience': 'Experience',
      'nav.contact': 'Contact',
      'nav.resume': 'Resume',
      'nav.resumeTitle': 'Download resume',
      'brand.badge': 'E-COMMERCE ANALYTICS',
      'brand.tag': '/ ZXB 2026',
      'doc.title': 'Zhang Xiaobin / ZXB 2026 - E-commerce Data Analyst Portfolio',

      'section.projects': 'CASE STUDIES',
      'section.skills': 'TECHNICAL COMPETENCIES',
      'section.experience': 'WORK EXPERIENCE',
      'section.education': 'EDUCATION',
      'section.projectsHint': 'Open a case for the full reasoning and execution plan',
      'section.addProject': 'ADD CASE',
      'section.skillsCaption': 'Four core capability quadrants',
      'section.contactHint': 'OPEN TO TALK',
      'section.verified': 'Identity and data verified',

      'card.addTitle': '+ Add a new data analytics project',
      'card.addDesc': 'Add SQL metric projects, Python models or Power BI dashboards in one form',
      'card.addAction': 'NEW CASE',

      'contact.tel': 'TEL',
      'cms.manage': 'Manage portfolio',
      'cms.skills': 'Manage skills',
      'cms.experience': 'Add experience',
      'nav.adminAria': 'Admin console',
      'nav.pageSections': 'Page sections',
      'avatar.change': 'Change photo',
      'avatar.view': 'View full-size photo',

      'footer.rights': 'ALL RIGHTS RESERVED',
      'footer.backToTop': 'BACK TO TOP',
      'footer.admin': 'ADMIN',

      'empty.projects': 'No published case studies yet.',
      'empty.skills': 'Skills matrix coming soon.',
      'empty.experiences': 'No public work history yet.',
      'skills.count': '{n} core capabilities',
      'experience.spanSuffix': ' career span',

      'project.onlinePreview': 'ONLINE PREVIEW',
      'project.previewOn': 'KEY TAKEAWAYS +',
      'project.previewOff': 'HIDE TAKEAWAYS −',
      'project.detailAria': 'View case study',
      'project.kicker': 'Case study',
      'project.crumb': 'CASE',
      'project.backToList': 'Back to projects',
      'project.edit': 'Edit this case',
      'project.prev': 'Previous case',
      'project.next': 'Next case',
      'project.missingId': 'This link is missing a project id (?id=…). Please reopen it from the project list.',
      'project.loadFail': 'Content could not be loaded. Check your connection and refresh.',
      'project.removed': 'This case may be unpublished or the link is wrong.',
      'project.notFoundTitle': 'Case study not found',
      'project.notFoundKicker': 'CASE NOT FOUND',
      'project.notFoundDesc': 'This case may be unpublished, the link may be wrong, or it has not been released yet. Go back to the project list to see all public work.',
      'project.noSections': 'The write-up for this case is still in progress. Email or call me for the details.',
      'project.sectionFallback': 'SECTION',
      'project.pagerPrev': 'PREVIOUS',
      'project.pagerNext': 'NEXT',
      'project.metaTitle': 'PROJECT META',
      'project.deepDive': 'DEEP DIVE',

      'meta.timeline': 'Timeline',
      'meta.role': 'Role',
      'meta.stack': 'Stack',
      'meta.link': 'Production view',

      'toast.resumeMissing': 'Resume not uploaded yet. Add the link under Profile in the admin console.',
      'toast.avatarUploading': 'Uploading avatar…',
      'toast.avatarUpdated': 'Avatar updated',
      'toast.avatarRemoved': 'Avatar reset to default',
      'toast.avatarNoSession': 'Please sign in as the owner first',
    },
  };

  var listeners = [];

  function norm(lang) {
    return String(lang || '').toLowerCase().indexOf('en') === 0 ? 'en' : 'zh';
  }

  function getLang() {
    try {
      var value = global.localStorage.getItem(STORE_KEY);
      if (value === 'en' || value === 'zh') return value;
    } catch (e) {
      /* 隐私模式 */
    }
    return 'zh';
  }

  function t(key, vars) {
    var lang = getLang();
    var value = (DICT[lang] && DICT[lang][key]) || (DICT.zh && DICT.zh[key]) || key;
    if (vars) {
      Object.keys(vars).forEach(function (name) {
        value = value.replace(new RegExp('\\{' + name + '\\}', 'g'), vars[name]);
      });
    }
    return value;
  }

  function isEmpty(value) {
    if (value === undefined || value === null) return true;
    if (typeof value === 'string') return value.trim() === '';
    if (Array.isArray(value)) return value.length === 0;
    if (typeof value === 'object') return Object.keys(value).length === 0;
    return false;
  }

  function pick(en, zh) {
    return isEmpty(en) ? zh : en;
  }

  function clone(obj) {
    try {
      return JSON.parse(JSON.stringify(obj));
    } catch (e) {
      return obj;
    }
  }

  /* 把数据映射为「当前语言视图」；英文缺省时逐字段回退中文 */
  function localizeContent(data, lang) {
    if (!data || norm(lang) !== 'en') return data;
    var d = clone(data);
    var p = d.profile || {};

    p.name = pick(p.name_intl, pick(p.name_en, p.name));
    p.role = pick(p.role_en, p.role);
    p.location = pick(p.location_en, p.location);
    p.slogan = pick(p.slogan_en, p.slogan);
    p.slogan_highlight = pick(p.slogan_highlight_en, p.slogan_highlight);
    p.availability = pick(p.availability_en, p.availability);
    p.status_text = pick(p.status_text_en, p.status_text);
    p.hero_points = pick(p.hero_points_en, p.hero_points);
    p.kpis = pick(p.kpis_en, p.kpis);
    p.education = pick(p.education_en, p.education);
    p.cta = pick(p.cta_en, p.cta);
    p.footer_note = pick(p.footer_note_en, p.footer_note);
    d.profile = p;

    (d.projects || []).forEach(function (item) {
      item.title = pick(item.title_en, item.title);
      item.summary = pick(item.summary_en, item.summary);
      item.tags = pick(item.tags_en, item.tags);
      item.outcome = pick(item.outcome_en, item.outcome);
      if (!isEmpty(item.content_en)) item.content = item.content_en;
    });

    (d.experiences || []).forEach(function (item) {
      item.company = pick(item.company_en, item.company);
      item.role = pick(item.role_en, item.role);
      item.description = pick(item.description_en, item.description);
      item.bullets = pick(item.bullets_en, item.bullets);
    });

    (d.skills || []).forEach(function (item) {
      item.category = pick(item.category_en, item.category);
      item.name = pick(item.name_en, item.name);
      item.subtitle = pick(item.subtitle_en, item.subtitle);
      item.description = pick(item.description_en, item.description);
    });

    (d.certifications || []).forEach(function (item) {
      item.name = pick(item.name_en, item.name);
      item.issuer = pick(item.issuer_en, item.issuer);
    });

    return d;
  }

  function apply(root) {
    var scope = root || doc;
    Array.prototype.forEach.call(scope.querySelectorAll('[data-i18n]'), function (el) {
      var value = t(el.getAttribute('data-i18n'));
      if (value != null) el.textContent = value;
    });
    Array.prototype.forEach.call(scope.querySelectorAll('[data-i18n-title]'), function (el) {
      el.setAttribute('title', t(el.getAttribute('data-i18n-title')));
    });
    Array.prototype.forEach.call(scope.querySelectorAll('[data-i18n-aria]'), function (el) {
      el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria')));
    });
  }

  function updateToggles() {
    var lang = getLang();
    Array.prototype.forEach.call(doc.querySelectorAll('[data-lang-toggle]'), function (btn) {
      btn.textContent = lang === 'zh' ? 'EN' : '中文';
      btn.setAttribute('aria-label', lang === 'zh' ? 'Switch to English' : '切换到中文');
      btn.setAttribute('title', lang === 'zh' ? 'Switch to English' : '切换到中文');
    });
  }

  function redirectIfStaticPage(lang) {
    var body = doc.body;
    if (!body) return false;
    var slug = body.getAttribute('data-case-slug');
    if (lang === 'en' && slug) {
      global.location.replace('project.html?id=' + encodeURIComponent(slug));
      return true;
    }
    return false;
  }

  function setLang(lang, options) {
    var next = norm(lang);
    try {
      global.localStorage.setItem(STORE_KEY, next);
    } catch (e) {
      /* ignore */
    }
    doc.documentElement.setAttribute('lang', next === 'en' ? 'en' : 'zh-CN');
    apply();
    updateToggles();

    var opts = options || {};
    if (!opts.skipRedirect && redirectIfStaticPage(next)) return next;

    listeners.forEach(function (fn) {
      try {
        fn(next);
      } catch (e) {
        console.error('[i18n] listener error', e);
      }
    });
    try {
      global.dispatchEvent(new global.CustomEvent('zxb:langchange', { detail: { lang: next } }));
    } catch (e) {
      /* 老浏览器 */
    }
    return next;
  }

  function onChange(fn) {
    if (typeof fn !== 'function') return function () {};
    listeners.push(fn);
    return function () {
      listeners = listeners.filter(function (item) {
        return item !== fn;
      });
    };
  }

  function init() {
    doc.documentElement.setAttribute('lang', getLang() === 'en' ? 'en' : 'zh-CN');
    if (redirectIfStaticPage(getLang())) return;
    apply();
    updateToggles();

    doc.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-lang-toggle]');
      if (!btn) return;
      e.preventDefault();
      setLang(getLang() === 'zh' ? 'en' : 'zh');
    });
  }

  global.I18n = {
    t: t,
    getLang: getLang,
    setLang: setLang,
    apply: apply,
    onChange: onChange,
    localizeContent: localizeContent,
    updateToggles: updateToggles,
  };

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
