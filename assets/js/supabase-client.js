/* ============================================================
   Supabase 客户端封装
   - 依赖本地 UMD 构建：assets/vendor/supabase.js → window.supabase.createClient
   - 未配置 URL / KEY 时所有方法安全降级（不抛错、不阻塞页面）
   - 访客只读由数据库 RLS 保证，本文件不做权限放行判断
   ============================================================ */

(function (global) {
  'use strict';

  var CFG = global.SITE_CONFIG || {};
  var SITE = CFG.SITE || {};
  var PLACEHOLDER = /YOUR-|your-project-ref|your-supabase-anon-key/i;

  var client = null;
  var clientError = null;

  /* 兼容从控制台复制粘贴的地址：去掉 /rest/v1 等后缀与结尾斜杠 */
  function normalizeUrl(raw) {
    var url = String(raw || '').trim();
    url = url.replace(/\/+$/, '');
    url = url.replace(/\/rest\/v1$/i, '');
    url = url.replace(/\/auth\/v1$/i, '');
    return url.replace(/\/+$/, '');
  }

  function isConfigured() {
    var url = normalizeUrl(CFG.SUPABASE_URL);
    var key = (CFG.SUPABASE_ANON_KEY || '').trim();
    if (!url || !key) return false;
    if (PLACEHOLDER.test(url) || PLACEHOLDER.test(key)) return false;
    return /^https?:\/\//.test(url);
  }

  function getClient() {
    if (!isConfigured()) return null;
    if (client) return client;
    if (clientError) return null;
    try {
      var lib = global.supabase;
      if (!lib || typeof lib.createClient !== 'function') {
        clientError = new Error(
          'Supabase SDK 未加载（请检查网络或 CDN 可用性）'
        );
        return null;
      }
      client = lib.createClient(normalizeUrl(CFG.SUPABASE_URL), CFG.SUPABASE_ANON_KEY.trim(), {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          storageKey: 'zxb:auth',
        },
      });
      return client;
    } catch (err) {
      clientError = err;
      return null;
    }
  }

  function cacheKey(name) {
    return 'zxb:' + name;
  }

  async function getSession() {
    var sb = getClient();
    if (!sb) return null;
    var res = await sb.auth.getSession();
    if (res.error) return null;
    return res.data ? res.data.session : null;
  }

  async function getUser() {
    var sb = getClient();
    if (!sb) return null;
    var res = await sb.auth.getUser();
    if (res.error) return null;
    return res.data ? res.data.user : null;
  }

  function isOwner(user) {
    if (!user) return false;
    var owner = (CFG.OWNER_EMAIL || '').trim().toLowerCase();
    if (!owner) return true; // 未指定时以「已登录」为准，写入交由 RLS 校验
    return (user.email || '').trim().toLowerCase() === owner;
  }

  /* 以数据库白名单为准判定本人；OWNER_EMAIL 有值时才用本地比对 */
  async function checkOwner(user) {
    var account = user || (await getUser());
    if (!account) return false;
    var owner = (CFG.OWNER_EMAIL || '').trim().toLowerCase();
    if (owner) return (account.email || '').trim().toLowerCase() === owner;
    var sb = getClient();
    if (sb) {
      try {
        var res = await sb.rpc('is_owner');
        if (!res.error && typeof res.data === 'boolean') return res.data;
      } catch (e) {
        /* 回退到本地判断 */
      }
    }
    return isOwner(account);
  }

  async function signIn(email, password) {
    var sb = getClient();
    if (!sb) {
      return { ok: false, message: '尚未配置 Supabase 连接，请先填写 assets/js/config.js' };
    }
    var res = await sb.auth.signInWithPassword({
      email: String(email || '').trim(),
      password: String(password || ''),
    });
    if (res.error) return { ok: false, message: errorMessage(res.error) };
    return { ok: true, session: res.data.session, user: res.data.user };
  }

  async function signOut() {
    var sb = getClient();
    if (!sb) return;
    await sb.auth.signOut();
    try {
      global.sessionStorage.removeItem(cacheKey('content:v1'));
    } catch (e) {
      /* ignore */
    }
  }

  function onAuthChange(cb) {
    var sb = getClient();
    if (!sb || typeof cb !== 'function') return function () {};
    var res = sb.auth.onAuthStateChange(function (event, session) {
      cb(event, session);
    });
    return function () {
      if (res && res.data && res.data.subscription) {
        res.data.subscription.unsubscribe();
      }
    };
  }

  var ERROR_MAP = [
    [/invalid login credentials/i, '邮箱或密码不正确'],
    [/email not confirmed/i, '邮箱尚未验证，请到邮箱点击确认链接'],
    [/rate limit|too many requests/i, '尝试过于频繁，请稍后再试'],
    [/failed to fetch|networkerror|load failed/i, '网络连接失败，请检查网络后重试'],
    [/row-level security|permission denied|new row violates/i, '当前账号无写入权限（请确认已用本人账号登录）'],
    [/jwt expired/i, '登录状态已过期，请重新登录'],
    [/payload too large|exceeded the maximum/i, '文件过大，请换一张更小的图片'],
    [/bucket not found/i, '头像存储桶未创建：请在 Supabase 执行 supabase/schema.sql 第 9 节'],
    [/column .* does not exist|could not find the .* column/i, '数据库缺少英文字段：请先在 Supabase 执行 supabase/english.sql'],
    [/duplicate key value/i, '存在重复记录（slug 或序号可能重复）'],
  ];

  function errorMessage(err) {
    var raw = (err && (err.message || err.error_description || err.hint)) || String(err || '');
    for (var i = 0; i < ERROR_MAP.length; i++) {
      if (ERROR_MAP[i][0].test(raw)) return ERROR_MAP[i][1];
    }
    return raw || '操作失败，请稍后重试';
  }

  function publicAvatarUrl(path, version) {
    if (!path) return SITE.defaultAvatar || '';
    if (/^https?:\/\//i.test(path) || path.indexOf('data:') === 0) return path;
    var sb = getClient();
    if (!sb) return SITE.defaultAvatar || '';
    var base = sb.storage.from(SITE.avatarBucket || 'avatars').getPublicUrl(path);
    var url = base && base.data ? base.data.publicUrl : '';
    if (!url) return SITE.defaultAvatar || '';
    return version ? url + (url.indexOf('?') > -1 ? '&' : '?') + 'v=' + encodeURIComponent(version) : url;
  }

  global.SB = {
    isConfigured: isConfigured,
    getClient: getClient,
    getSession: getSession,
    getUser: getUser,
    isOwner: isOwner,
    checkOwner: checkOwner,
    signIn: signIn,
    signOut: signOut,
    onAuthChange: onAuthChange,
    errorMessage: errorMessage,
    publicAvatarUrl: publicAvatarUrl,
  };
})(window);
