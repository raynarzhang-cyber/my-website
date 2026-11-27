/* ============================================================
   统一取数层
   取数顺序：sessionStorage 短缓存 → Supabase public_content() → 本地快照
   - 首屏先用缓存/本地快照渲染，云端数据返回后再无缝替换
   - 任何一步失败都不阻塞页面，站点始终可读
   ============================================================ */

(function (global) {
  'use strict';

  var CFG = global.SITE_CONFIG || {};
  var SITE = CFG.SITE || {};
  var CACHE_KEY = SITE.cacheKey || 'zxb:content:v1';
  var TTL = SITE.contentCacheMs || 60000;

  var listeners = [];
  var state = { data: null, source: 'none', ready: false, error: null };
  var lastSignature = '';
  var bootPromise = null;

  function safeParse(raw) {
    try {
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function readCache() {
    try {
      var raw = global.sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var box = safeParse(raw);
      if (!box || !box.savedAt || Date.now() - box.savedAt > TTL) return null;
      return box.data || null;
    } catch (e) {
      return null;
    }
  }

  function writeCache(data) {
    try {
      global.sessionStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), data: data }));
    } catch (e) {
      /* 隐私模式等场景忽略 */
    }
  }

  function clearCache() {
    try {
      global.sessionStorage.removeItem(CACHE_KEY);
    } catch (e) {
      /* ignore */
    }
  }

  function normalize(raw) {
    var d = raw && typeof raw === 'object' ? raw : {};
    var profile = d.profile && typeof d.profile === 'object' ? d.profile : {};
    return {
      profile: profile,
      projects: Array.isArray(d.projects) ? d.projects : [],
      experiences: Array.isArray(d.experiences) ? d.experiences : [],
      skills: Array.isArray(d.skills) ? d.skills : [],
      certifications: Array.isArray(d.certifications) ? d.certifications : [],
      generated_at: d.generated_at || null,
    };
  }

  /* 云端记录缺字段时用本地快照补齐（只补空值，不覆盖已有内容）
     包括 *_en 英文列：数据库尚未执行 english.sql 时，英文仍能正常显示。 */
  function fillFallback(remote, local) {
    if (!remote || !local) return remote;

    function isEmpty(value) {
      return (
        value === undefined ||
        value === null ||
        (typeof value === 'string' && value.trim() === '') ||
        (Array.isArray(value) && value.length === 0) ||
        (typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0)
      );
    }

    function fillStrings(target, fallback, keys) {
      keys.forEach(function (key) {
        var value = target[key];
        // 英文列：只有字段不存在时才补；空串代表作者主动清空，尊重它
        var missing = /_en$/.test(key)
          ? value === undefined || value === null
          : isEmpty(value);
        if (missing && !isEmpty(fallback[key])) {
          target[key] = fallback[key];
        }
      });
    }

    var profile = remote.profile || {};
    var localProfile = local.profile || {};
    Object.keys(localProfile).forEach(function (key) {
      var value = profile[key];
      var missing = /_en$|_intl$/.test(key)
        ? value === undefined || value === null
        : isEmpty(value);
      if (missing && !isEmpty(localProfile[key])) {
        profile[key] = JSON.parse(JSON.stringify(localProfile[key]));
      }
    });

    var localBySlug = {};
    (local.projects || []).forEach(function (p) {
      if (p && p.slug) localBySlug[p.slug] = p;
    });

    (remote.projects || []).forEach(function (p) {
      var fb = p && p.slug ? localBySlug[p.slug] : null;
      if (!fb) return;
      fillStrings(p, fb, [
        'title',
        'summary',
        'outcome',
        'timeframe',
        'year',
        'static_file',
        'external_url',
        'title_en',
        'summary_en',
        'outcome_en',
      ]);
      ['tags', 'tags_en'].forEach(function (key) {
        if (isEmpty(p[key]) && !isEmpty(fb[key])) p[key] = fb[key].slice();
      });
      ['content', 'content_en'].forEach(function (key) {
        if (isEmpty(p[key]) && !isEmpty(fb[key])) {
          p[key] = JSON.parse(JSON.stringify(fb[key]));
        }
      });
    });

    var localExp = {};
    (local.experiences || []).forEach(function (e) {
      if (e && e.company) localExp[e.company] = e;
    });
    (remote.experiences || []).forEach(function (e) {
      var fb = e && e.company ? localExp[e.company] : null;
      if (!fb) return;
      fillStrings(e, fb, [
        'role',
        'period',
        'description',
        'company_en',
        'role_en',
        'description_en',
      ]);
      ['bullets', 'bullets_en'].forEach(function (key) {
        if (isEmpty(e[key]) && !isEmpty(fb[key])) e[key] = fb[key].slice();
      });
    });

    var localSkill = {};
    (local.skills || []).forEach(function (s) {
      if (s && s.name) localSkill[s.name] = s;
    });
    (remote.skills || []).forEach(function (s) {
      var fb = s && s.name ? localSkill[s.name] : null;
      if (!fb) return;
      fillStrings(s, fb, [
        'category',
        'subtitle',
        'description',
        'category_en',
        'name_en',
        'subtitle_en',
        'description_en',
      ]);
    });

    return remote;
  }

  function signature(data) {
    try {
      return JSON.stringify([
        data.profile && data.profile.updated_at,
        data.projects.map(function (p) {
          return [p.slug, p.updated_at, p.title, p.summary, p.is_published, p.sort_order].join('~');
        }),
        data.experiences.map(function (e) {
          return [e.company, e.role, e.period, e.sort_order].join('~');
        }),
        data.skills.map(function (s) {
          return [s.name, s.sort_order].join('~');
        }),
      ]);
    } catch (e) {
      return String(Date.now());
    }
  }

  function emit(reason) {
    listeners.forEach(function (fn) {
      try {
        fn(state.data, state, reason);
      } catch (err) {
        console.error('[content-store] listener error', err);
      }
    });
  }

  function onChange(fn) {
    if (typeof fn !== 'function') return function () {};
    listeners.push(fn);
    if (state.ready) {
      try {
        fn(state.data, state, 'immediate');
      } catch (e) {
        /* ignore */
      }
    }
    return function () {
      listeners = listeners.filter(function (item) {
        return item !== fn;
      });
    };
  }

  async function fetchLocal() {
    // 1) 内联快照（data/content.js）：file:// 直接双击打开与离线场景同样可渲染
    if (global.__SITE_CONTENT__ && typeof global.__SITE_CONTENT__ === 'object') {
      return normalize(JSON.parse(JSON.stringify(global.__SITE_CONTENT__)));
    }
    // 2) 退化到 JSON 文件（需通过 HTTP 服务访问）
    var url = SITE.contentUrl || 'data/content.json';
    try {
      var res = await global.fetch(url, { cache: 'no-cache' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return normalize(await res.json());
    } catch (err) {
      throw new Error(
        '本地内容快照不可用（' +
          (err.message || err) +
          '）：请通过 http:// 预览，或确认 data/content.js 已加载'
      );
    }
  }

  async function fetchRemote(timeoutMs) {
    var SB = global.SB;
    if (!SB || !SB.isConfigured()) return null;
    var client = SB.getClient();
    if (!client) return null;

    var timer = null;
    var timeout = new Promise(function (resolve) {
      timer = global.setTimeout(function () {
        resolve({ __timeout: true });
      }, timeoutMs || 9000);
    });

    var request = client.rpc('public_content').then(function (res) {
      return res;
    });

    var result = await Promise.race([request, timeout]);
    if (timer) global.clearTimeout(timer);

    if (result && result.__timeout) {
      throw new Error('云端内容请求超时');
    }
    if (result.error) {
      throw new Error(result.error.message || '云端内容读取失败');
    }
    return normalize(result.data || {});
  }

  function apply(data, source, reason) {
    var sig = signature(data);
    var changed = sig !== lastSignature;
    state.data = data;
    state.source = source;
    state.ready = true;
    lastSignature = sig;
    if (changed || reason === 'force') emit(reason);
    return changed;
  }

  async function bootstrap(options) {
    var opts = options || {};
    if (bootPromise && !opts.force) return bootPromise;

    bootPromise = (async function () {
      var localData = null;
      try {
        localData = await fetchLocal();
      } catch (err) {
        state.error = err;
        console.warn('[content-store]', err.message);
      }

      var first = readCache();
      if (first) {
        apply(normalize(first), 'cache', 'cache');
      } else if (localData) {
        apply(localData, 'local', 'local');
      }

      // 云端刷新（失败时静默保留已有内容）
      if (global.SB && global.SB.isConfigured()) {
        try {
          var remote = await fetchRemote(opts.timeoutMs);
          if (
            remote &&
            ((remote.profile && Object.keys(remote.profile).length > 0) || remote.projects.length)
          ) {
            var merged = fillFallback(remote, localData);
            writeCache(merged);
            apply(merged, 'remote', 'remote');
            state.error = null;
          }
        } catch (err) {
          state.error = err;
          console.warn('[content-store] 云端内容不可用，使用本地快照：', err.message);
        }
      }
      return state.data;
    })();

    return bootPromise;
  }

  async function reload() {
    clearCache();
    bootPromise = null;
    return bootstrap({ force: true });
  }

  function get() {
    return state.data;
  }

  function getState() {
    return state;
  }

  global.ContentStore = {
    bootstrap: bootstrap,
    reload: reload,
    onChange: onChange,
    get: get,
    getState: getState,
    normalize: normalize,
    clearCache: clearCache,
    fetchLocal: fetchLocal,
    fetchRemote: fetchRemote,
    syncSignature: function () {
      return lastSignature;
    },
  };
})(window);
