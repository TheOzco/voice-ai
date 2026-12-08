
/* ========================================
   VOICE AI - MAIN APPLICATION
======================================== */

document.addEventListener("DOMContentLoaded", () => {

  // --------------------------------------
  // CONFIGURATION
  // --------------------------------------

  const CONFIG = window.VOICE_AI_CONFIG || {};

  const API_URL = CONFIG.API_URL || "";

  const MAX_FILE_SIZE =
    CONFIG.MAX_FILE_SIZE || 25 * 1024 * 1024;

  const ALLOWED_EXTENSIONS =
    CONFIG.ALLOWED_EXTENSIONS || [
      "mp3", "wav", "m4a", "ogg",
      "webm", "flac", "mp4", "mpeg", "mpga"
    ];


  // --------------------------------------
  // HTML ELEMENTS
  // --------------------------------------

  const uploadArea = document.getElementById("uploadArea");
  const audioFile = document.getElementById("audioFile");

  const selectFileBtn = document.getElementById("selectFileBtn");
  const removeFileBtn = document.getElementById("removeFileBtn");

  const selectedFile = document.getElementById("selectedFile");
  const fileName = document.getElementById("fileName");
  const fileSize = document.getElementById("fileSize");

  const transcribeBtn = document.getElementById("transcribeBtn");

  const progressSection = document.getElementById("progressSection");
  const progressText = document.getElementById("progressText");

  const errorMessage = document.getElementById("errorMessage");

  const resultSection = document.getElementById("resultSection");
  const transcriptText = document.getElementById("transcriptText");

  const copyBtn = document.getElementById("copyBtn");
  const downloadBtn = document.getElementById("downloadBtn");
  const wordCount = document.getElementById("wordCount");


  // --------------------------------------
  // APPLICATION STATE
  // --------------------------------------

  let currentFile = null;
  let isProcessing = false;


  // --------------------------------------
  // FILE SIZE FORMATTER
  // --------------------------------------

  function formatFileSize(bytes) {

    if (bytes < 1024) {
      return bytes + " B";
    }

    if (bytes < 1024 * 1024) {
      return (bytes / 1024).toFixed(1) + " KB";
    }

    return (bytes / (1024 * 1024)).toFixed(2) + " MB";

  }


  // --------------------------------------
  // ERROR HANDLING
  // --------------------------------------

  function showError(message) {

    errorMessage.textContent = message;
    errorMessage.classList.remove("hidden");

  }


  function hideError() {

    errorMessage.textContent = "";
    errorMessage.classList.add("hidden");

  }


  // --------------------------------------
  // FILE VALIDATION
  // --------------------------------------

  function validateFile(file) {

    if (!file) {
      return "فایلی انتخاب نشده است.";
    }

    if (file.size === 0) {
      return "فایل انتخاب‌شده خالی است.";
    }

    if (file.size > MAX_FILE_SIZE) {
      return "حجم فایل بیشتر از حد مجاز ۲۵ مگابایت است.";
    }

    const extension = file.name
      .split(".")
      .pop()
      .toLowerCase();

    if (!ALLOWED_EXTENSIONS.includes(extension)) {
      return "فرمت این فایل پشتیبانی نمی‌شود.";
    }

    return null;

  }


  // --------------------------------------
  // SELECT FILE
  // --------------------------------------

  function handleFileSelection(file) {

    hideError();

    if (isProcessing) {
      return;
    }

    const error = validateFile(file);

    if (error) {
      showError(error);
      return;
    }

    currentFile = file;

    fileName.textContent = file.name;
    fileSize.textContent = formatFileSize(file.size);

    selectedFile.classList.remove("hidden");

    transcribeBtn.disabled = false;

    resultSection.classList.add("hidden");

  }


  // --------------------------------------
  // OPEN FILE SELECTOR
  // --------------------------------------

  selectFileBtn.addEventListener("click", (event) => {

    event.stopPropagation();

    if (!isProcessing) {
      audioFile.click();
    }

  });


  uploadArea.addEventListener("click", (event) => {

    if (
      event.target === selectFileBtn ||
      isProcessing
    ) {
      return;
    }

    audioFile.click();

  });


  audioFile.addEventListener("change", () => {

    const file = audioFile.files[0];

    if (file) {
      handleFileSelection(file);
    }

  });


  // --------------------------------------
  // DRAG AND DROP
  // --------------------------------------

  ["dragenter", "dragover"].forEach(eventName => {

    uploadArea.addEventListener(eventName, (event) => {

      event.preventDefault();

      if (!isProcessing) {
        uploadArea.classList.add("drag-over");
      }

    });

  });


  ["dragleave", "drop"].forEach(eventName => {

    uploadArea.addEventListener(eventName, (event) => {

      event.preventDefault();

      uploadArea.classList.remove("drag-over");

    });

  });


  uploadArea.addEventListener("drop", (event) => {

    if (isProcessing) {
      return;
    }

    const file = event.dataTransfer.files[0];

    if (file) {
      handleFileSelection(file);
    }

  });


  // --------------------------------------
  // REMOVE FILE
  // --------------------------------------

  removeFileBtn.addEventListener("click", () => {

    if (isProcessing) {
      return;
    }

    currentFile = null;

    audioFile.value = "";

    selectedFile.classList.add("hidden");

    transcribeBtn.disabled = true;

    resultSection.classList.add("hidden");

    hideError();

  });


  // --------------------------------------
  // PROCESSING UI
  // --------------------------------------

  function setProcessing(state) {

    isProcessing = state;

    transcribeBtn.disabled = state || !currentFile;

    selectFileBtn.disabled = state;

    removeFileBtn.disabled = state;

    audioFile.disabled = state;

    if (state) {

      progressSection.classList.remove("hidden");

      transcribeBtn.innerHTML =
        "<span>✦</span> در حال تبدیل...";

    } else {

      progressSection.classList.add("hidden");

      transcribeBtn.innerHTML =
        "<span>✦</span> تبدیل صدا به متن";

    }

  }


  // --------------------------------------
  // TRANSCRIBE AUDIO
  // --------------------------------------

  async function transcribeAudio() {

    if (!currentFile || isProcessing) {
      return;
    }

    hideError();

    resultSection.classList.add("hidden");

    if (
      !API_URL ||
      API_URL.includes("YOUR-WORKER-NAME") ||
      !API_URL.startsWith("https://")
    ) {

      showError(
        "آدرس سرور هنوز تنظیم نشده است. ابتدا Cloudflare Worker را راه‌اندازی کن."
      );

      return;

    }

    setProcessing(true);

    progressText.textContent =
      "در حال ارسال فایل و تبدیل صدا به متن...";

    try {

      const formData = new FormData();

      formData.append("file", currentFile);

      const response = await fetch(API_URL, {

        method: "POST",

        body: formData

      });


      // ----------------------------------
      // READ SERVER RESPONSE
      // ----------------------------------

      const responseText = await response.text();

      let data;

      try {

        data = JSON.parse(responseText);

      } catch {

        throw new Error(
          "پاسخ سرور معتبر نیست. لطفاً بعداً دوباره تلاش کن."
        );

      }


      if (!response.ok) {

        throw new Error(
          data.error || data.message ||
          "خطا در پردازش فایل صوتی."
        );

      }


      // ----------------------------------
      // EXTRACT TRANSCRIPTION
      // ----------------------------------

      const transcript =
        typeof data.text === "string"
          ? data.text.trim()
          : "";


      if (!transcript) {

        throw new Error(
          "متنی از فایل صوتی دریافت نشد."
        );

      }


      // ----------------------------------
      // DISPLAY RESULT
      // ----------------------------------

      transcriptText.value = transcript;

      updateWordCount();

      resultSection.classList.remove("hidden");

      progressText.textContent = "پردازش با موفقیت انجام شد.";

      resultSection.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });


    } catch (error) {

      console.error("Voice AI Error:", error);

      showError(
        error.message ||
        "ارتباط با سرور برقرار نشد. اتصال اینترنت را بررسی کن."
      );

    } finally {

      setProcessing(false);

    }

  }


  // --------------------------------------
  // TRANSCRIBE BUTTON
  // --------------------------------------

  transcribeBtn.addEventListener(
    "click",
    transcribeAudio
  );


  // --------------------------------------
  // WORD COUNT
  // --------------------------------------

  function updateWordCount() {

    const text = transcriptText.value.trim();

    const words = text
      ? text.split(/\s+/).filter(Boolean).length
      : 0;

    wordCount.textContent =
      words.toLocaleString("fa-IR") + " کلمه";

  }


  transcriptText.addEventListener(
    "input",
    updateWordCount
  );


  // --------------------------------------
  // COPY TEXT
  // --------------------------------------

  copyBtn.addEventListener("click", async () => {

    const text = transcriptText.value.trim();

    if (!text) {
      return;
    }

    try {

      await navigator.clipboard.writeText(text);

      copyBtn.textContent = "کپی شد ✓";

      setTimeout(() => {

        copyBtn.textContent = "کپی متن";

      }, 2000);

    } catch {

      transcriptText.focus();

      transcriptText.select();

      try {

        const copied = document.execCommand("copy");

        if (copied) {

          copyBtn.textContent = "کپی شد ✓";

          setTimeout(() => {
            copyBtn.textContent = "کپی متن";
          }, 2000);

        } else {

          showError("کپی خودکار انجام نشد. متن را دستی انتخاب کن.");

        }

      } catch {

        showError("امکان کپی خودکار وجود ندارد.");

      }

    }

  });


  // --------------------------------------
  // DOWNLOAD TXT
  // --------------------------------------

  downloadBtn.addEventListener("click", () => {

    const text = transcriptText.value.trim();

    if (!text) {
      return;
    }

    const blob = new Blob(
      ["\uFEFF" + text],
      {
        type: "text/plain;charset=utf-8"
      }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download = "Voice-AI-Transcript.txt";

    document.body.appendChild(link);

    link.click();

    link.remove();

    URL.revokeObjectURL(url);

  });


  // --------------------------------------
  // INITIALIZE
  // --------------------------------------

  transcribeBtn.disabled = true;

  console.log("Voice AI initialized successfully.");

});
