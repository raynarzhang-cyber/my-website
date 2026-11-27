/* ============================================================
   站点配置（唯一需要手工维护的密钥文件）
   1. SUPABASE_URL / SUPABASE_ANON_KEY 来自 Supabase 控制台
      Project Settings → API。anon key 是「可公开」的密钥，
      真正的写入权限由数据库 RLS 决定，切勿在此填入 service_role key。
   2. 未填写时站点自动进入「只读离线快照」模式：
      页面照常展示 data/content.json 的内容，但后台不可登录。
   ============================================================ */

window.SITE_CONFIG = {
  // 只填项目主页地址，不要带 /rest/v1/ 后缀（代码里已做兜底清理）
  SUPABASE_URL: 'https://nzyjsfvddxxrncfmmukf.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_3mVQZaur7U7ODPBL7VMIwA_bjr9Z-g2',

  // 本人登录邮箱（仅用于前端提示与「是否显示编辑入口」的判断，
  // 真正的写入校验在数据库 RLS 的 is_owner() 中完成）
  OWNER_EMAIL: '',

  SITE: {
    contentUrl: 'data/content.json', // 离线回退 / 首次导入种子
    avatarBucket: 'avatars', // Supabase Storage 桶名
    avatarMaxSize: 512, // 上传前压缩到的最长边
    avatarQuality: 0.85,
    contentCacheMs: 60 * 1000, // 公开内容 sessionStorage 缓存时长
    cacheKey: 'zxb:content:v1',
    defaultAvatar: 'assets/img/avatar-placeholder.svg',
    defaultProjectCover: '',
  },
};
