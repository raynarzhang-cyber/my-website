/* ============================================================
   公开页共享交互
   - 访客隔离：编辑入口一律 .editable-only，登录本人后才出现
   - 访问计数：公开页静默上报一次（后台 / 本地预览不计）
   - 微博风格头像：点击放大、悬停更换（仅本人）、状态点
   - 其余：轻提示、滚动显现、导航高亮
   ============================================================ */

(function (global) {
  'use strict';

  var doc = global.document;
  var CFG = global.SITE_CONFIG || {};
  var SITE = CFG.SITE || {};

  /* ---------------- 轻提示 ---------------- */
  var toastTimer = null;
  function toast(message, tone) {
    var el = doc.querySelector('.site-toast');
    if (!el) {
      el = doc.createElement('div');
      el.className = 'site-toast';
      doc.body.appendChild(el);
    }
    el.setAttribute('data-tone', tone === 'error' ? 'error' : 'ok');
    el.innerHTML =
      '<span class="material-symbols-outlined text-[18px]">' +
      (tone === 'error' ? 'error' : 'check_circle') +
      '</span><span></span>';
    el.lastElementChild.textContent = message;
    el.classList.add('is-visible');
    if (toastTimer) global.clearTimeout(toastTimer);
    toastTimer = global.setTimeout(function () {
      el.classList.remove('is-visible');
    }, 3200);
  }

  /* ---------------- 头像灯箱 ---------------- */
  function ensureLightbox() {
    var box = doc.querySelector('.site-lightbox');
    if (box) return box;
    box = doc.createElement('div');
    box.className = 'site-lightbox';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', '头像大图');
    box.innerHTML =
      '<figure class="flex flex-col items-center gap-4">' +
      '<img alt="头像大图"/>' +
      '<figcaption class="font-label-code text-label-code text-on-primary-container"></figcaption>' +
      '</figure>';
    box.addEventListener('click', function () {
      box.classList.remove('is-open');
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') box.classList.remove('is-open');
    });
    doc.body.appendChild(box);
    return box;
  }

  function openLightbox(src, caption) {
    if (!src) return;
    var box = ensureLightbox();
    var img = box.querySelector('img');
    var cap = box.querySelector('figcaption');
    img.src = src;
    cap.textContent = caption || '';
    box.classList.add('is-open');
  }

  /* ---------------- 头像渲染 ---------------- */
  function avatarUrl(profile) {
    if (!profile) return SITE.defaultAvatar || '';
    var path = profile.avatar_path || profile.avatar_url || '';
    if (!path) return SITE.defaultAvatar || '';
    var version = profile.avatar_updated_at || '';
    if (global.SB && global.SB.publicAvatarUrl) {
      return global.SB.publicAvatarUrl(path, version);
    }
    return path;
  }

  /**
   * 绑定头像交互
   * @param {HTMLImageElement} img
   * @param {object} profile
   */
  function bindAvatar(img, profile) {
    if (!img) return;
    var src = avatarUrl(profile);
    img.src = src;
    var host = img.closest('[data-avatar-host]') || img.parentElement;
    if (host) host.dataset.avatarSrc = src;

    if (img.dataset.avatarBound === '1') return;
    img.dataset.avatarBound = '1';

    var trigger = img.closest('.avatar-trigger') || host;
    if (trigger && trigger.tagName !== 'A') {
      trigger.addEventListener('click', function (e) {
        if (trigger.tagName === 'A') return;
        e.preventDefault();
        var name = (profile && (profile.name || '')) || '';
        var role = (profile && (profile.role || '')) || '';
        openLightbox(src, [name, role].filter(Boolean).join(' · '));
      });
    }
  }

  /* ---------------- 本人状态 ---------------- */
  async function initOwnerState() {
    var SB = global.SB;
    if (!SB || !SB.isConfigured()) {
      doc.body.classList.remove('is-owner');
      applyEditableLinks(false);
      return { isOwner: false };
    }
    try {
      var session = await SB.getSession();
      var user = session ? session.user : null;
      var owner = false;
      if (user) {
        owner = SB.checkOwner ? await SB.checkOwner() : SB.isOwner(user);
      }
      doc.body.classList.toggle('is-owner', owner);
      applyEditableLinks(owner);
      return { isOwner: owner, user: user };
    } catch (e) {
      applyEditableLinks(false);
      return { isOwner: false };
    }
  }

  function applyEditableLinks(isOwner) {
    var nodes = doc.querySelectorAll('[data-admin-link]');
    Array.prototype.forEach.call(nodes, function (node) {
      if (isOwner) {
        node.setAttribute('href', 'admin.html');
        node.removeAttribute('aria-hidden');
        node.removeAttribute('tabindex');
      } else {
        node.setAttribute('href', '#');
        node.setAttribute('aria-hidden', 'true');
        node.setAttribute('tabindex', '-1');
      }
    });
  }

  /* ---------------- 滚动显现 ---------------- */
  function initReveal(root) {
    var scope = root || doc;
    var items = scope.querySelectorAll('.reveal:not(.is-visible)');
    if (!items.length) return;
    if (!('IntersectionObserver' in global)) {
      Array.prototype.forEach.call(items, function (el) {
        el.classList.add('is-visible');
      });
      return;
    }
    var io = new global.IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
    );
    Array.prototype.forEach.call(items, function (el) {
      io.observe(el);
    });
  }

  /* ---------------- 导航高亮 ---------------- */
  function initSectionNav() {
    var links = doc.querySelectorAll('[data-section-link]');
    if (!links.length || !('IntersectionObserver' in global)) return;
    var map = {};
    Array.prototype.forEach.call(links, function (link) {
      var id = link.getAttribute('href').replace('#', '');
      var section = doc.getElementById(id);
      if (section) map[id] = { link: link, section: section };
    });
    var io = new global.IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          var item = map[entry.target.id];
          if (!item) return;
          if (entry.isIntersecting) {
            Array.prototype.forEach.call(links, function (l) {
              l.classList.remove('bg-primary-container', 'text-on-primary', 'font-bold');
              l.classList.add('text-on-surface-variant');
            });
            item.link.classList.remove('text-on-surface-variant');
            item.link.classList.add('bg-primary-container', 'text-on-primary', 'font-bold');
          }
        });
      },
      { rootMargin: '-45% 0px -50% 0px' }
    );
    Object.keys(map).forEach(function (id) {
      io.observe(map[id].section);
    });
  }

  /* ---------------- 状态色 ---------------- */
  function statusToneClass(tone) {
    if (tone === 'primary') return 'text-primary';
    if (tone === 'neutral') return 'text-on-surface-variant';
    return 'text-emerald-700';
  }

  function statusDotClass(tone) {
    if (tone === 'primary') return 'bg-primary';
    if (tone === 'neutral') return 'bg-outline';
    return 'bg-emerald-500';
  }

  /* ---------------- 小工具 ---------------- */
  function qs(sel, root) {
    return (root || doc).querySelector(sel);
  }

  function qsa(sel, root) {
    return Array.prototype.slice.call((root || doc).querySelectorAll(sel));
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(url) {
    var value = String(url || '').trim();
    if (!value) return '';
    if (/^(https?:|mailto:|tel:|\/|\.\/|[\w-]+\.html)/i.test(value)) return value;
    return '';
  }

  function projectHref(project) {
    if (!project) return '#projects';
    var lang = global.I18n ? global.I18n.getLang() : 'zh';
    // 中文走手写专属页；英文走通用模板（专属页正文只有中文）
    if (lang === 'zh' && project.detail_type === 'static' && project.static_file) {
      return project.static_file;
    }
    return 'project.html?id=' + encodeURIComponent(project.slug || '');
  }

  /* 图标字体缺失兜底：宁可隐藏图标，也不要显示 verified / mail 这类文字 */
  function guardIconFont() {
    if (!doc.fonts || !doc.fonts.ready) return;
    doc.fonts.ready.then(function () {
      var ok = false;
      try {
        ok = doc.fonts.check('24px "Material Symbols Outlined"');
      } catch (e) {
        ok = false;
      }
      doc.documentElement.classList.toggle('icon-font-missing', !ok);
    }).catch(function () {
      /* ignore */
    });
  }

  /* ---------------- 访问计数（静默上报，前台不展示） ----------------
     只在公开页上报；本地预览与后台页不计入；同一会话内同一页面只计一次。
     未执行 page_views SQL 时静默失败，不影响页面渲染。 */
  function trackPageview() {
    var SB = global.SB;
    if (!SB || !SB.isConfigured || !SB.isConfigured() || !SB.getClient) return;

    var loc = global.location || {};
    if (/^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])$/i.test(loc.hostname || '')) return;

    var path = String(loc.pathname || '/');
    if (/admin\.html$/i.test(path)) return;

    var key = 'zxb:pv:' + path;
    try {
      if (global.sessionStorage.getItem(key)) return;
    } catch (e) {
      /* 隐私模式：照常上报，不做去重 */
    }

    var client = SB.getClient();
    if (!client) return;

    client
      .rpc('track_view', { p_path: path })
      .then(function (res) {
        if (res && res.error) return;
        try {
          global.sessionStorage.setItem(key, '1');
        } catch (e) {
          /* ignore */
        }
      })
      .catch(function () {
        /* 静默失败 */
      });
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', guardIconFont);
    doc.addEventListener('DOMContentLoaded', trackPageview);
  } else {
    guardIconFont();
    trackPageview();
  }

  global.Shell = {
    toast: toast,
    ensureLightbox: ensureLightbox,
    openLightbox: openLightbox,
    avatarUrl: avatarUrl,
    bindAvatar: bindAvatar,
    initOwnerState: initOwnerState,
    initReveal: initReveal,
    initSectionNav: initSectionNav,
    statusToneClass: statusToneClass,
    statusDotClass: statusDotClass,
    projectHref: projectHref,
    qs: qs,
    qsa: qsa,
    escapeHtml: escapeHtml,
    safeUrl: safeUrl,
    trackPageview: trackPageview,
  };
})(window);
