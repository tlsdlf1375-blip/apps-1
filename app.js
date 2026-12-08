/* =========================================================
   오늘의 마음 우체통 — 화면 동작
   ========================================================= */
(function () {
  "use strict";

  var CONFIG = window.MAUM_CONFIG || {};
  var SCRIPT_URL = (CONFIG.SCRIPT_URL || "").trim();
  var TEACHER = (CONFIG.TEACHER_NAME || "선생님").trim() || "선생님";
  var STORAGE_KEY = "maum-mailbox-student";

  // 기분 6가지 (Code.gs 의 MOODS 와 이름이 같아야 해요)
  var MOODS = [
    { key: "행복해요", emoji: "😄", desc: "기분 최고!",      c: "#FFF3C4", cd: "#FFC94D",
      reply: "행복한 마음이 선생님께도 전해졌어요. 그 기분, 오늘 하루 내내 이어지길! ☀️" },
    { key: "설레요",   emoji: "🥰", desc: "두근두근",        c: "#FFE1EC", cd: "#F48FB1",
      reply: "어떤 일이 그렇게 설레게 했을까요? 좋은 일이 가득하길 응원해요 💗" },
    { key: "편안해요", emoji: "😌", desc: "잔잔하고 평온",   c: "#DFF3E3", cd: "#81C784",
      reply: "마음이 편안하다니 다행이에요. 오늘도 나만의 속도로 천천히 가요 🍃" },
    { key: "피곤해요", emoji: "😪", desc: "조금 지쳤어요",   c: "#E4E9F7", cd: "#9FA8DA",
      reply: "많이 애쓰고 있었군요. 잠깐 쉬어 가도 괜찮아요. 물 한 잔 마시고 숨 크게 쉬어요 🌙" },
    { key: "불안해요", emoji: "😟", desc: "걱정이 있어요",   c: "#E3F2FD", cd: "#64B5F6",
      reply: "걱정되는 마음을 솔직하게 말해 줘서 고마워요. 혼자가 아니에요, 선생님이 곁에 있어요 🤝" },
    { key: "속상해요", emoji: "😢", desc: "슬프거나 화나요", c: "#EDE4F6", cd: "#B39DDB",
      reply: "속상한 마음, 꾹 참지 않고 꺼내 줘서 고마워요. 선생님이 꼭 기억할게요 💜" },
  ];

  var state = { grade: "", classNo: "", mood: "" };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var form = $("#moodForm"), nameInput = $("#name"), numberSel = $("#number"),
      reasonEl = $("#reason"), counter = $("#counter"), sendBtn = $("#sendBtn"),
      remember = $("#remember"), wantsTalk = $("#wantsTalk"), moodsEl = $("#moods");

  /* ---------- 날짜 · 인사 ---------- */
  function setGreeting() {
    var now = new Date();
    var days = ["일", "월", "화", "수", "목", "금", "토"];
    $("#today").textContent = (now.getMonth() + 1) + "월 " + now.getDate() + "일 " + days[now.getDay()] + "요일";
    var h = now.getHours();
    var hello = h < 11 ? "좋은 아침이에요! 🌤️" : h < 14 ? "점심은 맛있게 먹었나요? 🍙" : h < 18 ? "오후도 힘내고 있죠? 🌻" : "오늘 하루 수고 많았어요 🌙";
    $("#greeting").innerHTML = hello + "<br />오늘 마음을 " + escapeHtml(TEACHER) + "께 살짝 들려주세요 💌";
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ---------- 선택지 만들기 ---------- */
  function buildOptions() {
    var classWrap = $(".chips-class");
    for (var c = 1; c <= 7; c++) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "chip"; b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", "false"); b.dataset.value = String(c);
      b.textContent = c + "반";
      classWrap.appendChild(b);
    }
    for (var n = 1; n <= 32; n++) {
      var o = document.createElement("option");
      o.value = String(n); o.textContent = n + "번";
      numberSel.appendChild(o);
    }
    MOODS.forEach(function (m) {
      var btn = document.createElement("button");
      btn.type = "button"; btn.className = "mood";
      btn.setAttribute("role", "radio"); btn.setAttribute("aria-checked", "false");
      btn.dataset.value = m.key;
      btn.style.setProperty("--c", m.c); btn.style.setProperty("--cd", m.cd);
      btn.innerHTML = '<span class="emoji" aria-hidden="true">' + m.emoji + '</span>' +
        '<span class="mname">' + m.key + '</span><span class="mdesc">' + m.desc + '</span>';
      moodsEl.appendChild(btn);
    });
  }

  /* ---------- 라디오형 버튼 그룹 ---------- */
  function setupRadioGroup(group, key, onPick) {
    group.addEventListener("click", function (e) {
      var btn = e.target.closest("[role=radio]");
      if (!btn || !group.contains(btn)) return;
      select(group, key, btn.dataset.value);
      if (onPick) onPick(btn.dataset.value);
    });
    // 키보드(크롬북) 방향키 이동
    group.addEventListener("keydown", function (e) {
      var keys = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"];
      if (keys.indexOf(e.key) < 0) return;
      var items = $$("[role=radio]", group);
      var i = items.indexOf(document.activeElement);
      if (i < 0) return;
      e.preventDefault();
      var next = items[(i + (e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length];
      next.focus(); next.click();
    });
  }
  function select(group, key, value) {
    state[key] = value;
    $$("[role=radio]", group).forEach(function (b) {
      var on = b.dataset.value === value;
      b.setAttribute("aria-checked", on ? "true" : "false");
      b.tabIndex = on ? 0 : -1;
    });
    group.classList.toggle("has-pick", !!value);
    var card = group.closest(".card");
    if (card) card.classList.remove("need");
  }
  function resetTabIndex(group) {
    $$("[role=radio]", group).forEach(function (b, i) { b.tabIndex = i === 0 ? 0 : -1; });
  }

  /* ---------- 정보 기억하기 ---------- */
  function loadSaved() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var s = JSON.parse(raw);
      if (s.grade) select($('[data-name="grade"]'), "grade", s.grade);
      if (s.classNo) select($('[data-name="classNo"]'), "classNo", s.classNo);
      if (s.number) numberSel.value = s.number;
      if (s.name) nameInput.value = s.name;
      remember.checked = true;
    } catch (e) { /* 저장소 사용 불가 시 무시 */ }
  }
  function saveInfo(p) {
    try {
      if (remember.checked) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ grade: p.grade, classNo: p.classNo, number: p.number, name: p.name }));
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch (e) { /* 무시 */ }
  }

  /* ---------- 검사 ---------- */
  function need(sectionId, msg, focusEl) {
    var sec = document.getElementById(sectionId);
    sec.classList.remove("need"); void sec.offsetWidth; sec.classList.add("need");
    sec.scrollIntoView({ behavior: "smooth", block: "center" });
    if (focusEl) setTimeout(function () { focusEl.focus({ preventScroll: true }); }, 350);
    toast(msg);
  }
  function validate(p) {
    if (!p.grade) return need("secWho", "학년을 골라 주세요 🙂"), false;
    if (!p.classNo) return need("secWho", "반을 골라 주세요 🙂"), false;
    if (!p.number) return need("secWho", "번호를 골라 주세요 🙂", numberSel), false;
    if (!p.name) return need("secWho", "이름을 적어 주세요 ✏️", nameInput), false;
    if (!p.mood) return need("secMood", "오늘 기분을 하나 골라 주세요 😊"), false;
    if (p.reason.length < 2) return need("secReason", "어떤 이유인지 한두 마디만 적어 주세요 ✏️", reasonEl), false;
    return true;
  }

  /* ---------- 토스트 ---------- */
  var toastTimer;
  function toast(msg) {
    var t = $("#toast");
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2600);
  }

  /* ---------- 전송 ---------- */
  function setLoading(on) {
    sendBtn.disabled = on;
    sendBtn.classList.toggle("loading", on);
    $(".send-label", sendBtn).textContent = on ? "마음을 배달하는 중…" : "선생님께 보내기";
  }

  function send(payload) {
    var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = setTimeout(function () { if (controller) controller.abort(); }, 25000);
    // text/plain 으로 보내면 Apps Script 가 CORS 사전요청 없이 받을 수 있어요
    return fetch(SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
      redirect: "follow",
      signal: controller ? controller.signal : undefined,
    }).then(function (res) {
      clearTimeout(timer);
      return res.json();
    }).then(function (data) {
      if (!data || !data.ok) throw new Error((data && data.message) || "저장에 실패했어요.");
      return data;
    }, function (err) { clearTimeout(timer); throw err; });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (sendBtn.disabled) return;

    var payload = {
      grade: state.grade,
      classNo: state.classNo,
      number: numberSel.value,
      name: nameInput.value.trim().replace(/\s+/g, " "),
      mood: state.mood,
      reason: reasonEl.value.trim(),
      wantsTalk: wantsTalk.checked,
      clientTime: new Date().toISOString(),
    };
    if (!validate(payload)) return;

    if (!SCRIPT_URL) {
      toast("아직 선생님 시트와 연결되지 않았어요. 선생님께 알려 주세요! ⚙️");
      return;
    }

    setLoading(true);
    send(payload).then(function () {
      saveInfo(payload);
      showDone(payload);
    }).catch(function (err) {
      console.error(err);
      var offline = typeof navigator !== "undefined" && navigator.onLine === false;
      toast(offline ? "인터넷 연결을 확인하고 다시 보내 주세요 📶" : "앗, 전송이 잘 안 됐어요. 잠시 후 다시 눌러 주세요 🙏");
    }).then(function () { setLoading(false); });
  });

  /* ---------- 완료 화면 ---------- */
  function showDone(p) {
    var m = MOODS.filter(function (x) { return x.key === p.mood; })[0] || MOODS[0];
    $("#doneEmoji").textContent = m.emoji;
    $("#doneTitle").textContent = p.name + ", 마음이 잘 전달됐어요!";
    var msg = m.reply;
    if (p.wantsTalk) msg += " " + TEACHER + "이(가) 곧 조용히 찾아갈게요.";
    $("#doneMsg").textContent = msg;
    $("#done").hidden = false;
    $("#againBtn").focus();
    confetti(m.emoji);
  }
  function confetti(emoji) {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var pieces = [emoji, "💌", "✨", "🌼", "💛"];
    for (var i = 0; i < 22; i++) {
      var s = document.createElement("span");
      s.className = "confetti";
      s.textContent = pieces[i % pieces.length];
      s.style.left = Math.random() * 100 + "vw";
      s.style.animationDuration = 2.2 + Math.random() * 1.8 + "s";
      s.style.animationDelay = Math.random() * 0.6 + "s";
      document.body.appendChild(s);
      setTimeout(function (el) { el.remove(); }, 5000, s);
    }
  }

  $("#againBtn").addEventListener("click", function () {
    $("#done").hidden = true;
    // 기분·이유는 비우고, 학생 정보는 '기억하기'에 따라 유지
    select(moodsEl, "mood", "");
    resetTabIndex(moodsEl);
    reasonEl.value = ""; updateCounter();
    wantsTalk.checked = false;
    if (!remember.checked) {
      select($('[data-name="grade"]'), "grade", ""); resetTabIndex($('[data-name="grade"]'));
      select($('[data-name="classNo"]'), "classNo", ""); resetTabIndex($('[data-name="classNo"]'));
      numberSel.value = ""; nameInput.value = "";
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  /* ---------- 글자 수 ---------- */
  function updateCounter() { counter.textContent = reasonEl.value.length + " / 500"; }
  reasonEl.addEventListener("input", function () {
    updateCounter();
    if (reasonEl.value.trim().length >= 2) $("#secReason").classList.remove("need");
  });
  nameInput.addEventListener("input", function () { $("#secWho").classList.remove("need"); });
  numberSel.addEventListener("change", function () { $("#secWho").classList.remove("need"); });

  /* ---------- 시작 ---------- */
  setGreeting();
  buildOptions();
  setupRadioGroup($('[data-name="grade"]'), "grade");
  setupRadioGroup($('[data-name="classNo"]'), "classNo");
  setupRadioGroup(moodsEl, "mood");
  [$('[data-name="grade"]'), $('[data-name="classNo"]'), moodsEl].forEach(resetTabIndex);
  loadSaved();
  updateCounter();
  if (!SCRIPT_URL) $("#configNotice").hidden = false;
})();
