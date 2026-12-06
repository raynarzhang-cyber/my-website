/* ============================================================
   后台管理控制台
   - 登录门禁：未登录只渲染登录卡，登录后进入控制台
   - 所有写入由 Supabase RLS 的 is_owner() 二次校验
   - 访客即使直接访问 admin.html 也只能看到登录页
   ============================================================ */

(function (global) {
  'use strict';

  var doc = global.document;
  var SB = global.SB;
  var Shell = global.Shell;
  var client = null;

  var state = {
    profile: null,
    projects: [],
    experiences: [],
    skills: [],
    certifications: [],
    editingProject: null,
    editingExp: null,
    editingSkill: null,
    sections: [],
    sectionsEn: [],
    hasSession: false,
  };

  /* ---------------- 基础工具 ---------------- */
  function $(sel, root) {
    return (root || doc).querySelector(sel);
  }

  function $$(sel, root) {
    return Array.prototype.slice.call((root || doc).querySelectorAll(sel));
  }

  function esc(v) {
    return Shell.escapeHtml(v);
  }

  function toast(msg, tone) {
    Shell.toast(msg, tone);
  }

  function fail(err, fallback) {
    var msg = err ? (SB.errorMessage ? SB.errorMessage(err) : err.message) : fallback;
    toast(msg || fallback || '操作失败', 'error');
    console.error('[admin]', err);
  }

  function setPath(obj, path, value) {
    var parts = path.split('.');
    var cursor = obj;
    for (var i = 0; i < parts.length - 1; i++) {
      var key = parts[i];
      if (cursor[key] == null || typeof cursor[key] !== 'object') {
        cursor[key] = /^\d+$/.test(parts[i + 1]) ? [] : {};
      }
      cursor = cursor[key];
    }
    cursor[parts[parts.length - 1]] = value;
  }

  function getPath(obj, path) {
    return path.split('.').reduce(function (acc, key) {
      return acc == null ? undefined : acc[key];
    }, obj);
  }

  function collectFields(scope) {
    var out = {};
    $$('[data-field]', scope).forEach(function (node) {
      var key = node.getAttribute('data-field');
      var value = node.type === 'checkbox' ? node.checked : node.value;
      setPath(out, key, value);
    });
    return out;
  }

  function fillFields(scope, data) {
    $$('[data-field]', scope).forEach(function (node) {
      var value = getPath(data, node.getAttribute('data-field'));
      if (node.type === 'checkbox') {
        node.checked = !!value;
      } else {
        node.value = value == null ? '' : value;
      }
    });
  }

  function splitList(text) {
    return String(text || '')
      .split(/[,，\n]/)
      .map(function (s) {
        return s.trim();
      })
      .filter(Boolean);
  }

  function toInt(value, fallback) {
    var n = parseInt(value, 10);
    return isNaN(n) ? fallback : n;
  }

  function openDrawer(id) {
    var d = doc.getElementById(id);
    if (!d) return;
    d.classList.remove('hidden');
    doc.body.style.overflow = 'hidden';
  }

  /* 中英文面板切换：作用域内 [data-lang-pane] / [data-lang-tab] */
  function switchLangPane(root, lang) {
    var scope = typeof root === 'string' ? $(root) : root || doc;
    if (!scope || !scope.querySelectorAll) return;
    Array.prototype.forEach.call(scope.querySelectorAll('[data-lang-pane]'), function (pane) {
      pane.classList.toggle('hidden', pane.getAttribute('data-lang-pane') !== lang);
    });
    Array.prototype.forEach.call(scope.querySelectorAll('[data-lang-tab]'), function (btn) {
      var active = btn.getAttribute('data-lang-tab') === lang;
      btn.classList.toggle('bg-primary', active);
      btn.classList.toggle('text-on-primary', active);
      btn.classList.toggle('text-on-surface-variant', !active);
    });
  }

  function closeDrawer(id) {
    var d = doc.getElementById(id);
    if (!d) return;
    d.classList.add('hidden');
    doc.body.style.overflow = '';
  }

  /* ---------------- 登录门禁 ---------------- */
  function showGate(message) {
    state.hasSession = false;
    var gate = $('#auth-gate');
    var shell = $('#admin-shell');
    if (gate) gate.classList.remove('hidden');
    if (shell) shell.classList.add('hidden');
    var err = $('#auth-error');
    if (err) {
      if (message) {
        err.textContent = message;
        err.classList.remove('hidden');
      } else {
        err.classList.add('hidden');
      }
    }
  }

  function showConsole() {
    state.hasSession = true;
    var gate = $('#auth-gate');
    var shell = $('#admin-shell');
    if (gate) gate.classList.add('hidden');
    if (shell) shell.classList.remove('hidden');
  }

  async function handleLogin(e) {
    e.preventDefault();
    var email = $('#auth-email').value.trim();
    var password = $('#auth-password').value;
    var btn = $('#auth-submit');
    if (!email || !password) {
      showGate('请填写邮箱与密码');
      return;
    }
    btn.disabled = true;
    btn.classList.add('opacity-60');
    var res = await SB.signIn(email, password);
    btn.disabled = false;
    btn.classList.remove('opacity-60');
    if (!res.ok) {
      showGate(res.message);
      return;
    }
    var user = res.user;
    if (user && !(await SB.checkOwner(user))) {
      await SB.signOut();
      showGate('该账号不是站点所有者，无法进入后台');
      return;
    }
    showGate(null);
    await enterConsole();
  }

  async function handleLogout() {
    await SB.signOut();
    global.location.reload();
  }

  /* ---------------- 数据读写 ---------------- */
  async function loadAll() {
    var results = await Promise.all([
      client.from('profile').select('*').eq('id', 1).maybeSingle(),
      client.from('projects').select('*').order('sort_order', { ascending: true }).order('idx', { ascending: true }),
      client.from('experiences').select('*').order('sort_order', { ascending: true }),
      client.from('skills').select('*').order('sort_order', { ascending: true }),
      client.from('certifications').select('*').order('sort_order', { ascending: true }),
    ]);

    var firstError = results.filter(function (r) {
      return r.error;
    })[0];
    if (firstError) throw firstError.error;

    state.profile = results[0].data || { id: 1 };
    state.projects = results[1].data || [];
    state.experiences = results[2].data || [];
    state.skills = results[3].data || [];
    state.certifications = results[4].data || [];
  }

  /* ---------------- 渲染：概览 ---------------- */
  function renderStats() {
    var p = $('#stat-projects');
    var e = $('#stat-experiences');
    var s = $('#stat-skills');
    var sync = $('#stat-sync');
    if (p) p.textContent = state.projects.length + ' 个案例';
    if (e) e.textContent = state.experiences.length + ' 段经历';
    if (s) s.textContent = state.skills.length + ' 项技能';
    if (sync) sync.textContent = '已同步';
    var label = $('#source-label');
    if (label) label.textContent = 'Supabase / Live';
    var dot = $('#source-dot');
    if (dot) dot.className = 'w-2 h-2 rounded-full bg-primary';
  }

  /* ---------------- 渲染：今日访问 ---------------- */
  async function loadViewStats() {
    var host = $('#stat-views');
    var note = $('#stat-views-note');
    if (!host) return;
    host.textContent = '—';
    if (note) note.textContent = '统计中…';
    try {
      var res = await client.rpc('view_stats');
      if (res.error) throw res.error;
      var stats = res.data || {};
      host.textContent = (stats.today || 0) + ' 次';
      if (note) note.textContent = '昨日 ' + (stats.yesterday || 0) + ' 次 · 近 7 日 ' + (stats.last7 || 0) + ' 次';
    } catch (err) {
      host.textContent = '未启用';
      if (note) note.textContent = '需先执行 page-views 脚本';
    }
  }

  /* ---------------- 渲染：基本信息 ---------------- */
  function renderProfile() {
    var p = state.profile || {};
    fillFields($('#tab-profile'), p);

    var avatar = $('#profile-avatar');
    if (avatar) avatar.src = Shell.avatarUrl(p);
    var top = $('#top-avatar');
    if (top) top.src = Shell.avatarUrl(p);

    var dot = $('#avatar-dot');
    if (dot) {
      dot.className =
        'avatar-status-dot absolute bottom-1 right-1 w-4 h-4 rounded-full border-2 border-surface-container-lowest ' +
        Shell.statusDotClass(p.status_tone || 'emerald');
    }

    renderPoints();
    renderPoints('#points-editor-en', p.hero_points_en || []);
    renderKpis();
    renderKpis('#kpi-editor-en', p.kpis_en || []);
  }

  function renderPoints(hostSel, list) {
    var host = $(hostSel || '#points-editor');
    if (!host) return;
    var points = Array.isArray(list)
      ? list
      : Array.isArray(state.profile && state.profile.hero_points)
        ? state.profile.hero_points
        : [];
    host.innerHTML = points
      .map(function (pt, i) {
        return (
          '<div class="flex items-center gap-space-xs" data-point-row="' +
          i +
          '">' +
          '<input type="text" data-point-icon value="' +
          esc(pt.icon || 'insights') +
          '" class="w-24 px-space-xs py-1.5 bg-surface-container-low font-label-code text-label-code focus:outline-none focus:ring-2 focus:ring-primary" placeholder="icon" />' +
          '<input type="text" data-point-text value="' +
          esc(pt.text || '') +
          '" class="flex-1 px-space-xs py-1.5 bg-surface-container-low font-body-sm text-body-sm focus:outline-none focus:ring-2 focus:ring-primary" placeholder="标签文案" />' +
          '<button type="button" data-point-remove class="w-8 h-8 flex items-center justify-center text-on-surface-variant hover:text-error">' +
          '<span class="material-symbols-outlined text-[16px]">close</span></button>' +
          '</div>'
        );
      })
      .join('');
    if (!points.length) {
      host.innerHTML =
        '<p class="font-body-sm text-body-sm text-on-surface-variant">暂无标签，点击右上角「+ 添加」。</p>';
    }
  }

  function collectPoints(hostSel) {
    return $$((hostSel || '#points-editor') + ' [data-point-row]').map(function (row) {
      return {
        icon: row.querySelector('[data-point-icon]').value.trim() || 'insights',
        text: row.querySelector('[data-point-text]').value.trim(),
      };
    }).filter(function (pt) {
      return pt.text;
    });
  }

  function renderKpis(hostSel, list) {
    var host = $(hostSel || '#kpi-editor');
    if (!host) return;
    var kpis = Array.isArray(list)
      ? list
      : Array.isArray(state.profile && state.profile.kpis)
        ? state.profile.kpis
        : [];
    host.innerHTML = kpis
      .map(function (kpi, i) {
        return (
          '<div class="p-space-sm border border-outline-variant/60 space-y-space-xs" data-kpi-row="' +
          i +
          '">' +
          '<div class="flex items-center justify-between">' +
          '<span class="font-label-caps text-label-caps text-on-surface-variant uppercase">KPI 0' +
          (i + 1) +
          '</span>' +
          '<button type="button" data-kpi-remove class="text-on-surface-variant hover:text-error material-symbols-outlined text-[16px]">delete</button>' +
          '</div>' +
          '<input type="text" data-kpi-label value="' +
          esc(kpi.label || '') +
          '" class="w-full px-space-xs py-1.5 bg-surface-container-low font-label-code text-label-code focus:outline-none focus:ring-2 focus:ring-primary" placeholder="KPI-01 / 指标收敛" />' +
          '<div class="grid grid-cols-2 gap-space-xs">' +
          '<input type="text" data-kpi-value value="' +
          esc(kpi.value || '') +
          '" class="w-full px-space-xs py-1.5 bg-surface-container-low font-headline-sm text-headline-sm focus:outline-none focus:ring-2 focus:ring-primary" placeholder="8" />' +
          '<input type="text" data-kpi-icon value="' +
          esc(kpi.icon || 'insights') +
          '" class="w-full px-space-xs py-1.5 bg-surface-container-low font-label-code text-label-code focus:outline-none focus:ring-2 focus:ring-primary" placeholder="icon" />' +
          '</div>' +
          '<textarea data-kpi-caption rows="2" class="w-full px-space-xs py-1.5 bg-surface-container-low font-body-sm text-body-sm focus:outline-none focus:ring-2 focus:ring-primary" placeholder="指标说明">' +
          esc(kpi.caption || '') +
          '</textarea>' +
          '<select data-kpi-tone class="w-full px-space-xs py-1.5 bg-surface-container-low font-label-code text-label-code focus:outline-none focus:ring-2 focus:ring-primary">' +
          '<option value="ink"' +
          (kpi.tone === 'primary' ? '' : ' selected') +
          '>墨黑数字</option>' +
          '<option value="primary"' +
          (kpi.tone === 'primary' ? ' selected' : '') +
          '>钴蓝数字</option>' +
          '</select>' +
          '</div>'
        );
      })
      .join('');
    if (!kpis.length) {
      host.innerHTML =
        '<p class="font-body-sm text-body-sm text-on-surface-variant">暂无指标，点击右上角「添加指标」。</p>';
    }
  }

  function collectKpis(hostSel) {
    return $$((hostSel || '#kpi-editor') + ' [data-kpi-row]').map(function (row) {
      return {
        label: row.querySelector('[data-kpi-label]').value.trim(),
        value: row.querySelector('[data-kpi-value]').value.trim(),
        icon: row.querySelector('[data-kpi-icon]').value.trim() || 'insights',
        caption: row.querySelector('[data-kpi-caption]').value.trim(),
        tone: row.querySelector('[data-kpi-tone]').value,
      };
    }).filter(function (k) {
      return k.value;
    });
  }

  async function saveProfile() {
    var payload = collectFields($('#tab-profile'));
    payload.hero_points = collectPoints();
    payload.hero_points_en = collectPoints('#points-editor-en');
    payload.kpis = collectKpis();
    payload.kpis_en = collectKpis('#kpi-editor-en');
    payload.id = 1;
    var res = await client.from('profile').upsert(payload);
    if (res.error) return fail(res.error, '保存失败');
    var now = new Date();
    var stamp = $('#profile-saved-at');
    if (stamp) stamp.textContent = '最后保存：' + now.toLocaleTimeString('zh-CN');
    await ContentInvalidate();
    await refreshData();
    toast('基本信息已保存并同步到公开主页');
  }

  async function ContentInvalidate() {
    if (global.ContentStore) global.ContentStore.clearCache();
  }

  /* ---------------- 连接自检 ---------------- */
  function connLine(label, ok, detail) {
    return (
      '<div class="flex items-start gap-space-xs">' +
      '<span class="material-symbols-outlined text-[16px] ' +
      (ok ? 'text-emerald-600' : 'text-error') +
      '">' +
      (ok ? 'check_circle' : 'error') +
      '</span>' +
      '<div class="font-body-sm text-body-sm leading-snug">' +
      '<span class="font-semibold text-on-surface">' +
      esc(label) +
      '</span>' +
      '<span class="text-on-surface-variant"> · ' +
      esc(detail) +
      '</span></div></div>'
    );
  }

  async function runConnCheck() {
    var host = $('#conn-result');
    if (!host || !client) return;
    host.innerHTML =
      '<p class="font-body-sm text-body-sm text-on-surface-variant">检查中…</p>';

    var rows = [];
    var user = null;
    try {
      user = await SB.getUser();
    } catch (e) {
      user = null;
    }
    rows.push(['登录账号', !!user, user ? user.email || '' : '未登录']);

    var owner = false;
    var ownerDetail = '';
    try {
      var r = await client.rpc('is_owner');
      if (r.error) {
        ownerDetail = r.error.message;
      } else {
        owner = r.data === true;
        ownerDetail = owner
          ? '当前账号已在 site_owner 白名单'
          : '当前账号不在 site_owner 白名单';
      }
    } catch (e) {
      ownerDetail = e.message || '调用失败';
    }
    rows.push(['写入权限 is_owner()', owner, ownerDetail]);

    try {
      var l = await client.storage.from('avatars').list('', { limit: 1 });
      rows.push(['头像存储桶 avatars', !l.error, l.error ? l.error.message : '可访问']);
    } catch (e) {
      rows.push(['头像存储桶 avatars', false, e.message || '不可访问']);
    }

    var p = await client.from('profile').select('id').eq('id', 1).maybeSingle();
    rows.push([
      'profile 行',
      !p.error && !!p.data,
      p.error ? p.error.message : p.data ? '存在' : '不存在，保存基本信息会自动创建',
    ]);

    var html = rows
      .map(function (row) {
        return connLine(row[0], row[1], row[2]);
      })
      .join('');
    if (!owner) {
      html +=
        '<div class="p-space-xs bg-error-container/30 font-body-sm text-body-sm text-on-surface">' +
        '修复写入权限：在 Supabase → SQL Editor 执行 ' +
        '<code class="font-label-code">insert into public.site_owner(email) values (\'你的登录邮箱\') on conflict do nothing;</code>' +
        '</div>';
    }
    host.innerHTML = html;
  }

  /* ---------------- 渲染：项目 ---------------- */
  function renderProjects() {
    var host = $('#projects-list');
    if (!host) return;
    if (!state.projects.length) {
      host.innerHTML =
        '<p class="p-space-md bg-surface-container-low font-body-sm text-body-sm text-on-surface-variant">还没有项目案例，点击右上角「新增项目」开始。</p>';
      return;
    }
    host.innerHTML = state.projects
      .map(function (p) {
        var idx = String(p.idx || 1).padStart(2, '0');
        var detailLabel =
          p.detail_type === 'static'
            ? '专属页'
            : '通用模板';
        return (
          '<div class="p-space-md bg-surface-container-low flex flex-col md:flex-row md:items-center justify-between gap-space-md">' +
          '<div class="flex items-start gap-space-md">' +
          '<span class="font-headline-sm text-headline-sm text-primary font-bold">' +
          esc(idx) +
          '</span>' +
          '<div class="space-y-space-xs">' +
          '<div class="flex items-center gap-space-xs flex-wrap">' +
          '<h3 class="font-headline-sm text-headline-sm text-on-surface">' +
          esc(p.title || '') +
          '</h3>' +
          '<span class="font-label-code text-label-code px-2 py-0.5 ' +
          (p.is_published ? 'bg-primary-fixed text-primary' : 'bg-surface-container-highest text-on-surface-variant') +
          ' font-medium">' +
          (p.is_published ? '线上展示中' : '已下架') +
          '</span>' +
          '<span class="font-label-code text-label-code text-on-surface-variant">' +
          esc(detailLabel) +
          '</span>' +
          (p.timeframe
            ? '<span class="font-label-code text-label-code text-on-surface-variant">' + esc(p.timeframe) + '</span>'
            : '') +
          '</div>' +
          '<p class="font-body-sm text-body-sm text-on-surface-variant max-w-3xl">' +
          esc(p.summary || '') +
          '</p>' +
          '<div class="flex items-center gap-space-xs flex-wrap font-label-code text-label-code text-on-surface-variant">' +
          '<span>/' +
          esc(p.slug || '') +
          '</span>' +
          (p.external_url ? '<span class="text-primary">外链已设置</span>' : '') +
          '</div>' +
          '</div>' +
          '</div>' +
          '<div class="flex items-center gap-space-xs self-end md:self-center">' +
          '<a href="' +
          esc(Shell.projectHref(p)) +
          '" target="_blank" rel="noopener" class="p-2 bg-surface-container-lowest text-on-surface hover:text-primary" title="预览">' +
          '<span class="material-symbols-outlined text-[18px]">open_in_new</span></a>' +
          '<button type="button" data-project-edit="' +
          esc(p.id) +
          '" class="p-2 bg-surface-container-lowest text-on-surface hover:text-primary" title="编辑">' +
          '<span class="material-symbols-outlined text-[18px]">edit</span></button>' +
          '<button type="button" data-project-toggle="' +
          esc(p.id) +
          '" class="p-2 bg-surface-container-lowest text-on-surface hover:text-secondary" title="上下架">' +
          '<span class="material-symbols-outlined text-[18px]">' +
          (p.is_published ? 'visibility_off' : 'visibility') +
          '</span></button>' +
          '<button type="button" data-project-delete="' +
          esc(p.id) +
          '" class="p-2 bg-surface-container-lowest text-error hover:bg-error-container/40" title="删除">' +
          '<span class="material-symbols-outlined text-[18px]">delete</span></button>' +
          '</div>' +
          '</div>'
        );
      })
      .join('');
  }

  function renderSectionsEditor(hostSel, list) {
    var host = $(hostSel || '#sections-editor');
    var sections = list || state.sections;
    if (!host) return;
    var label = hostSel === '#sections-editor-en' ? 'Section' : '章节';
    host.innerHTML = sections
      .map(function (sec, i) {
        var points = (sec.points || [])
          .map(function (pt) {
            return (pt.label || '') + '|' + (pt.text || '');
          })
          .join('\n');
        var metrics = (sec.metrics || [])
          .map(function (m) {
            return (m.value || '') + '|' + (m.label || '') + '|' + (m.caption || '');
          })
          .join('\n');
        return (
          '<div class="border border-outline-variant/60 p-space-sm space-y-space-xs" data-section-row="' +
          i +
          '">' +
          '<div class="flex items-center justify-between">' +
          '<span class="font-label-code text-label-code text-primary font-bold">' +
          label +
          ' 0' +
          (i + 1) +
          '</span>' +
          '<div class="flex items-center gap-space-xs">' +
          '<button type="button" data-section-up class="material-symbols-outlined text-[16px] text-on-surface-variant hover:text-primary">arrow_upward</button>' +
          '<button type="button" data-section-down class="material-symbols-outlined text-[16px] text-on-surface-variant hover:text-primary">arrow_downward</button>' +
          '<button type="button" data-section-remove class="material-symbols-outlined text-[16px] text-on-surface-variant hover:text-error">delete</button>' +
          '</div>' +
          '</div>' +
          '<div class="grid grid-cols-1 md:grid-cols-2 gap-space-xs">' +
          '<input type="text" data-sec-title value="' +
          esc(sec.title || '') +
          '" class="w-full px-space-xs py-1.5 bg-surface-container-low font-body-sm text-body-sm focus:outline-none focus:ring-2 focus:ring-primary" placeholder="章节标题" />' +
          '<input type="text" data-sec-kicker value="' +
          esc(sec.kicker || '') +
          '" class="w-full px-space-xs py-1.5 bg-surface-container-low font-label-code text-label-code focus:outline-none focus:ring-2 focus:ring-primary" placeholder="01 / CONTEXT" />' +
          '</div>' +
          '<textarea data-sec-html rows="4" class="w-full px-space-xs py-1.5 bg-surface-container-low font-body-sm text-body-sm focus:outline-none focus:ring-2 focus:ring-primary" placeholder="正文，可用 <p> <strong> <ul> 等基础排版标签">' +
          esc(sec.html || '') +
          '</textarea>' +
          '<div class="grid grid-cols-1 md:grid-cols-2 gap-space-xs">' +
          '<textarea data-sec-points rows="2" class="w-full px-space-xs py-1.5 bg-surface-container-low font-label-code text-label-code focus:outline-none focus:ring-2 focus:ring-primary" placeholder="要点，每行：标签|内容">' +
          esc(points) +
          '</textarea>' +
          '<textarea data-sec-metrics rows="2" class="w-full px-space-xs py-1.5 bg-surface-container-low font-label-code text-label-code focus:outline-none focus:ring-2 focus:ring-primary" placeholder="指标，每行：数值|标签|说明">' +
          esc(metrics) +
          '</textarea>' +
          '</div>' +
          '</div>'
        );
      })
      .join('');
    if (!sections.length) {
      host.innerHTML =
        '<p class="font-body-sm text-body-sm text-on-surface-variant">' +
        (label === 'Section'
          ? 'No sections yet. Use “Add section” below to write the English body.'
          : '还没有章节。点击下方「添加章节」开始撰写详情页正文。') +
        '</p>';
    }
  }

  function rowsToPairs(rows) {
    return String(rows || '')
      .split('\n')
      .map(function (line) {
        return line.trim();
      })
      .filter(Boolean);
  }

  function readSectionsEditor(hostSel) {
    return $$((hostSel || '#sections-editor') + ' [data-section-row]').map(function (row) {
      var points = rowsToPairs(row.querySelector('[data-sec-points]').value).map(function (line) {
        var parts = line.split('|');
        return { label: (parts[0] || '').trim(), text: (parts[1] || '').trim() };
      });
      var metrics = rowsToPairs(row.querySelector('[data-sec-metrics]').value).map(function (line) {
        var parts = line.split('|');
        return {
          value: (parts[0] || '').trim(),
          label: (parts[1] || '').trim(),
          caption: (parts[2] || '').trim(),
        };
      });
      var title = row.querySelector('[data-sec-title]').value.trim();
      return {
        id:
          (title ? title.replace(/[^\w\u4e00-\u9fa5]+/g, '-').slice(0, 24) : '') ||
          'section-' + (Math.random().toString(36).slice(2, 7)),
        kicker: row.querySelector('[data-sec-kicker]').value.trim(),
        title: title,
        html: row.querySelector('[data-sec-html]').value,
        points: points,
        metrics: metrics,
      };
    });
  }

  function openProjectDrawer(project) {
    state.editingProject = project || null;
    state.sections = project && project.content && Array.isArray(project.content.sections)
      ? JSON.parse(JSON.stringify(project.content.sections))
      : [];
    state.sectionsEn =
      project && project.content_en && Array.isArray(project.content_en.sections)
        ? JSON.parse(JSON.stringify(project.content_en.sections))
        : [];

    var title = $('#project-drawer-title');
    if (title) title.textContent = project ? '编辑项目' : '新增项目';
    var del = $('#project-delete');
    if (del) del.classList.toggle('hidden', !project);

    var content = (project && project.content) || {};
    $('#pf-title').value = project ? project.title || '' : '';
    $('#pf-slug').value = project ? project.slug || '' : '';
    $('#pf-idx').value = project ? project.idx || state.projects.length + 1 : state.projects.length + 1;
    $('#pf-summary').value = project ? project.summary || '' : '';
    $('#pf-tags').value = project && Array.isArray(project.tags) ? project.tags.join(', ') : '';
    $('#pf-year').value = project ? project.year || '' : new Date().getFullYear();
    $('#pf-timeframe').value = project ? project.timeframe || '' : '';
    $('#pf-order').value = project ? project.sort_order || 0 : (state.projects.length + 1) * 10;
    $('#pf-detail-type').value = project ? project.detail_type || 'template' : 'template';
    $('#pf-static-file').value = project ? project.static_file || '' : '';
    $('#pf-external').value = project ? project.external_url || '' : '';
    $('#pf-published').checked = project ? !!project.is_published : true;
    $('#pf-badges').value = Array.isArray(content.badges) ? content.badges.join(', ') : '';
    $('#pf-lead').value = content.summary_lead || '';
    var meta = content.meta || {};
    $('#pf-meta-timeline') && ($('#pf-meta-timeline').value = meta.timeline || '');
    $('#pf-meta-role') && ($('#pf-meta-role').value = meta.role || '');
    $('#pf-meta-stack') && ($('#pf-meta-stack').value = meta.stack || '');
    $('#pf-meta-link') && ($('#pf-meta-link').value = meta.link || '');

    var enContent = (project && project.content_en) || {};
    var enMeta = enContent.meta || {};
    $('#pf-title-en') && ($('#pf-title-en').value = project ? project.title_en || '' : '');
    $('#pf-summary-en') && ($('#pf-summary-en').value = project ? project.summary_en || '' : '');
    $('#pf-outcome') && ($('#pf-outcome').value = project ? project.outcome || '' : '');
    $('#pf-outcome-en') && ($('#pf-outcome-en').value = project ? project.outcome_en || '' : '');
    $('#pf-tags-en') &&
      ($('#pf-tags-en').value = project && Array.isArray(project.tags_en) ? project.tags_en.join(', ') : '');
    $('#pf-badges-en') &&
      ($('#pf-badges-en').value = Array.isArray(enContent.badges) ? enContent.badges.join(', ') : '');
    $('#pf-lead-en') && ($('#pf-lead-en').value = enContent.summary_lead || '');
    ['timeline', 'role', 'stack', 'link'].forEach(function (key) {
      var node = $('#pf-meta-' + key + '-en');
      if (node) node.value = enMeta[key] || '';
    });

    switchLangPane('#project-drawer', 'zh');
    toggleStaticField();
    renderSectionsEditor();
    renderSectionsEditor('#sections-editor-en', state.sectionsEn);
    openDrawer('project-drawer');
  }

  function toggleStaticField() {
    var type = $('#pf-detail-type').value;
    var wrap = $('#pf-static-wrap');
    if (wrap) wrap.classList.toggle('hidden', type !== 'static');
  }

  async function saveProject() {
    var title = $('#pf-title').value.trim();
    var slug = $('#pf-slug').value.trim().toLowerCase();
    if (!title) return toast('请填写项目标题', 'error');
    if (!slug) return toast('请填写 URL 标识（slug）', 'error');
    if (!/^[a-z0-9-]+$/.test(slug)) {
      return toast('URL 标识只能包含小写字母、数字与连字符', 'error');
    }

    // 保留 content 中未被表单覆盖的字段（如专属静态页的 preview 速览数据）
    var baseContent =
      state.editingProject && state.editingProject.content
        ? JSON.parse(JSON.stringify(state.editingProject.content))
        : {};
    var content = Object.assign({}, baseContent, {
      badges: splitList($('#pf-badges').value),
      summary_lead: $('#pf-lead').value.trim(),
      meta: {
        timeline: ($('#pf-meta-timeline') || {}).value || '',
        role: ($('#pf-meta-role') || {}).value || '',
        stack: ($('#pf-meta-stack') || {}).value || '',
        link: ($('#pf-meta-link') || {}).value || '',
      },
      sections: readSectionsEditor(),
    });

    var baseEn =
      state.editingProject && state.editingProject.content_en
        ? JSON.parse(JSON.stringify(state.editingProject.content_en))
        : {};
    var contentEn = Object.assign({}, baseEn, {
      badges: splitList(($('#pf-badges-en') || {}).value),
      summary_lead: (($('#pf-lead-en') || {}).value || '').trim(),
      meta: {
        timeline: ($('#pf-meta-timeline-en') || {}).value || '',
        role: ($('#pf-meta-role-en') || {}).value || '',
        stack: ($('#pf-meta-stack-en') || {}).value || '',
        link: ($('#pf-meta-link-en') || {}).value || '',
      },
      sections: readSectionsEditor('#sections-editor-en'),
    });

    var payload = {
      slug: slug,
      idx: toInt($('#pf-idx').value, 1),
      title: title,
      title_en: (($('#pf-title-en') || {}).value || '').trim(),
      summary: $('#pf-summary').value.trim(),
      summary_en: (($('#pf-summary-en') || {}).value || '').trim(),
      tags: splitList($('#pf-tags').value),
      tags_en: splitList(($('#pf-tags-en') || {}).value),
      outcome: (($('#pf-outcome') || {}).value || '').trim(),
      outcome_en: (($('#pf-outcome-en') || {}).value || '').trim(),
      year: $('#pf-year').value.trim(),
      timeframe: $('#pf-timeframe').value.trim(),
      detail_type: $('#pf-detail-type').value,
      static_file: $('#pf-static-file').value.trim(),
      external_url: $('#pf-external').value.trim(),
      is_published: $('#pf-published').checked,
      sort_order: toInt($('#pf-order').value, 10),
      content: content,
      content_en: contentEn,
    };

    var editing = state.editingProject;
    var res = editing
      ? await client.from('projects').update(payload).eq('id', editing.id)
      : await client.from('projects').insert(payload);

    if (res.error) return fail(res.error, '保存项目失败');
    closeDrawer('project-drawer');
    await ContentInvalidate();
    await refreshData();
    toast(editing ? '项目已更新' : '新项目已创建并上线');
  }

  async function deleteProject(id) {
    if (!global.confirm('确认删除这个项目？此操作不可撤销。')) return;
    var res = await client.from('projects').delete().eq('id', id);
    if (res.error) return fail(res.error, '删除失败');
    closeDrawer('project-drawer');
    await ContentInvalidate();
    await refreshData();
    toast('项目已删除');
  }

  async function toggleProject(id) {
    var target = state.projects.filter(function (p) {
      return p.id === id;
    })[0];
    if (!target) return;
    var res = await client
      .from('projects')
      .update({ is_published: !target.is_published })
      .eq('id', id);
    if (res.error) return fail(res.error, '更新失败');
    await ContentInvalidate();
    await refreshData();
    toast(target.is_published ? '已下架该项目' : '已重新上架该项目');
  }

  /* ---------------- 渲染：履历 ---------------- */
  function renderExperiences() {
    var host = $('#experiences-list');
    if (!host) return;
    if (!state.experiences.length) {
      host.innerHTML =
        '<p class="p-space-md bg-surface-container-low font-body-sm text-body-sm text-on-surface-variant">还没有履历，点击右上角「新增履历」。</p>';
      return;
    }
    host.innerHTML = state.experiences
      .map(function (e) {
        return (
          '<div class="p-space-md bg-surface-container-low flex flex-col md:flex-row md:items-center justify-between gap-space-md">' +
          '<div class="space-y-space-xs">' +
          '<div class="flex items-center gap-space-sm flex-wrap">' +
          '<span class="font-label-code text-label-code text-primary font-bold">' +
          esc(e.period || '') +
          '</span>' +
          '<h3 class="font-headline-sm text-headline-sm text-on-surface">' +
          esc(e.role || '') +
          '</h3>' +
          '<span class="font-body-sm text-body-sm text-on-surface-variant">' +
          esc(e.company || '') +
          '</span>' +
          '</div>' +
          '<p class="font-body-sm text-body-sm text-on-surface-variant max-w-3xl">' +
          esc(e.description || '') +
          '</p>' +
          '</div>' +
          '<div class="flex items-center gap-space-xs self-end md:self-center">' +
          '<button type="button" data-exp-edit="' +
          esc(e.id) +
          '" class="p-2 bg-surface-container-lowest text-on-surface hover:text-primary">' +
          '<span class="material-symbols-outlined text-[18px]">edit</span></button>' +
          '<button type="button" data-exp-delete="' +
          esc(e.id) +
          '" class="p-2 bg-surface-container-lowest text-error hover:bg-error-container/40">' +
          '<span class="material-symbols-outlined text-[18px]">delete</span></button>' +
          '</div>' +
          '</div>'
        );
      })
      .join('');
  }

  function openExpDrawer(exp) {
    state.editingExp = exp || null;
    var title = $('#exp-drawer-title');
    if (title) title.textContent = exp ? '编辑履历' : '新增履历';
    var del = $('#exp-delete');
    if (del) del.classList.toggle('hidden', !exp);
    $('#ef-company').value = exp ? exp.company || '' : '';
    $('#ef-role').value = exp ? exp.role || '' : '';
    $('#ef-period').value = exp ? exp.period || '' : '';
    $('#ef-order').value = exp ? exp.sort_order || 0 : (state.experiences.length + 1) * 10;
    $('#ef-description').value = exp ? exp.description || '' : '';
    $('#ef-bullets').value = exp && Array.isArray(exp.bullets) ? exp.bullets.join('\n') : '';
    $('#ef-company-en').value = exp ? exp.company_en || '' : '';
    $('#ef-role-en').value = exp ? exp.role_en || '' : '';
    $('#ef-description-en').value = exp ? exp.description_en || '' : '';
    $('#ef-bullets-en').value =
      exp && Array.isArray(exp.bullets_en) ? exp.bullets_en.join('\n') : '';
    switchLangPane('#exp-drawer', 'zh');
    openDrawer('exp-drawer');
  }

  async function saveExp() {
    var payload = {
      company: $('#ef-company').value.trim(),
      role: $('#ef-role').value.trim(),
      period: $('#ef-period').value.trim(),
      sort_order: toInt($('#ef-order').value, 10),
      description: $('#ef-description').value.trim(),
      bullets: rowsToPairs($('#ef-bullets').value),
      company_en: $('#ef-company-en').value.trim(),
      role_en: $('#ef-role-en').value.trim(),
      description_en: $('#ef-description-en').value.trim(),
      bullets_en: rowsToPairs($('#ef-bullets-en').value),
    };
    if (!payload.company || !payload.role) {
      return toast('请填写公司与职位', 'error');
    }
    var editing = state.editingExp;
    var res = editing
      ? await client.from('experiences').update(payload).eq('id', editing.id)
      : await client.from('experiences').insert(payload);
    if (res.error) return fail(res.error, '保存履历失败');
    closeDrawer('exp-drawer');
    await ContentInvalidate();
    await refreshData();
    toast(editing ? '履历已更新' : '新履历已添加');
  }

  async function deleteExp(id) {
    if (!global.confirm('确认删除这段履历？')) return;
    var res = await client.from('experiences').delete().eq('id', id);
    if (res.error) return fail(res.error, '删除失败');
    closeDrawer('exp-drawer');
    await ContentInvalidate();
    await refreshData();
    toast('履历已删除');
  }

  /* ---------------- 渲染：技能与证书 ---------------- */
  function renderSkills() {
    var host = $('#skills-list');
    if (host) {
      host.innerHTML = state.skills.length
        ? state.skills
            .map(function (s) {
              return (
                '<div class="p-space-md bg-surface-container-low flex items-center justify-between gap-space-md">' +
                '<div class="space-y-space-xs">' +
                '<div class="flex items-center gap-space-sm flex-wrap">' +
                '<span class="font-label-code text-label-code text-primary font-bold uppercase">' +
                esc(s.category || '') +
                '</span>' +
                '<h3 class="font-headline-sm text-headline-sm text-on-surface">' +
                esc(s.name || '') +
                '</h3>' +
                '<span class="font-label-code text-label-code text-on-surface-variant">' +
                esc(s.icon || '') +
                '</span>' +
                '</div>' +
                '<p class="font-body-sm text-body-sm text-on-surface-variant max-w-2xl">' +
                esc(s.subtitle || '') +
                '</p>' +
                '</div>' +
                '<div class="flex items-center gap-space-xs">' +
                '<button type="button" data-skill-edit="' +
                esc(s.id) +
                '" class="p-2 bg-surface-container-lowest text-on-surface hover:text-primary">' +
                '<span class="material-symbols-outlined text-[18px]">edit</span></button>' +
                '<button type="button" data-skill-delete="' +
                esc(s.id) +
                '" class="p-2 bg-surface-container-lowest text-error hover:bg-error-container/40">' +
                '<span class="material-symbols-outlined text-[18px]">delete</span></button>' +
                '</div>' +
                '</div>'
              );
            })
            .join('')
        : '<p class="p-space-md bg-surface-container-low font-body-sm text-body-sm text-on-surface-variant">暂无技能条目。</p>';
    }

    var certHost = $('#cert-list');
    if (certHost) {
      certHost.innerHTML = state.certifications.length
        ? state.certifications
            .map(function (c) {
              return (
                '<div class="p-space-sm bg-surface-container-low flex items-center justify-between gap-space-sm">' +
                '<div>' +
                '<div class="font-headline-sm text-headline-sm text-on-surface">' +
                esc(c.name || '') +
                '</div>' +
                '<div class="font-label-code text-label-code text-on-surface-variant">' +
                esc([c.issuer, c.year].filter(Boolean).join(' · ')) +
                '</div>' +
                '</div>' +
                '<button type="button" data-cert-delete="' +
                esc(c.id) +
                '" class="p-1 text-error hover:bg-error-container/40 material-symbols-outlined text-[16px]">delete</button>' +
                '</div>'
              );
            })
            .join('')
        : '<p class="font-body-sm text-body-sm text-on-surface-variant">暂无证书。</p>';
    }
  }

  function openSkillDrawer(skill) {
    state.editingSkill = skill || null;
    var title = $('#skill-drawer-title');
    if (title) title.textContent = skill ? '编辑技能' : '新增技能';
    var del = $('#skill-delete');
    if (del) del.classList.toggle('hidden', !skill);
    $('#sf-category').value = skill ? skill.category || '' : '';
    $('#sf-name').value = skill ? skill.name || '' : '';
    $('#sf-subtitle').value = skill ? skill.subtitle || '' : '';
    $('#sf-description').value = skill ? skill.description || '' : '';
    $('#sf-icon').value = skill ? skill.icon || 'analytics' : 'analytics';
    $('#sf-order').value = skill ? skill.sort_order || 0 : (state.skills.length + 1) * 10;
    $('#sf-category-en').value = skill ? skill.category_en || '' : '';
    $('#sf-name-en').value = skill ? skill.name_en || '' : '';
    $('#sf-subtitle-en').value = skill ? skill.subtitle_en || '' : '';
    $('#sf-description-en').value = skill ? skill.description_en || '' : '';
    switchLangPane('#skill-drawer', 'zh');
    openDrawer('skill-drawer');
  }

  async function saveSkill() {
    var payload = {
      category: $('#sf-category').value.trim(),
      name: $('#sf-name').value.trim(),
      subtitle: $('#sf-subtitle').value.trim(),
      description: $('#sf-description').value.trim(),
      icon: $('#sf-icon').value.trim() || 'analytics',
      sort_order: toInt($('#sf-order').value, 10),
      category_en: $('#sf-category-en').value.trim(),
      name_en: $('#sf-name-en').value.trim(),
      subtitle_en: $('#sf-subtitle-en').value.trim(),
      description_en: $('#sf-description-en').value.trim(),
    };
    if (!payload.name) return toast('请填写技能名称', 'error');
    var editing = state.editingSkill;
    var res = editing
      ? await client.from('skills').update(payload).eq('id', editing.id)
      : await client.from('skills').insert(payload);
    if (res.error) return fail(res.error, '保存技能失败');
    closeDrawer('skill-drawer');
    await ContentInvalidate();
    await refreshData();
    toast(editing ? '技能已更新' : '技能已添加');
  }

  async function deleteSkill(id) {
    if (!global.confirm('确认删除这项技能？')) return;
    var res = await client.from('skills').delete().eq('id', id);
    if (res.error) return fail(res.error, '删除失败');
    closeDrawer('skill-drawer');
    await ContentInvalidate();
    await refreshData();
    toast('技能已删除');
  }

  async function addCert() {
    var name = global.prompt('证书 / 认证名称：');
    if (!name || !name.trim()) return;
    var issuer = global.prompt('颁发机构（可留空）：') || '';
    var year = global.prompt('年份（可留空）：') || '';
    var res = await client.from('certifications').insert({
      name: name.trim(),
      issuer: issuer.trim(),
      year: year.trim(),
      sort_order: (state.certifications.length + 1) * 10,
    });
    if (res.error) return fail(res.error, '添加失败');
    await ContentInvalidate();
    await refreshData();
    toast('证书已添加');
  }

  async function deleteCert(id) {
    if (!global.confirm('确认删除这条证书？')) return;
    var res = await client.from('certifications').delete().eq('id', id);
    if (res.error) return fail(res.error, '删除失败');
    await ContentInvalidate();
    await refreshData();
    toast('证书已删除');
  }

  /* ---------------- 头像（实现见 assets/js/avatar-uploader.js） ---------------- */
  async function handleAvatarFile(file) {
    if (!file) return;
    var hint = $('#avatar-hint');
    var progress = $('#avatar-progress');
    var bar = $('#avatar-progress-bar');
    if (hint) hint.textContent = '正在压缩并上传…';
    if (progress) progress.classList.remove('hidden');
    if (bar) bar.style.width = '15%';

    try {
      if (!global.AvatarUploader) throw new Error('头像上传模块未加载，请刷新页面重试');
      var result = await global.AvatarUploader.upload(file, {
        onProgress: function (value) {
          if (bar) bar.style.width = value + '%';
        },
      });
      state.profile.avatar_path = result.path;
      state.profile.avatar_updated_at = result.updatedAt;
      await ContentInvalidate();
      await refreshData();
      if (hint) hint.textContent = '头像已更新，公开主页即时生效。';
      toast('头像已更新（' + Math.round(result.size / 1024) + ' KB）');
    } catch (err) {
      if (hint) hint.textContent = '上传失败：' + (err.message || '未知错误');
      fail(err, '头像上传失败');
    } finally {
      global.setTimeout(function () {
        if (progress) progress.classList.add('hidden');
        if (bar) bar.style.width = '0%';
      }, 900);
    }
  }

  async function removeAvatar() {
    if (!global.confirm('确认移除头像？将回退为默认占位图。')) return;
    try {
      if (!global.AvatarUploader) throw new Error('头像上传模块未加载，请刷新页面重试');
      await global.AvatarUploader.remove();
      state.profile.avatar_path = '';
      state.profile.avatar_updated_at = new Date().toISOString();
      await ContentInvalidate();
      await refreshData();
      toast('头像已移除');
    } catch (err) {
      fail(err, '移除失败');
    }
  }

  /* ---------------- 备份导入导出 ---------------- */
  function exportBackup() {
    var payload = {
      exported_at: new Date().toISOString(),
      profile: state.profile,
      projects: state.projects,
      experiences: state.experiences,
      skills: state.skills,
      certifications: state.certifications,
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    var url = URL.createObjectURL(blob);
    var a = doc.createElement('a');
    a.href = url;
    a.download = 'zxb-portfolio-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    doc.body.appendChild(a);
    a.click();
    doc.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast('备份已导出');
  }

  async function importBackup(file) {
    if (!file) return;
    if (!global.confirm('导入会用备份内容覆盖数据库中的项目、履历、技能与证书，确认继续？')) return;
    try {
      var text = await file.text();
      var data = JSON.parse(text);
      if (!data || (!data.projects && !data.profile)) {
        throw new Error('备份文件格式不正确');
      }

      if (data.profile) {
        var profilePayload = Object.assign({}, data.profile, { id: 1 });
        delete profilePayload.updated_at;
        var pr = await client.from('profile').upsert(profilePayload);
        if (pr.error) throw pr.error;
      }

      var collections = [
        { key: 'projects', table: 'projects' },
        { key: 'experiences', table: 'experiences' },
        { key: 'skills', table: 'skills' },
        { key: 'certifications', table: 'certifications' },
      ];

      for (var i = 0; i < collections.length; i++) {
        var c = collections[i];
        if (!Array.isArray(data[c.key])) continue;
        var del = await client.from(c.table).delete().neq('id', '00000000-0000-0000-0000-000000000000');
        if (del.error) throw del.error;
        if (!data[c.key].length) continue;
        var rows = data[c.key].map(function (row) {
          var copy = Object.assign({}, row);
          delete copy.updated_at;
          if (!copy.id) delete copy.id;
          return copy;
        });
        var ins = await client.from(c.table).insert(rows);
        if (ins.error) throw ins.error;
      }

      await ContentInvalidate();
      await refreshData();
      toast('备份已导入并生效');
    } catch (err) {
      fail(err, '导入失败');
    }
  }

  /* ---------------- 页签与事件 ---------------- */
  var TAB_LABELS = {
    'tab-profile': '基本信息',
    'tab-projects': '项目案例',
    'tab-experience': '工作履历',
    'tab-skills': '技能与认证',
  };

  function switchTab(tab) {
    if (!TAB_LABELS[tab]) tab = 'tab-profile';
    $$('.cms-tab-panel').forEach(function (panel) {
      panel.classList.toggle('hidden', panel.id !== tab);
    });
    $$('.cms-nav-btn').forEach(function (btn) {
      var active = btn.getAttribute('data-tab') === tab;
      btn.classList.toggle('bg-primary-container', active);
      btn.classList.toggle('text-on-primary', active);
      btn.classList.toggle('font-bold', active);
      btn.classList.toggle('text-on-surface-variant', !active);
    });
    var crumb = $('#breadcrumb');
    if (crumb) crumb.textContent = TAB_LABELS[tab];
    if (global.history && global.history.replaceState) {
      global.history.replaceState(null, '', '#' + tab.replace('tab-', ''));
    }
  }

  function bindEvents() {
    var authForm = $('#auth-form');
    if (authForm) authForm.addEventListener('submit', handleLogin);

    var logout = $('#logout-btn');
    if (logout) logout.addEventListener('click', handleLogout);

    $$('[data-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchTab(btn.getAttribute('data-tab'));
      });
    });

    $$('[data-close]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        closeDrawer(btn.getAttribute('data-close'));
      });
    });

    doc.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      ['project-drawer', 'exp-drawer', 'skill-drawer'].forEach(function (id) {
        var el = doc.getElementById(id);
        if (el && !el.classList.contains('hidden')) closeDrawer(id);
      });
    });

    // 基本信息
    var saveBtn = $('#profile-save');
    if (saveBtn) saveBtn.addEventListener('click', saveProfile);
    var reloadBtn = $('#profile-reload');
    if (reloadBtn) {
      reloadBtn.addEventListener('click', async function () {
        await refreshData();
        toast('已重新载入数据');
      });
    }

    var kpiAdd = $('#kpi-add');
    if (kpiAdd) {
      kpiAdd.addEventListener('click', function () {
        state.profile.kpis = collectKpis();
        state.profile.kpis.push({ label: 'KPI-0' + (state.profile.kpis.length + 1), value: '', icon: 'insights', caption: '', tone: 'ink' });
        renderKpis();
      });
    }
    var kpiEditor = $('#kpi-editor');
    if (kpiEditor) {
      kpiEditor.addEventListener('click', function (e) {
        if (!e.target.closest('[data-kpi-remove]')) return;
        var row = e.target.closest('[data-kpi-row]');
        if (!row) return;
        state.profile.kpis = collectKpis();
        state.profile.kpis.splice(Number(row.getAttribute('data-kpi-row')), 1);
        renderKpis();
      });
    }

    var pointAdd = $('#point-add');
    if (pointAdd) {
      pointAdd.addEventListener('click', function () {
        state.profile.hero_points = collectPoints();
        state.profile.hero_points.push({ icon: 'insights', text: '' });
        renderPoints();
      });
    }
    var pointsEditor = $('#points-editor');
    if (pointsEditor) {
      pointsEditor.addEventListener('click', function (e) {
        if (!e.target.closest('[data-point-remove]')) return;
        var row = e.target.closest('[data-point-row]');
        if (!row) return;
        state.profile.hero_points = collectPoints();
        state.profile.hero_points.splice(Number(row.getAttribute('data-point-row')), 1);
        renderPoints();
      });
    }

    // 英文版能力标签 / KPI
    var kpiAddEn = $('#kpi-add-en');
    if (kpiAddEn) {
      kpiAddEn.addEventListener('click', function () {
        var list = collectKpis('#kpi-editor-en');
        list.push({
          label: 'KPI-0' + (list.length + 1),
          value: '',
          icon: 'insights',
          caption: '',
          tone: 'ink',
        });
        state.profile.kpis_en = list;
        renderKpis('#kpi-editor-en', list);
      });
    }
    var kpiEditorEn = $('#kpi-editor-en');
    if (kpiEditorEn) {
      kpiEditorEn.addEventListener('click', function (e) {
        if (!e.target.closest('[data-kpi-remove]')) return;
        var row = e.target.closest('[data-kpi-row]');
        if (!row) return;
        var list = collectKpis('#kpi-editor-en');
        list.splice(Number(row.getAttribute('data-kpi-row')), 1);
        state.profile.kpis_en = list;
        renderKpis('#kpi-editor-en', list);
      });
    }
    var pointAddEn = $('#point-add-en');
    if (pointAddEn) {
      pointAddEn.addEventListener('click', function () {
        var list = collectPoints('#points-editor-en');
        list.push({ icon: 'insights', text: '' });
        state.profile.hero_points_en = list;
        renderPoints('#points-editor-en', list);
      });
    }
    var pointsEditorEn = $('#points-editor-en');
    if (pointsEditorEn) {
      pointsEditorEn.addEventListener('click', function (e) {
        if (!e.target.closest('[data-point-remove]')) return;
        var row = e.target.closest('[data-point-row]');
        if (!row) return;
        var list = collectPoints('#points-editor-en');
        list.splice(Number(row.getAttribute('data-point-row')), 1);
        state.profile.hero_points_en = list;
        renderPoints('#points-editor-en', list);
      });
    }

    // 连接自检
    var connCheck = $('#conn-check');
    if (connCheck) connCheck.addEventListener('click', runConnCheck);

    // 头像
    var pick = $('#avatar-pick');
    var input = $('#avatar-input');
    if (pick && input) {
      pick.addEventListener('click', function () {
        input.click();
      });
      input.addEventListener('change', function () {
        var file = input.files && input.files[0];
        handleAvatarFile(file);
        input.value = '';
      });
    }
    var drop = $('#tab-profile');
    if (drop) {
      ['dragover', 'drop'].forEach(function (evt) {
        drop.addEventListener(evt, function (e) {
          if (evt === 'dragover') {
            e.preventDefault();
            return;
          }
          var files = e.dataTransfer && e.dataTransfer.files;
          if (files && files.length && files[0].type.match(/^image\//)) {
            e.preventDefault();
            handleAvatarFile(files[0]);
          }
        });
      });
    }
    var remove = $('#avatar-remove');
    if (remove) remove.addEventListener('click', removeAvatar);

    // 项目
    var qa = $('#quick-add-project');
    if (qa) qa.addEventListener('click', function () {
      switchTab('tab-projects');
      openProjectDrawer(null);
    });
    var projAdd = $('#project-add');
    if (projAdd) projAdd.addEventListener('click', function () {
      openProjectDrawer(null);
    });
    var projSave = $('#project-save');
    if (projSave) projSave.addEventListener('click', saveProject);
    var projDelete = $('#project-delete');
    if (projDelete) {
      projDelete.addEventListener('click', function () {
        if (state.editingProject) deleteProject(state.editingProject.id);
      });
    }
    var detailType = $('#pf-detail-type');
    if (detailType) detailType.addEventListener('change', toggleStaticField);

    // 语言面板切换（项目 / 履历 / 技能抽屉与基本信息页共用）
    doc.addEventListener('click', function (e) {
      var tab = e.target.closest('[data-lang-tab]');
      if (!tab) return;
      var scope = tab.closest('[data-lang-scope]') || doc;
      switchLangPane(scope, tab.getAttribute('data-lang-tab'));
    });

    $$('[data-sections-add]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var isEn = btn.getAttribute('data-sections-add') === 'en';
        var hostSel = isEn ? '#sections-editor-en' : '#sections-editor';
        var list = readSectionsEditor(hostSel);
        list.push({
          id: 'section-' + (list.length + 1),
          kicker: '0' + (list.length + 1) + ' / SECTION',
          title: '',
          html: '',
          points: [],
          metrics: [],
        });
        if (isEn) state.sectionsEn = list;
        else state.sections = list;
        renderSectionsEditor(hostSel, list);
      });
    });

    ['#sections-editor', '#sections-editor-en'].forEach(function (sel) {
      var sectionsEditor = $(sel);
      if (!sectionsEditor) return;
      sectionsEditor.addEventListener('click', function (e) {
        var row = e.target.closest('[data-section-row]');
        if (!row) return;
        var index = Number(row.getAttribute('data-section-row'));
        var sections = readSectionsEditor(sel);
        if (e.target.closest('[data-section-remove]')) {
          sections.splice(index, 1);
        } else if (e.target.closest('[data-section-up]') && index > 0) {
          sections.splice(index - 1, 0, sections.splice(index, 1)[0]);
        } else if (e.target.closest('[data-section-down]') && index < sections.length - 1) {
          sections.splice(index + 1, 0, sections.splice(index, 1)[0]);
        } else {
          return;
        }
        if (sel === '#sections-editor-en') state.sectionsEn = sections;
        else state.sections = sections;
        renderSectionsEditor(sel, sections);
      });
    });

    var projectsList = $('#projects-list');
    if (projectsList) {
      projectsList.addEventListener('click', function (e) {
        var editBtn = e.target.closest('[data-project-edit]');
        var toggleBtn = e.target.closest('[data-project-toggle]');
        var delBtn = e.target.closest('[data-project-delete]');
        if (editBtn) {
          var id = editBtn.getAttribute('data-project-edit');
          var project = state.projects.filter(function (p) {
            return p.id === id;
          })[0];
          if (project) openProjectDrawer(project);
        } else if (toggleBtn) {
          toggleProject(toggleBtn.getAttribute('data-project-toggle'));
        } else if (delBtn) {
          deleteProject(delBtn.getAttribute('data-project-delete'));
        }
      });
    }

    // 履历
    var expAdd = $('#exp-add');
    if (expAdd) expAdd.addEventListener('click', function () {
      openExpDrawer(null);
    });
    var expSave = $('#exp-save');
    if (expSave) expSave.addEventListener('click', saveExp);
    var expDelete = $('#exp-delete');
    if (expDelete) {
      expDelete.addEventListener('click', function () {
        if (state.editingExp) deleteExp(state.editingExp.id);
      });
    }
    var expList = $('#experiences-list');
    if (expList) {
      expList.addEventListener('click', function (e) {
        var editBtn = e.target.closest('[data-exp-edit]');
        var delBtn = e.target.closest('[data-exp-delete]');
        if (editBtn) {
          var id = editBtn.getAttribute('data-exp-edit');
          var exp = state.experiences.filter(function (x) {
            return x.id === id;
          })[0];
          if (exp) openExpDrawer(exp);
        } else if (delBtn) {
          deleteExp(delBtn.getAttribute('data-exp-delete'));
        }
      });
    }

    // 技能
    var skillAdd = $('#skill-add');
    if (skillAdd) skillAdd.addEventListener('click', function () {
      openSkillDrawer(null);
    });
    var skillSave = $('#skill-save');
    if (skillSave) skillSave.addEventListener('click', saveSkill);
    var skillDelete = $('#skill-delete');
    if (skillDelete) {
      skillDelete.addEventListener('click', function () {
        if (state.editingSkill) deleteSkill(state.editingSkill.id);
      });
    }
    var skillsList = $('#skills-list');
    if (skillsList) {
      skillsList.addEventListener('click', function (e) {
        var editBtn = e.target.closest('[data-skill-edit]');
        var delBtn = e.target.closest('[data-skill-delete]');
        if (editBtn) {
          var id = editBtn.getAttribute('data-skill-edit');
          var skill = state.skills.filter(function (s) {
            return s.id === id;
          })[0];
          if (skill) openSkillDrawer(skill);
        } else if (delBtn) {
          deleteSkill(delBtn.getAttribute('data-skill-delete'));
        }
      });
    }
    var certAdd = $('#cert-add');
    if (certAdd) certAdd.addEventListener('click', addCert);
    var certList = $('#cert-list');
    if (certList) {
      certList.addEventListener('click', function (e) {
        var delBtn = e.target.closest('[data-cert-delete]');
        if (delBtn) deleteCert(delBtn.getAttribute('data-cert-delete'));
      });
    }

    // 备份
    var exportBtn = $('#export-btn');
    if (exportBtn) exportBtn.addEventListener('click', exportBackup);
    var importBtn = $('#import-btn');
    var importInput = $('#import-input');
    if (importBtn && importInput) {
      importBtn.addEventListener('click', function () {
        importInput.click();
      });
      importInput.addEventListener('change', function () {
        var file = importInput.files && importInput.files[0];
        importBackup(file);
        importInput.value = '';
      });
    }
  }

  /* ---------------- 启动 ---------------- */
  async function refreshData() {
    await loadAll();
    renderStats();
    renderProfile();
    renderProjects();
    renderExperiences();
    renderSkills();
  }

  async function enterConsole() {
    showConsole();
    try {
      await refreshData();
      loadViewStats();
      var hash = (global.location.hash || '').replace('#', '');
      var tab = hash ? 'tab-' + hash : 'tab-profile';
      switchTab(TAB_LABELS[tab] ? tab : 'tab-profile');
    } catch (err) {
      fail(err, '数据加载失败，请确认已执行 schema.sql 并配置好 RLS');
    }
  }

  /* ---------------- 本地预览模式（仅 localhost） ---------------- */
  function demoClient() {
    var err = { message: '本地预览模式：未连接 Supabase，写入已禁用' };
    var chain = {};
    var handler = {
      get: function (target, prop) {
        if (prop === 'then') {
          return function (resolve) {
            resolve({ error: err, data: null });
          };
        }
        return function () {
          return chain;
        };
      },
    };
    chain = new Proxy({}, handler);
    return {
      from: function () {
        return chain;
      },
      rpc: function () {
        return chain;
      },
      storage: {
        from: function () {
          return chain;
        },
      },
    };
  }

  async function enterDemoConsole() {
    var data = await global.ContentStore.fetchLocal();
    state.profile = data.profile || { id: 1 };
    state.projects = data.projects || [];
    state.experiences = data.experiences || [];
    state.skills = data.skills || [];
    state.certifications = data.certifications || [];
    client = demoClient();
    showConsole();
    renderStats();
    var views = $('#stat-views');
    if (views) views.textContent = '本地';
    var viewsNote = $('#stat-views-note');
    if (viewsNote) viewsNote.textContent = '未连接数据库';
    renderProfile();
    renderProjects();
    renderExperiences();
    renderSkills();
    var hash = (global.location.hash || '').replace('#', '');
    switchTab(hash && TAB_LABELS['tab-' + hash] ? 'tab-' + hash : 'tab-profile');
    toast('本地预览模式：数据来自 data/content.json，写入已禁用');
    if (
      new global.URLSearchParams(global.location.search).get('drawer') === 'project' &&
      state.projects[0]
    ) {
      openProjectDrawer(state.projects[0]);
    }
  }

  async function init() {
    bindEvents();

    var isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(global.location.hostname || '');
    var demo =
      isLocal &&
      new global.URLSearchParams(global.location.search).get('demo') === '1';
    if (demo) {
      try {
        await enterDemoConsole();
      } catch (err) {
        showGate('本地预览数据加载失败：' + (err.message || ''));
      }
      return;
    }

    if (!SB || !SB.isConfigured()) {
      var notice = $('#auth-notice');
      if (notice) {
        notice.classList.remove('hidden');
        notice.innerHTML =
          '<strong>尚未配置 Supabase。</strong>请打开 <code>assets/js/config.js</code> 填入 SUPABASE_URL 与 SUPABASE_ANON_KEY，并在 Supabase SQL Editor 执行 <code>supabase/schema.sql</code>。';
      }
      var submit = $('#auth-submit');
      if (submit) submit.disabled = true;
      showGate(null);
      return;
    }

    client = SB.getClient();
    if (!client) {
      showGate('Supabase 客户端初始化失败');
      return;
    }

    var session = await SB.getSession();
    var ownerOk = session ? await SB.checkOwner(session.user) : false;
    if (ownerOk) {
      await enterConsole();
    } else if (session) {
      await SB.signOut();
      showGate('当前登录账号不是站点所有者');
    } else {
      showGate(null);
    }

    SB.onAuthChange(function (event) {
      if (event === 'SIGNED_OUT') showGate(null);
    });
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
