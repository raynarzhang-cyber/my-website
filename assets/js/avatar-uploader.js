/* ============================================================
   头像上传（首页与后台共用）
   - canvas 压缩到 SITE.avatarMaxSize（默认 512）后上传 Storage
   - 写回 profile.avatar_path / avatar_updated_at
   - 依赖：assets/vendor/supabase.js、config.js、supabase-client.js
   ============================================================ */

(function (global) {
  'use strict';

  var doc = global.document;

  function settings() {
    var cfg = (global.SITE_CONFIG && global.SITE_CONFIG.SITE) || {};
    return {
      maxSize: cfg.avatarMaxSize || 512,
      quality: cfg.avatarQuality || 0.85,
      bucket: cfg.avatarBucket || 'avatars',
    };
  }

  function errorText(err, fallback) {
    if (!err) return fallback || '操作失败';
    if (global.SB && global.SB.errorMessage) return global.SB.errorMessage(err);
    return err.message || fallback || '操作失败';
  }

  function compressImage(file, maxSize, quality) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type || '')) {
        reject(new Error('请选择图片文件'));
        return;
      }
      var reader = new global.FileReader();
      reader.onerror = function () {
        reject(new Error('图片读取失败'));
      };
      reader.onload = function () {
        var img = new global.Image();
        img.onerror = function () {
          reject(new Error('图片解析失败'));
        };
        img.onload = function () {
          var scale = Math.min(1, maxSize / Math.max(img.width, img.height));
          var w = Math.round(img.width * scale);
          var h = Math.round(img.height * scale);
          var canvas = doc.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          var ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          canvas.toBlob(
            function (blob) {
              if (blob) resolve(blob);
              else reject(new Error('图片压缩失败'));
            },
            'image/jpeg',
            quality
          );
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function ensureClient() {
    var SB = global.SB;
    if (!SB || !SB.isConfigured()) {
      throw new Error('尚未配置 Supabase 连接，请先填写 assets/js/config.js');
    }
    var client = SB.getClient();
    if (!client) throw new Error('Supabase 客户端初始化失败，请刷新页面重试');
    var session = await SB.getSession();
    if (!session) throw new Error('登录状态已失效，请重新登录后台');
    return client;
  }

  /**
   * 上传并写入 profile
   * @param {File} file
   * @param {{onProgress?: function(number)}} options
   * @returns {Promise<{path: string, updatedAt: string, size: number}>}
   */
  async function upload(file, options) {
    var opts = options || {};
    var progress = typeof opts.onProgress === 'function' ? opts.onProgress : function () {};
    var cfg = settings();
    var client = await ensureClient();

    progress(10);
    var blob = await compressImage(file, cfg.maxSize, cfg.quality);
    progress(45);

    var path = 'avatar-' + Date.now() + '.jpg';
    var up = await client.storage.from(cfg.bucket).upload(path, blob, {
      contentType: 'image/jpeg',
      upsert: true,
      cacheControl: '3600',
    });
    if (up.error) throw new Error(errorText(up.error, '头像上传失败'));
    progress(80);

    var now = new Date().toISOString();
    var payload = { avatar_path: path, avatar_updated_at: now };
    var res = await client.from('profile').update(payload).eq('id', 1).select('id');
    if (res.error) throw new Error(errorText(res.error, '头像信息保存失败'));

    // 表里没有 id=1 时 update 会影响 0 行且不报错
    if (!res.data || !res.data.length) {
      var ins = await client
        .from('profile')
        .upsert({ id: 1, avatar_path: path, avatar_updated_at: now })
        .select('id');
      if (ins.error) throw new Error(errorText(ins.error, '头像信息保存失败'));
    }
    progress(100);

    if (global.ContentStore) global.ContentStore.clearCache();
    return { path: path, updatedAt: now, size: blob.size };
  }

  async function remove() {
    var client = await ensureClient();
    var now = new Date().toISOString();
    var res = await client
      .from('profile')
      .update({ avatar_path: '', avatar_updated_at: now })
      .eq('id', 1)
      .select('id');
    if (res.error) throw new Error(errorText(res.error, '移除失败'));
    if (global.ContentStore) global.ContentStore.clearCache();
    return { path: '', updatedAt: now };
  }

  global.AvatarUploader = {
    upload: upload,
    remove: remove,
    compressImage: compressImage,
    settings: settings,
  };
})(window);
