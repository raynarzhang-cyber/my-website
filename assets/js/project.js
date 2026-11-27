/* ============================================================
   通用项目详情页渲染（project.html?id=slug）
   数据来自 public_content() 的 projects[].content
   章节结构：
   {
     meta: { timeline, role, stack, link },
     badges: ["样本 12 万", "..."],
     summary_lead: "一句话结论",
     sections: [{ id, kicker, title, html, points: [{label,text}], metrics: [{label,value,caption}] }]
   }
   ============================================================ */

(function (global) {
  'use strict';

  var doc = global.document;
  var Shell = global.Shell;
  var esc = function (v) {
    return Shell ? Shell.escapeHtml(v) : String(v == null ? '' : v);
  };

  var state = { slug: '', rendered: false };

  function L(key, vars) {
    return global.I18n ? global.I18n.t(key, vars) : key;
  }

  function localized(data) {
    return global.I18n ? global.I18n.localizeContent(data, global.I18n.getLang()) : data;
  }

  function $(sel) {
    return doc.querySelector(sel);
  }

  function getSlug() {
    var params = new global.URLSearchParams(global.location.search);
    return (params.get('id') || params.get('slug') || '').trim();
  }

  function sanitize(html) {
    var tpl = doc.createElement('template');
    tpl.innerHTML = String(html || '');
    Array.prototype.forEach.call(
      tpl.content.querySelectorAll('script,style,iframe,object,embed,link,meta'),
      function (node) {
        if (node.parentNode) node.parentNode.removeChild(node);
      }
    );
    Array.prototype.forEach.call(tpl.content.querySelectorAll('*'), function (node) {
      Array.prototype.slice.call(node.attributes).forEach(function (attr) {
        var name = attr.name.toLowerCase();
        var value = String(attr.value || '');
        if (name.indexOf('on') === 0) node.removeAttribute(attr.name);
        if ((name === 'href' || name === 'src') && /^\s*javascript:/i.test(value)) {
          node.removeAttribute(attr.name);
        }
      });
      if (node.tagName === 'A') {
        var href = node.getAttribute('href') || '';
        if (/^https?:/i.test(href)) {
          node.setAttribute('target', '_blank');
          node.setAttribute('rel', 'noopener noreferrer');
        }
      }
    });
    return tpl.innerHTML;
  }

  function showError(message) {
    var loading = $('#project-loading');
    var error = $('#project-error');
    if (loading) loading.classList.add('hidden');
    if (error) {
      error.classList.remove('hidden');
      var p = error.querySelector('p');
      if (p && message) p.textContent = message;
    }
  }

  function metaRow(key, value, isLink) {
    if (!value) return '';
    var label = L(key);
    var body = isLink
      ? '<a class="inline-flex items-center gap-space-xs text-primary hover:text-surface-tint font-label-code text-label-code font-medium mt-1 group" href="' +
        esc(value) +
        '" target="_blank" rel="noopener noreferrer"><span>' +
        esc(String(value).replace(/^https?:\/\//, '')) +
        '</span><span class="material-symbols-outlined text-[16px] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform">open_in_new</span></a>'
      : '<div class="font-body-default text-body-default text-on-surface font-medium mt-0.5">' +
        esc(value) +
        '</div>';
    return (
      '<div><div class="font-label-code text-label-code text-on-surface-variant uppercase">' +
      esc(label) +
      '</div>' +
      body +
      '</div>'
    );
  }

  function renderMeta(project) {
    var host = $('#p-meta');
    if (!host) return;
    var content = project.content || {};
    var meta = content.meta || {};
    host.innerHTML =
      metaRow('meta.timeline', meta.timeline || project.timeframe || '') +
      metaRow('meta.role', meta.role || '') +
      metaRow('meta.stack', meta.stack || '') +
      metaRow('meta.link', meta.link || project.external_url || '', true);
  }

  function renderBadges(project) {
    var host = $('#p-badges');
    if (!host) return;
    var content = project.content || {};
    var badges =
      Array.isArray(content.badges) && content.badges.length
        ? content.badges
        : Array.isArray(project.tags)
          ? project.tags
          : [];
    host.innerHTML = badges
      .map(function (b) {
        return (
          '<span class="px-space-xs py-0.5 rounded-DEFAULT bg-surface-container-high text-on-surface font-label-code text-label-code">' +
          esc(b) +
          '</span>'
        );
      })
      .join('');
    host.classList.toggle('hidden', badges.length === 0);
  }

  function renderSections(project) {
    var host = $('#p-sections');
    var toc = $('#p-toc');
    if (!host) return;
    var content = project.content || {};
    var sections = Array.isArray(content.sections) ? content.sections : [];

    if (!sections.length) {
      host.innerHTML =
        '<div class="p-space-lg bg-surface-container-low border-l-4 border-primary text-body-default text-on-surface-variant">' +
        esc(L('project.noSections')) +
        '</div>';
      if (toc) toc.innerHTML = '';
      return;
    }

    host.innerHTML = sections
      .map(function (section, i) {
        var id = section.id || 'section-' + (i + 1);
        var points = Array.isArray(section.points) ? section.points : [];
        var metrics = Array.isArray(section.metrics) ? section.metrics : [];
        var kicker = section.kicker || String(i + 1).padStart(2, '0') + ' / ' + L('project.sectionFallback');

        var pointsHtml = points.length
          ? '<div class="grid grid-cols-1 md:grid-cols-' +
            Math.min(points.length, 3) +
            ' gap-space-sm pt-space-xs">' +
            points
              .map(function (pt) {
                return (
                  '<div class="p-space-sm bg-surface-container-lowest rounded-DEFAULT shadow-sm">' +
                  '<span class="font-label-code text-label-code text-primary block">' +
                  esc(pt.label || '') +
                  '</span>' +
                  '<span class="font-body-sm text-body-sm text-on-surface font-medium">' +
                  esc(pt.text || '') +
                  '</span>' +
                  '</div>'
                );
              })
              .join('') +
            '</div>'
          : '';

        var metricsHtml = metrics.length
          ? '<div class="grid grid-cols-2 md:grid-cols-' +
            Math.min(metrics.length, 4) +
            ' gap-0 border-y border-outline-variant mt-space-xs">' +
            metrics
              .map(function (m) {
                return (
                  '<div class="p-space-md border-r border-outline-variant last:border-r-0">' +
                  '<div class="font-metric-stat text-[36px] leading-none text-on-surface tracking-tighter">' +
                  esc(m.value || '') +
                  '</div>' +
                  '<div class="font-label-code text-label-code text-primary mt-2">' +
                  esc(m.label || '') +
                  '</div>' +
                  '<p class="font-body-sm text-body-sm text-on-surface-variant mt-1">' +
                  esc(m.caption || '') +
                  '</p>' +
                  '</div>'
                );
              })
              .join('') +
            '</div>'
          : '';

        return (
          '<section class="space-y-space-sm scroll-mt-24" id="' +
          esc(id) +
          '">' +
          '<div class="flex items-center gap-space-xs text-primary font-label-code text-label-code font-bold uppercase tracking-wider">' +
          '<span class="w-2 h-2 rounded-full bg-primary"></span>' +
          '<span>' +
          esc(kicker) +
          '</span>' +
          '</div>' +
          '<h2 class="font-headline-md text-headline-md text-on-surface">' +
          esc(section.title || '') +
          '</h2>' +
          (section.html
            ? '<div class="module-rich space-y-space-sm font-body-default text-body-default text-on-surface-variant leading-relaxed">' +
              sanitize(section.html) +
              '</div>'
            : '') +
          pointsHtml +
          metricsHtml +
          '</section>'
        );
      })
      .join('');

    if (toc) {
      toc.innerHTML = sections
        .map(function (section, i) {
          var id = section.id || 'section-' + (i + 1);
          return (
            '<a class="block py-1 text-on-surface-variant hover:text-primary transition-colors" href="#' +
            esc(id) +
            '">' +
            esc(String(i + 1).padStart(2, '0') + '. ' + (section.title || '')) +
            '</a>'
          );
        })
        .join('');
    }
  }

  function pagerCard(project, dir) {
    if (!project) {
      return '<div class="hidden md:block"></div>';
    }
    var href = Shell.projectHref(project);
    var label = dir === 'prev' ? L('project.pagerPrev') : L('project.pagerNext');
    var align = dir === 'next' ? 'md:text-right' : '';
    return (
      '<a class="group flex flex-col gap-space-sm p-space-lg bg-surface-container-lowest hover:bg-surface-container transition-all rounded-DEFAULT shadow-sm ' +
      align +
      '" href="' +
      esc(href) +
      '">' +
      '<span class="font-label-code text-label-code text-on-surface-variant uppercase tracking-wider">' +
      label +
      '</span>' +
      '<span class="font-headline-sm text-headline-sm text-on-surface group-hover:text-primary transition-colors">' +
      esc(project.title || '') +
      '</span>' +
      '<span class="w-9 h-9 rounded-full border border-outline-variant flex items-center justify-center text-on-surface group-hover:bg-primary group-hover:border-primary group-hover:text-on-primary transition-all">' +
      '<span class="material-symbols-outlined text-[18px]">' +
      (dir === 'next' ? 'arrow_forward' : 'arrow_back') +
      '</span></span>' +
      '</a>'
    );
  }

  function renderPager(project, projects) {
    var host = $('#p-pager');
    if (!host) return;
    var list = projects || [];
    var index = list.findIndex(function (p) {
      return p.slug === project.slug;
    });
    if (index < 0) {
      host.innerHTML = '';
      return;
    }
    var prev = list[index - 1] || null;
    var next = list[index + 1] || null;
    host.innerHTML = pagerCard(prev, 'prev') + pagerCard(next, 'next');
    host.classList.toggle('hidden', !prev && !next);
  }

  function render(input) {
    var data = localized(input);
    var brandName = (data && data.profile && data.profile.name) || '张晓斌';
    Array.prototype.forEach.call(doc.querySelectorAll('[data-brand-name]'), function (el) {
      el.textContent = brandName;
    });
    var slug = state.slug;
    if (!slug) {
      showError(L('project.missingId'));
      return;
    }
    var projects = (data && data.projects) || [];
    var project = projects.filter(function (p) {
      return p.slug === slug || p.id === slug;
    })[0];

    if (!project) {
      if (projects.length) showError('');
      return;
    }

    // 中文模式 + 专属静态页：跳转到手写详情页；英文模式走通用模板
    var lang = global.I18n ? global.I18n.getLang() : 'zh';
    if (lang === 'zh' && project.detail_type === 'static' && project.static_file) {
      global.location.replace(project.static_file);
      return;
    }

    if (state.rendered) {
      renderPager(project, projects);
      return;
    }
    state.rendered = true;

    var loading = $('#project-loading');
    var contentEl = $('#project-content');
    if (loading) loading.classList.add('hidden');
    if (contentEl) contentEl.classList.remove('hidden');

    var siteName = (data.profile && data.profile.name) || '张晓斌';
    doc.title = (project.title || '项目详情') + ' / ' + siteName;
    var desc = doc.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute('content', project.summary || project.title || '');

    var idx = String(project.idx || 1).padStart(2, '0');
    var titleEl = $('#p-title');
    if (titleEl) titleEl.textContent = project.title || '';
    var leadEl = $('#p-lead');
    if (leadEl) {
      leadEl.textContent =
        (project.content && project.content.summary_lead) || project.summary || '';
    }
    var kickerEl = $('#p-kicker');
    if (kickerEl) kickerEl.textContent = L('project.kicker') + ' · ' + (project.year || '');
    var crumb = $('#crumb-case');
    if (crumb) crumb.textContent = L('project.crumb') + '_' + idx;
    var indexEl = $('#p-index');
    if (indexEl) indexEl.textContent = idx;

    renderMeta(project);
    renderBadges(project);
    renderSections(project);
    renderPager(project, projects);

    if (data.profile) {
      var note = $('#footer-note');
      if (note) note.textContent = data.profile.footer_note || '';
    }
    var yearEl = $('#footer-year');
    if (yearEl) yearEl.textContent = new Date().getFullYear();

    if (Shell) {
      Shell.initReveal();
      Shell.bindAvatar($('#nav-avatar'), data.profile || {});
    }
  }

  async function init() {
    state.slug = getSlug();

    if (!state.slug) {
      showError(L('project.missingId'));
      return;
    }

    if (Shell) {
      Shell.initOwnerState();
      var resume = $('#resume-link');
      if (resume) {
        resume.addEventListener('click', function (e) {
          if (resume.getAttribute('href') === '#') {
            e.preventDefault();
            Shell.toast(L('toast.resumeMissing'));
          }
        });
      }
    }

    global.ContentStore.onChange(function (data) {
      render(data);
    });

    if (global.I18n) {
      global.I18n.onChange(function () {
        // 详情页涉及静态页跳转与已渲染状态，直接重载最稳
        global.location.reload();
      });
    }

    await global.ContentStore.bootstrap();

    var data = global.ContentStore.get();
    if (!data || !data.projects || !data.projects.length) {
      showError(L('project.loadFail'));
      return;
    }
    if (!state.rendered) {
      showError(L('project.removed'));
    }
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
