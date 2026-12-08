
/* ========================================
   VOICE AI - CLOUDFLARE WORKER
   Backend API
======================================== */

const GROQ_API_URL =
  "https://api.groq.com/openai/v1/audio/transcriptions";

const MODEL = "whisper-large-v3-turbo";

const MAX_FILE_SIZE = 25 * 1024 * 1024;

const MAX_REQUEST_SIZE = 26 * 1024 * 1024;

const ALLOWED_EXTENSIONS = [
  "mp3",
  "wav",
  "m4a",
  "ogg",
  "webm",
  "flac",
  "mp4",
  "mpeg",
  "mpga"
];


/* ========================================
   RESPONSE HELPERS
======================================== */

function jsonResponse(data, status, headers = {}) {

  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers
    }
  });

}


/* ========================================
   CORS
======================================== */

function getCorsHeaders(origin, allowedOrigin) {

  if (!origin || origin !== allowedOrigin) {
    return null;
  }

  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };

}


/* ========================================
   FILE VALIDATION
======================================== */

function validateFile(file) {

  if (!file || typeof file.size !== "number") {
    return "فایل صوتی ارسال نشده است.";
  }

  if (file.size === 0) {
    return "فایل انتخاب‌شده خالی است.";
  }

  if (file.size > MAX_FILE_SIZE) {
    return "حجم فایل بیشتر از ۲۵ مگابایت است.";
  }

  const extension = file.name
    .split(".")
    .pop()
    .toLowerCase();

  if (!ALLOWED_EXTENSIONS.includes(extension)) {
    return "فرمت فایل پشتیبانی نمی‌شود.";
  }

  return null;

}


/* ========================================
   MAIN WORKER
======================================== */

export default {

  async fetch(request, env) {

    const origin = request.headers.get("Origin");

    const allowedOrigin = env.ALLOWED_ORIGIN;

    // ------------------------------------
    // CHECK ENVIRONMENT
    // ------------------------------------

    if (!env.GROQ_API_KEY || !allowedOrigin) {

      return jsonResponse(
        {
          error: "تنظیمات سرور کامل نیست."
        },
        500
      );

    }


    // ------------------------------------
    // CHECK ORIGIN
    // ------------------------------------

    const corsHeaders = getCorsHeaders(
      origin,
      allowedOrigin
    );

    if (!corsHeaders) {

      return jsonResponse(
        {
          error: "Origin مجاز نیست."
        },
        403
      );

    }


    // ------------------------------------
    // HANDLE PREFLIGHT
    // ------------------------------------

    if (request.method === "OPTIONS") {

      return new Response(null, {
        status: 204,
        headers: corsHeaders
      });

    }


    // ------------------------------------
    // ALLOW POST ONLY
    // ------------------------------------

    if (request.method !== "POST") {

      return jsonResponse(
        {
          error: "متد درخواست مجاز نیست."
        },
        405,
        {
          ...corsHeaders,
          "Allow": "POST, OPTIONS"
        }
      );

    }


    // ------------------------------------
    // CHECK CONTENT TYPE
    // ------------------------------------

    const contentType =
      request.headers.get("Content-Type") || "";

    if (!contentType.toLowerCase().startsWith("multipart/form-data")) {

      return jsonResponse(
        {
          error: "فرمت درخواست باید multipart/form-data باشد."
        },
        415,
        corsHeaders
      );

    }


    // ------------------------------------
    // CHECK REQUEST SIZE
    // ------------------------------------

    const contentLength = Number(
      request.headers.get("Content-Length")
    );

    if (
      Number.isFinite(contentLength) &&
      contentLength > MAX_REQUEST_SIZE
    ) {

      return jsonResponse(
        {
          error: "حجم درخواست بیشتر از حد مجاز است."
        },
        413,
        corsHeaders
      );

    }


    // ------------------------------------
    // READ FORM DATA
    // ------------------------------------

    let formData;

    try {

      formData = await request.formData();

    } catch {

      return jsonResponse(
        {
          error: "فایل ارسالی قابل خواندن نیست."
        },
        400,
        corsHeaders
      );

    }


    // ------------------------------------
    // GET AUDIO FILE
    // ------------------------------------

    const file = formData.get("file");

    if (!file || typeof file.size !== "number") {

      return jsonResponse(
        {
          error: "فایل صوتی در درخواست پیدا نشد."
        },
        400,
        corsHeaders
      );

    }


    // ------------------------------------
    // VALIDATE AUDIO FILE
    // ------------------------------------

    const validationError = validateFile(file);

    if (validationError) {

      return jsonResponse(
        {
          error: validationError
        },
        400,
        corsHeaders
      );

    }


    // ------------------------------------
    // PREPARE GROQ REQUEST
    // ------------------------------------

    const groqForm = new FormData();

    groqForm.append(
      "file",
      file,
      file.name
    );

    groqForm.append(
      "model",
      MODEL
    );

    groqForm.append(
      "response_format",
      "json"
    );

    groqForm.append(
      "temperature",
      "0"
    );

    // زبان عمداً ارسال نمی‌شود
    // تا مدل زبان فایل را خودکار تشخیص دهد.


    // ------------------------------------
    // SEND TO GROQ
    // ------------------------------------

    let groqResponse;

    try {

      groqResponse = await fetch(GROQ_API_URL, {

        method: "POST",

        headers: {
          "Authorization": `Bearer ${env.GROQ_API_KEY}`
        },

        body: groqForm

      });

    } catch {

      return jsonResponse(
        {
          error: "ارتباط با سرویس هوش مصنوعی برقرار نشد."
        },
        502,
        corsHeaders
      );

    }


    // ------------------------------------
    // HANDLE GROQ ERRORS
    // ------------------------------------

    if (!groqResponse.ok) {

      const status = groqResponse.status;

      let message =
        "پردازش فایل صوتی با خطا مواجه شد.";

      if (status === 401 || status === 403) {

        message = "احراز هویت سرویس هوش مصنوعی ناموفق بود.";

      } else if (status === 413) {

        message = "حجم فایل برای سرویس هوش مصنوعی بیش از حد مجاز است.";

      } else if (status === 429) {

        message = "محدودیت درخواست سرویس هوش مصنوعی پر شده است. بعداً تلاش کن.";

      } else if (status >= 500) {

        message = "سرویس هوش مصنوعی موقتاً در دسترس نیست.";

      }

      return jsonResponse(
        {
          error: message
        },
        status === 429 ? 429 : 502,
        corsHeaders
      );

    }


    // ------------------------------------
    // READ GROQ RESPONSE
    // ------------------------------------

    let result;

    try {

      result = await groqResponse.json();

    } catch {

      return jsonResponse(
        {
          error: "پاسخ سرویس هوش مصنوعی معتبر نیست."
        },
        502,
        corsHeaders
      );

    }


    // ------------------------------------
    // EXTRACT TEXT
    // ------------------------------------

    if (
      !result ||
      typeof result.text !== "string" ||
      !result.text.trim()
    ) {

      return jsonResponse(
        {
          error: "متنی از فایل صوتی استخراج نشد."
        },
        502,
        corsHeaders
      );

    }


    // ------------------------------------
    // SUCCESS RESPONSE
    // ------------------------------------

    return jsonResponse(
      {
        success: true,
        text: result.text.trim(),
        model: MODEL
      },
      200,
      corsHeaders
    );

  }

};
