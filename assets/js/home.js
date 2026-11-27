/* ============================================================
   首页渲染
   所有可变内容均来自 ContentStore（Supabase → 本地快照回退）
   访客侧不渲染任何编辑控件
   ============================================================ */

(function (global) {
  'use strict';

  var doc = global.document;
  var esc = function (v) {
    return global.Shell ? global.Shell.escapeHtml(v) : String(v == null ? '' : v);
  };
  var lastRendered = '';

  function L(key, vars) {
    return global.I18n ? global.I18n.t(key, vars) : key;
  }

  function localized(data) {
    return global.I18n ? global.I18n.localizeContent(data, global.I18n.getLang()) : data;
  }

  function spaced(text) {
    var value = String(text || '');
    // 只有中文姓名才逐字加空格；英文名保持原样
    if (!/[\u4e00-\u9fa5]/.test(value)) return value;
    return Array.prototype.map.call(value, function (ch) {
      return ch;
    }).join(' ');
  }

  function $(sel) {
    return doc.querySelector(sel);
  }

  function setText(sel, value) {
    var el = $(sel);
    if (el) el.textContent = value == null ? '' : String(value);
  }

  function setHtml(sel, value) {
    var el = $(sel);
    if (el) el.innerHTML = value == null ? '' : String(value);
  }

  /* ---------------- 个人信息 ---------------- */
  function renderProfile(p) {
    p = p || {};
    var name = p.name || '';
    var role = p.role || '';
    var location = p.location || '';
    var birthday = p.birthday || '';

    setText('#brand-name', spaced(name) || '张 晓 斌');
    setText(
      '#brand-en',
      global.I18n && global.I18n.getLang() === 'en'
        ? '/ ' + (p.name_en || 'ZXB') + ' 2026'
        : L('brand.tag')
    );
    setText('#footer-name', spaced(name) || '张 晓 斌');
    setText('#hero-name', name || '张晓斌');
    setText('#footer-year', new Date().getFullYear());

    // 招聘状态徽标
    var avail = $('#hero-availability');
    if (avail) {
      var availText = (p.availability || '').trim();
      setText('#hero-availability-text', availText);
      avail.classList.toggle('is-empty', !availText);
    }

    // 职业宣言（含高亮片段）
    var sloganEl = $('#hero-slogan');
    if (sloganEl) {
      var slogan = p.slogan || '';
      var hl = (p.slogan_highlight || '').trim();
      if (slogan && hl && slogan.indexOf(hl) > -1) {
        var at = slogan.indexOf(hl);
        sloganEl.innerHTML =
          esc(slogan.slice(0, at)) +
          '<span class="text-primary underline decoration-primary/30 underline-offset-8">' +
          esc(hl) +
          '</span>' +
          esc(slogan.slice(at + hl.length));
      } else {
        sloganEl.textContent = slogan;
      }
    }

    // 三个能力标签
    var points = $('#hero-points');
    if (points) {
      var list = Array.isArray(p.hero_points) ? p.hero_points : [];
      points.innerHTML = list
        .map(function (item) {
          return (
            '<span class="flex items-center gap-1"><span class="material-symbols-outlined text-[16px] text-primary">' +
            esc(item.icon || 'insights') +
            '</span><span>' +
            esc(item.text || '') +
            '</span></span>'
          );
        })
        .join('<span class="text-outline-variant">/</span>');
      points.classList.toggle('hidden', list.length === 0);
    }

    // 身份卡
    setText('#identity-role', role || '电商数据分析师');
    setText('#identity-meta', [location, birthday].filter(Boolean).join(' · '));

    var tone = p.status_tone || 'emerald';
    var toneCls = global.Shell.statusToneClass(tone);
    var dotCls = global.Shell.statusDotClass(tone);
    var label = $('#status-label');
    if (label) {
      label.textContent = p.status_text || '随时可到岗';
      label.className = 'font-semibold ' + toneCls;
    }
    var dot = $('#status-dot');
    if (dot) {
      dot.className =
        'avatar-status-dot absolute bottom-0 right-0 w-4 h-4 rounded-full border-2 border-surface-container-lowest ' +
        dotCls;
    }

    // 联系方式
    var email = (p.email || '').trim();
    var phone = (p.phone || '').trim();
    var emailLink = $('#contact-email');
    if (emailLink) {
      if (email) {
        emailLink.href = 'mailto:' + email;
        var emailText = emailLink.querySelector('[data-email-text]');
        if (emailText) emailText.textContent = email;
      } else {
        emailLink.classList.add('hidden');
      }
    }
    var phoneLink = $('#contact-phone');
    if (phoneLink) {
      if (phone) {
        phoneLink.href = 'tel:' + phone.replace(/[^\d+]/g, '');
        var phoneText = phoneLink.querySelector('[data-phone-text]');
        if (phoneText) phoneText.textContent = phone;
      } else {
        phoneLink.classList.add('hidden');
      }
    }

    // 教育 / 联系
    var edu = p.education || {};
    setText('#edu-school', edu.school || '');
    setText('#edu-major', [edu.major, edu.period].filter(Boolean).join(' · '));
    var eduEmail = $('#edu-email');
    if (eduEmail) {
      eduEmail.textContent = email || '';
      eduEmail.href = email ? 'mailto:' + email : '#';
      eduEmail.classList.toggle('hidden', !email);
    }
    var isEn = global.I18n && global.I18n.getLang() === 'en';
    setText(
      '#edu-meta',
      [phone, location ? (isEn ? location : location + '市') : '', edu.note].filter(Boolean).join(' · ')
    );

    // CTA
    var cta = p.cta || {};
    setText('#cta-kicker', cta.kicker || '');
    setText('#cta-title', cta.title || '');
    setText('#cta-desc', cta.desc || '');
    var ctaEmail = $('#cta-email');
    if (ctaEmail) {
      ctaEmail.textContent = email;
      ctaEmail.href = email ? 'mailto:' + email : '#';
      ctaEmail.classList.toggle('hidden', !email);
    }
    var ctaMeta = $('#cta-meta');
    if (ctaMeta) {
      ctaMeta.innerHTML = [location, birthday, role]
        .filter(Boolean)
        .map(function (t) {
          return '<span>' + esc(t) + '</span>';
        })
        .join('<span>·</span>');
    }

    setText('#footer-note', p.footer_note || '');

    // 简历下载
    var resume = $('#resume-link');
    if (resume) {
      var url = global.Shell.safeUrl(p.resume_url);
      if (url) {
        resume.href = url;
        resume.setAttribute('target', '_blank');
        resume.setAttribute('rel', 'noopener');
      } else {
        resume.href = '#';
        if (!resume.dataset.bound) {
          resume.dataset.bound = '1';
          resume.addEventListener('click', function (e) {
            e.preventDefault();
            global.Shell.toast(L('toast.resumeMissing'));
          });
        }
      }
    }

    // 头像（首页身份卡 + 顶栏）
    global.Shell.bindAvatar($('#hero-avatar'), p);
    var navAvatar = $('#nav-avatar');
    if (navAvatar) {
      navAvatar.src = global.Shell.avatarUrl(p);
      if (!navAvatar.dataset.bound) {
        navAvatar.dataset.bound = '1';
        navAvatar.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          global.Shell.openLightbox(navAvatar.src, p.name || '');
        });
      }
    }

    bindAvatarUpload(p);
  }

  /* ---------------- 本人：首页直接更换头像 ---------------- */
  function updateAvatarViews(profile) {
    var src = global.Shell.avatarUrl(profile);
    ['#hero-avatar', '#nav-avatar'].forEach(function (sel) {
      var img = $(sel);
      if (img) img.src = src;
      var host = img && img.closest('[data-avatar-host]');
      if (host) host.dataset.avatarSrc = src;
    });
  }

  function bindAvatarUpload() {
    if (!doc.body.classList.contains('is-owner')) return;
    var input = $('#avatar-input');
    var overlay = doc.querySelector('.avatar-overlay');
    if (!input || !overlay) return;

    if (!overlay.dataset.bound) {
      overlay.dataset.bound = '1';
      overlay.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        input.click();
      });
    }

    if (!input.dataset.bound) {
      input.dataset.bound = '1';
      input.addEventListener('change', function () {
        var file = input.files && input.files[0];
        if (!file) return;
        if (!global.AvatarUploader) {
          global.Shell.toast('头像上传模块未加载，请刷新页面重试', 'error');
          return;
        }
        global.Shell.toast(L('toast.avatarUploading'));
        global.AvatarUploader.upload(file)
          .then(function (res) {
            var current = global.ContentStore.get() || {};
            var next = Object.assign({}, current.profile || {}, {
              avatar_path: res.path,
              avatar_updated_at: res.updatedAt,
            });
            updateAvatarViews(next);
            global.Shell.toast(L('toast.avatarUpdated'));
          })
          .catch(function (err) {
            global.Shell.toast((err && err.message) || '上传失败', 'error');
          })
          .then(function () {
            input.value = '';
          });
      });
    }
  }

  /* ---------------- KPI ---------------- */
  function renderKpis(p) {
    var host = $('#kpi-row');
    if (!host) return;
    var kpis = Array.isArray(p.kpis) ? p.kpis : [];
    if (!kpis.length) {
      host.classList.add('hidden');
      return;
    }
    var borderCls = [
      'border-b lg:border-b-0 border-r',
      'border-b lg:border-b-0 lg:border-r',
      'border-r',
      '',
    ];
    host.innerHTML = kpis
      .slice(0, 4)
      .map(function (kpi, i) {
        var valueTone = kpi.tone === 'primary' ? 'text-primary' : 'text-on-surface';
        return (
          '<div class="p-6 md:p-8 flex flex-col justify-between border-outline-variant group hover:bg-surface-container-low transition-colors ' +
          (borderCls[i] || '') +
          '">' +
          '<div class="flex items-center justify-between text-on-surface-variant mb-2">' +
          '<span class="font-label-code text-label-code uppercase tracking-wider">' +
          esc(kpi.label || '') +
          '</span>' +
          '<span class="material-symbols-outlined text-[18px] text-primary group-hover:scale-110 transition-transform">' +
          esc(kpi.icon || 'insights') +
          '</span>' +
          '</div>' +
          '<div class="font-metric-stat text-metric-stat-mobile md:text-metric-stat tracking-tighter whitespace-nowrap ' +
          valueTone +
          '">' +
          esc(kpi.value || '') +
          '</div>' +
          '<p class="font-body-sm text-body-sm text-on-surface-variant mt-2 border-t border-outline-variant/40 pt-2">' +
          esc(kpi.caption || '') +
          '</p>' +
          '</div>'
        );
      })
      .join('');
  }

  /* ---------------- 项目 ---------------- */
  function renderPreview(project) {
    var content = project.content || {};
    var preview = content.preview || null;
    if (!preview) return '';
    var cards = Array.isArray(preview.cards) ? preview.cards : [];
    var html =
      '<div class="hidden mt-6 pt-6 border-t border-dashed border-outline-variant/80 bg-surface-container-low p-6 rounded-lg space-y-6" data-preview>' +
      '<div class="grid grid-cols-1 lg:grid-cols-3 gap-6">';
    cards.forEach(function (card) {
      var iconTone = card.tone === 'accent' ? 'text-emerald-600' : 'text-primary';
      html +=
        '<div class="space-y-2">' +
        '<div class="font-label-code text-label-code ' +
        iconTone +
        ' uppercase font-bold flex items-center gap-1">' +
        '<span class="material-symbols-outlined text-[16px]">' +
        esc(card.icon || 'insights') +
        '</span> ' +
        esc(card.label || '') +
        '</div>' +
        '<p class="font-body-sm text-body-sm text-on-surface">' +
        esc(card.text || '') +
        '</p>' +
        '</div>';
    });
    html += '</div>';
    if (preview.insight) {
      html +=
        '<div class="bg-surface-container-lowest p-4 rounded border-l-4 border-primary flex items-start gap-3">' +
        '<span class="material-symbols-outlined text-primary text-[20px] mt-0.5">' +
        esc(preview.insight.icon || 'lightbulb') +
        '</span>' +
        '<div class="text-body-sm font-body-sm text-on-surface">' +
        '<span class="font-bold text-on-surface">' +
        esc(preview.insight.title || '') +
        '</span> ' +
        esc(preview.insight.text || '') +
        '</div></div>';
    }
    html += '</div>';
    return html;
  }

  function renderProjects(projects) {
    var host = $('#projects-list');
    if (!host) return;
    if (!projects.length) {
      host.innerHTML =
        '<p class="py-10 text-center font-body-default text-on-surface-variant">' +
        esc(L('empty.projects')) +
        '</p>';
      return;
    }
    host.innerHTML = projects
      .map(function (p, i) {
        var idx = String(p.idx || i + 1).padStart(2, '0');
        var href = global.Shell.projectHref(p);
        var ext = global.Shell.safeUrl(p.external_url);
        var tags = Array.isArray(p.tags) ? p.tags : [];
        return (
          '<article class="py-6 group hover:bg-surface-container-lowest transition-colors px-2 md:px-4">' +
          '<div class="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">' +
          '<div class="md:col-span-1">' +
          '<span class="font-metric-stat text-2xl md:text-3xl text-primary font-bold">' +
          esc(idx) +
          '</span>' +
          '</div>' +
          '<div class="md:col-span-8 space-y-2">' +
          '<div class="flex items-center gap-3 flex-wrap">' +
          '<a href="' +
          esc(href) +
          '" class="font-headline-md text-headline-md font-bold text-on-surface group-hover:text-primary transition-colors">' +
          esc(p.title || '') +
          '</a>' +
          (ext
            ? '<a class="inline-flex items-center gap-0.5 text-xs text-primary bg-primary/5 hover:bg-primary/15 px-2 py-0.5 rounded font-label-code" href="' +
              esc(ext) +
              '" target="_blank" rel="noopener" title="' +
              esc(L('project.onlinePreview')) +
              '"><span>' +
              esc(L('project.onlinePreview')) +
              '</span><span class="material-symbols-outlined text-[13px]">open_in_new</span></a>'
            : '') +
          '</div>' +
          '<p class="font-body-default text-body-default text-on-surface-variant">' +
          esc(p.summary || '') +
          '</p>' +
          '<div class="flex flex-wrap items-center gap-2 pt-1">' +
          tags
            .map(function (tag) {
              return (
                '<span class="font-label-caps text-label-caps uppercase px-2 py-0.5 bg-surface-container rounded border border-outline-variant/60 text-on-surface-variant">' +
                esc(tag) +
                '</span>'
              );
            })
            .join('') +
          (p.timeframe
            ? '<span class="font-label-caps text-label-caps uppercase px-2 py-0.5 bg-primary/10 text-primary rounded font-semibold">' +
              esc(p.timeframe) +
              '</span>'
            : '') +
          (p.content && p.content.preview
            ? '<button type="button" data-preview-toggle class="font-label-code text-label-code text-on-surface-variant hover:text-primary transition-colors px-1">' +
              esc(L('project.previewOn')) +
              '</button>'
            : '') +
          '</div>' +
          '</div>' +
          '<div class="md:col-span-3 flex md:justify-end items-center gap-3">' +
          '<span class="font-label-code text-label-code text-on-surface-variant">' +
          esc(p.year || '') +
          '</span>' +
          '<a href="' +
          esc(href) +
          '" class="w-9 h-9 rounded-full border border-outline-variant flex items-center justify-center text-on-surface group-hover:bg-primary group-hover:border-primary group-hover:text-on-primary transition-all duration-200" aria-label="' +
          esc(L('project.detailAria')) +
          '">' +
          '<span class="material-symbols-outlined text-[18px] group-hover:rotate-45 transition-transform">arrow_forward</span>' +
          '</a>' +
          '</div>' +
          '</div>' +
          renderPreview(p) +
          '</article>'
        );
      })
      .join('');
  }

  /* ---------------- 技能 ---------------- */
  function renderSkills(skills) {
    var host = $('#skills-grid');
    if (!host) return;
    if (!skills.length) {
      host.innerHTML =
        '<p class="py-6 font-body-default text-on-surface-variant">' +
        esc(L('empty.skills')) +
        '</p>';
      setText('#skills-caption', '');
      return;
    }
    host.innerHTML = skills
      .map(function (s) {
        return (
          '<div class="p-6 bg-surface-container-low rounded-lg border-t-2 border-primary space-y-4 hover:shadow-md transition-shadow">' +
          '<div class="flex items-center justify-between">' +
          '<span class="font-label-code text-label-code text-primary font-bold uppercase">' +
          esc(s.category || '') +
          '</span>' +
          '<span class="material-symbols-outlined text-primary text-[20px]">' +
          esc(s.icon || 'analytics') +
          '</span>' +
          '</div>' +
          '<div class="space-y-1">' +
          '<h3 class="font-headline-md text-headline-md font-bold text-on-surface">' +
          esc(s.name || '') +
          '</h3>' +
          '<p class="font-body-sm text-body-sm text-on-surface-variant">' +
          esc(s.subtitle || '') +
          '</p>' +
          '</div>' +
          '<div class="pt-2 border-t border-outline-variant/40 text-body-sm text-on-surface">' +
          esc(s.description || '') +
          '</div>' +
          '</div>'
        );
      })
      .join('');
    setText(
      '#skills-caption',
      skills.length === 4 ? L('section.skillsCaption') : L('skills.count', { n: skills.length })
    );
  }

  /* ---------------- 履历 ---------------- */
  function splitPeriod(period) {
    var parts = String(period || '').split(/—|–|-/);
    return {
      start: (parts[0] || '').trim(),
      end: (parts[parts.length - 1] || '').trim(),
    };
  }

  function renderExperiences(items) {
    var host = $('#experience-list');
    if (!host) return;
    if (!items.length) {
      host.innerHTML =
        '<p class="py-8 font-body-default text-on-surface-variant">' +
        esc(L('empty.experiences')) +
        '</p>';
      setText('#experience-caption', '');
      return;
    }
    host.innerHTML = items
      .map(function (e, i) {
        var isLatest = i === 0;
        var periodCls = isLatest
          ? 'text-primary font-bold'
          : 'text-on-surface-variant font-medium';
        var bullets = Array.isArray(e.bullets) && e.bullets.length
          ? '<ul class="list-disc pl-5 mt-2 space-y-1">' +
            e.bullets
              .map(function (b) {
                return '<li>' + esc(b) + '</li>';
              })
              .join('') +
            '</ul>'
          : '';
        return (
          '<div class="py-6 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">' +
          '<div class="lg:col-span-3 font-label-code text-label-code ' +
          periodCls +
          '">' +
          esc(e.period || '') +
          '</div>' +
          '<div class="lg:col-span-3">' +
          '<h3 class="font-headline-sm text-headline-sm font-bold text-on-surface">' +
          esc(e.role || '') +
          '</h3>' +
          '<p class="font-body-sm text-body-sm text-on-surface-variant mt-0.5">' +
          esc(e.company || '') +
          '</p>' +
          '</div>' +
          '<div class="lg:col-span-6 font-body-sm text-body-sm text-on-surface leading-relaxed">' +
          esc(e.description || '') +
          bullets +
          '</div>' +
          '</div>'
        );
      })
      .join('');

    var newest = splitPeriod(items[0].period).end;
    var oldest = splitPeriod(items[items.length - 1].period).start;
    setText(
      '#experience-caption',
      [oldest, newest].filter(Boolean).join(' — ') + L('experience.spanSuffix')
    );
  }

  /* ---------------- 交互 ---------------- */
  function bindEvents() {
    var list = $('#projects-list');
    if (list && !list.dataset.bound) {
      list.dataset.bound = '1';
      list.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-preview-toggle]');
        if (!btn) return;
        e.preventDefault();
        var article = btn.closest('article');
        var panel = article ? article.querySelector('[data-preview]') : null;
        if (!panel) return;
        var open = panel.classList.toggle('hidden') === false;
        btn.textContent = open ? L('project.previewOff') : L('project.previewOn');
      });
    }
  }

  function render(input) {
    if (!input) return;
    var data = localized(input);
    var lang = global.I18n ? global.I18n.getLang() : 'zh';
    var sig =
      lang +
      '|' +
      JSON.stringify(data.profile) +
      '|' +
      JSON.stringify(data.projects) +
      '|' +
      JSON.stringify(data.experiences) +
      '|' +
      JSON.stringify(data.skills);
    if (sig === lastRendered) return;
    lastRendered = sig;

    var previousOwner = doc.body.classList.contains('is-owner');
    renderProfile(data.profile);
    renderKpis(data.profile || {});
    renderProjects(data.projects);
    renderSkills(data.skills);
    renderExperiences(data.experiences);
    bindEvents();
    if (previousOwner) doc.body.classList.add('is-owner');
    global.Shell.initReveal();
  }

  async function init() {
    global.ContentStore.onChange(function (data) {
      render(data);
    });

    if (global.I18n) {
      global.I18n.onChange(function () {
        lastRendered = '';
        var current = global.ContentStore.get();
        if (current) render(current);
        else global.I18n.apply();
      });
    }

    await global.ContentStore.bootstrap();
    var owner = await global.Shell.initOwnerState();
    if (owner && owner.isOwner) {
      // 登录后补齐「更换头像」入口
      var current = global.ContentStore.get();
      if (current) renderProfile(localized(current).profile);
    }
    global.Shell.initSectionNav();
    global.Shell.initReveal();
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
