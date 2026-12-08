
/* ========================================
   VOICE AI - CONFIGURATION
======================================== */

window.VOICE_AI_CONFIG = {

  // آدرس Cloudflare Worker
  // پس از ساخت Backend این مقدار را جایگزین کن.

  API_URL: "https://YOUR-WORKER-NAME.YOUR-SUBDOMAIN.workers.dev",

  // حداکثر حجم فایل صوتی (25 MB)
  MAX_FILE_SIZE: 25 * 1024 * 1024,

  // فرمت‌های مجاز
  ALLOWED_EXTENSIONS: [
    "mp3",
    "wav",
    "m4a",
    "ogg",
    "webm",
    "flac",
    "mp4",
    "mpeg",
    "mpga"
  ],

  // مدل هوش مصنوعی
  MODEL: "whisper-large-v3-turbo"

};
