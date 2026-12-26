/* 챔피언스시티 방문예약 폼 스크립트 (index.html 인라인 스크립트의 예약 폼·모달·접수목록 부분과 동일, 2026-12-26) */
const RESERVATION_ENDPOINT = "https://script.google.com/macros/s/AKfycbyAYxWrnKOfKm80mg0H-g2mHyw7LARbAmCsqJEgHjDoFHV6Yhil_04QSLHeY1WFv7UA6g/exec";   /* Google Apps Script 웹앱 (FormSubmit 은 Cloudflare 403 차단) */
const FORMSUBMIT_EMAIL = "realnest@naver.com";  /* 방문예약 접수 메일 */

/* 위 둘 중 하나만 채우면 실제 전송이 시작됩니다. (RESERVATION_ENDPOINT 우선) */
const FORM_ENDPOINT = RESERVATION_ENDPOINT
  || (FORMSUBMIT_EMAIL ? "https://formsubmit.co/ajax/" + encodeURIComponent(FORMSUBMIT_EMAIL) : "");

const TEL_DISPLAY = "1800-6589";
const TEL_HREF = "tel:1800-6589";
const STORE_KEY = "cc_reservations";

/* ---------- 유틸 ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

/* 오늘 날짜(한국 기준) YYYY-MM-DD */
function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
function prettyDate(iso) {
  if (!iso) return "-";
  const [y, m, d] = iso.split("-");
  const w = ["일", "월", "화", "수", "목", "금", "토"][new Date(iso + "T00:00:00").getDay()];
  return `${y}.${m}.${d} (${w})`;
}
function makeNo() {
  const t = new Date();
  const ymd = String(t.getFullYear()).slice(2) + String(t.getMonth() + 1).padStart(2, "0") + String(t.getDate()).padStart(2, "0");
  const rnd = Math.floor(1000 + Math.random() * 9000);
  return `CC-${ymd}-${rnd}`;
}

/* ---------- 예약 폼 ---------- */
const form = $("#reservationForm");
const fName = $("#rName");
const fPhone = $("#rPhone");
const fDate = $("#rDate");
const fTime = $("#rTime");
const fMsg = $("#rMsg");
const fConsent = $("#rConsent");
const consentBox = $("#consentBox");
const submitBtn = $("#submitBtn");

/* 날짜 최소값 = 오늘 */
fDate.min = todayISO();

/* 연락처 자동 하이픈 */
function formatPhone(v) {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (!d) return "";
  if (d.startsWith("02")) {
    if (d.length <= 2) return d;
    if (d.length <= 5) return d.slice(0, 2) + "-" + d.slice(2);
    if (d.length <= 9) return d.slice(0, 2) + "-" + d.slice(2, d.length - 4) + "-" + d.slice(-4);
    return d.slice(0, 2) + "-" + d.slice(2, 6) + "-" + d.slice(6);
  }
  if (d.length < 4) return d;
  if (d.length < 8) return d.slice(0, 3) + "-" + d.slice(3);
  return d.slice(0, 3) + "-" + d.slice(3, d.length - 4) + "-" + d.slice(-4);
}
fPhone.addEventListener("input", (e) => {
  const el = e.target;
  el.value = formatPhone(el.value);
  el.setSelectionRange(el.value.length, el.value.length);
});
fName.addEventListener("input", () => clearErr("name"));
fPhone.addEventListener("input", () => clearErr("phone"));
fDate.addEventListener("change", () => {
  clearErr("date");
  const echo = $("#dateEcho");
  if (fDate.value) {
    echo.textContent = prettyDate(fDate.value) + " 방문 희망";
    echo.classList.add("show");
  } else {
    echo.classList.remove("show");
  }
});
fTime.addEventListener("change", () => clearErr("time"));
fConsent.addEventListener("change", () => clearErr("consent"));

/* 개인정보 내용 보기 */
const consentMore = $("#consentMore");
const consentBody = $("#consentBody");
consentMore.addEventListener("click", () => {
  const open = consentBody.classList.toggle("open");
  consentMore.setAttribute("aria-expanded", String(open));
  consentMore.textContent = open ? "접기" : "내용 보기";
});

/* 오류 표시 */
function boxOf(field) {
  if (field === "consent") return consentBox;
  const errEl = form.querySelector(`[data-err="${field}"]`);
  return errEl ? errEl.closest(".fld") : null;
}
function setErr(field) {
  const box = boxOf(field);
  if (!box) return;
  box.classList.add("invalid");
  const el = form.querySelector(`[data-err="${field}"]`);
  if (el) el.setAttribute("role", "alert");
}
function clearErr(field) {
  const box = boxOf(field);
  if (box) box.classList.remove("invalid");
}

function validate() {
  let firstBad = null;
  const digits = fPhone.value.replace(/\D/g, "");

  if (fName.value.trim().length < 2) { setErr("name"); firstBad = firstBad || fName; } else clearErr("name");
  if (!(digits.length >= 9 && digits.length <= 11 && digits.startsWith("0"))) { setErr("phone"); firstBad = firstBad || fPhone; } else clearErr("phone");

  const today = todayISO();
  if (fDate.value && fDate.value < today) { setErr("date"); firstBad = firstBad || fDate; } else clearErr("date");
  clearErr("time");
  if (!fConsent.checked) { setErr("consent"); firstBad = firstBad || fConsent; } else clearErr("consent");

  if (firstBad) {
    firstBad.focus({ preventScroll: false });
    firstBad.scrollIntoView({ behavior: "smooth", block: "center" });
    return false;
  }
  return true;
}

/* 접수 데이터 */
function collect() {
  const unit = form.querySelector('input[name="unitType"]:checked');
  return {
    reservationNo: makeNo(),
    name: fName.value.trim(),
    phone: fPhone.value.trim(),
    visitDate: fDate.value,
    timeSlot: fTime.value,
    unitType: unit ? unit.value : "미정",
    message: fMsg.value.trim(),
    consent: true,
    consentAt: new Date().toISOString(),
    page: location.href,
    referrer: document.referrer || "",
    userAgent: navigator.userAgent
  };
}

/* 로컬 예비 저장 (?list=1 로 확인) */
function saveLocal(data) {
  try {
    const arr = JSON.parse(localStorage.getItem(STORE_KEY) || "[]");
    arr.unshift(data);
    localStorage.setItem(STORE_KEY, JSON.stringify(arr.slice(0, 200)));
  } catch (e) { /* 저장 불가 환경은 무시 */ }
}

/* 모달 */
const modal = $("#modal");
const mTitle = $("#mTitle");
const mNo = $("#mNo");
const mBody = $("#mBody");
const mSum = $("#mSum");
const mNote = $("#mNote");
const mOk = $("#mOk");
const mClose = $("#mClose");
let lastFocus = null;

function openModal({ ok, title, no, body, rows, note }) {
  lastFocus = document.activeElement;
  mTitle.textContent = title;
  mNo.textContent = no || "";
  mNo.style.display = no ? "" : "none";
  mBody.textContent = body;
  mSum.innerHTML = (rows || []).map(([k, v]) => `<div><dt>${k}</dt><dd>${v || "-"}</dd></div>`).join("");
  mSum.style.display = (rows && rows.length) ? "" : "none";
  mNote.textContent = note || "";
  $("#mIco").style.borderColor = ok ? "rgba(178,42,25,.3)" : "rgba(192,57,43,.5)";
  $("#mIco").querySelector("svg").style.color = ok ? "var(--red)" : "#c0392b";
  $("#mIco").querySelector("svg").innerHTML = ok
    ? '<path d="M7 17l6 6L25 9"/>'
    : '<path d="M10 10l12 12M22 10L10 22"/>';
  modal.classList.add("open");
  document.body.style.overflow = "hidden";
  setTimeout(() => mOk.focus(), 60);
}
function closeModal() {
  modal.classList.remove("open");
  document.body.style.overflow = "";
  if (lastFocus) lastFocus.focus();
}
mClose.addEventListener("click", closeModal);
mOk.addEventListener("click", closeModal);
modal.addEventListener("click", (e) => { if (e.target === modal) closeModal(); });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (modal.classList.contains("open")) closeModal();
  }
});

/* 전송 */
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (submitBtn.disabled) return;
  if (!validate()) return;

  const data = collect();
  submitBtn.disabled = true;
  submitBtn.classList.add("loading");
  submitBtn.querySelector("span:not(.sp)").textContent = "접수 중입니다";

  const rows = [
    ["성함", data.name],
    ["연락처", data.phone],
    ["방문 희망일", data.visitDate ? prettyDate(data.visitDate) : "일정 미정"],
    ["희망 시간대", data.timeSlot || "일정 미정"],
    ["관심 평형", data.unitType]
  ];

  try {
    if (FORM_ENDPOINT) {
      // Apps Script 웹앱은 CORS 사전요청을 받지 않으므로 text/plain 으로 전송합니다.
      const isGas = /script\.google\.com/.test(FORM_ENDPOINT);
      const isFormSubmit = /formsubmit\.co/.test(FORM_ENDPOINT);
      const body = {
        _subject: "챔피언스시티 방문예약 · " + data.name + " · " + (data.visitDate || "일정 미정"),
        접수페이지: "챔피언스시티",
        ...data
      };
      const res = await fetch(FORM_ENDPOINT, {
        method: "POST",
        headers: isGas
          ? { "Content-Type": "text/plain;charset=utf-8" }
          : { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(body)
      });
      if (!res.ok && res.type !== "opaque") throw new Error("HTTP " + res.status);
      if (isGas) {
        // Apps Script 는 접수 성공 여부를 JSON({"success":true})으로 돌려줍니다.
        const raw = await res.text();
        let reply = null;
        try { reply = raw ? JSON.parse(raw) : null; } catch (e) { reply = null; }
        if (!reply || (reply.success !== true && reply.success !== "true")) throw new Error("접수 확인 실패");
      }
    } else {
      // 엔드포인트 미설정: 화면 확인용 (실제 전송 없음)
      await new Promise((r) => setTimeout(r, 700));
    }

    saveLocal({ ...data, deliveryStatus: "sent" });
    form.reset();
    $("#dateEcho").classList.remove("show");
    clearErr("name"); clearErr("phone"); clearErr("date"); clearErr("time"); clearErr("consent");

    openModal({
      ok: true,
      title: "방문예약이 접수되었습니다",
      no: "접수번호 " + data.reservationNo,
      body: data.name + "님, 방문예약 신청이 정상 접수되었습니다.\n담당자가 확인 후 순차적으로 연락드립니다.",
      rows,
      note: "※ 방문 가능 시간은 확인 후 개별 안내드립니다. 급하신 경우 " + TEL_DISPLAY + "로 연락 주세요."
    });
  } catch (err) {
    // 서버 전송에 실패해도 상담 내역을 이 브라우저에 남겨 둡니다(?list=1 에서 '미전송'으로 표시)
    saveLocal({ ...data, deliveryStatus: "failed" });
    openModal({
      ok: false,
      title: "접수가 완료되지 않았습니다",
      no: "",
      body: "네트워크 또는 접수 서버 문제로 신청이 전달되지 않았습니다.\n번거로우시더라도 대표번호 " + TEL_DISPLAY + "로 전화 주시면 바로 예약을 도와드립니다.",
      rows,
      note: "※ 입력하신 내용은 화면에 남아 있습니다. 다시 신청하시거나 전화로 문의해 주세요."
    });
  } finally {
    submitBtn.disabled = false;
    submitBtn.classList.remove("loading");
    submitBtn.querySelector("span:not(.sp)").textContent = "방문예약 신청하기";
  }
});

/* ---------- 접수 목록 (?list=1) ---------- */
const admin = $("#admin");
if (new URLSearchParams(location.search).get("list") === "1") {
  admin.classList.add("open");
  document.body.style.overflow = "hidden";
  renderAdmin();
}
function getStore() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY) || "[]"); } catch (e) { return []; }
}
function renderAdmin() {
  const rows = getStore();
  if (!rows.length) {
    $("#aTable").innerHTML = '<p style="color:#8d8d8d;font-size:13px">아직 저장된 접수 내역이 없습니다.</p>';
    return;
  }
  const head = "<tr><th>접수번호</th><th>전송</th><th>성함</th><th>연락처</th><th>방문일</th><th>시간대</th><th>평형</th><th>문의</th></tr>";
  const body = rows.map(r => `<tr>
    <td>${r.reservationNo || ""}</td>
    <td style="white-space:nowrap;color:${r.deliveryStatus === 'failed' ? '#c0392b' : '#5c8a52'}">${r.deliveryStatus === 'failed' ? '미전송' : '완료'}</td>
    <td>${r.name || ""}</td><td>${r.phone || ""}</td>
    <td>${prettyDate(r.visitDate)}</td><td>${r.timeSlot || ""}</td><td>${r.unitType || ""}</td>
    <td style="max-width:240px">${(r.message || "").replace(/</g, "&lt;")}</td></tr>`).join("");
  $("#aTable").innerHTML = `<table>${head}${body}</table>`;
}
$("#aClose").addEventListener("click", () => {
  admin.classList.remove("open");
  document.body.style.overflow = "";
  history.replaceState(null, "", location.pathname);
});
$("#aCopy").addEventListener("click", async () => {
  const rows = getStore();
  const text = rows.map(r => [r.reservationNo, r.name, r.phone, r.visitDate, r.timeSlot, r.unitType, (r.message || "").replace(/\n/g, " ")].join("\t")).join("\n");
  try { await navigator.clipboard.writeText(text); alert("복사했습니다."); } catch (e) { alert("복사할 수 없습니다. 표를 직접 선택해 주세요."); }
});
$("#aCsv").addEventListener("click", () => {
  const rows = getStore();
  const esc = (v) => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
  const csv = ["접수번호,성함,연락처,방문일,시간대,평형,문의"]
    .concat(rows.map(r => [r.reservationNo, r.name, r.phone, r.visitDate, r.timeSlot, r.unitType, (r.message || "").replace(/\n/g, " ")].map(esc).join(",")))
    .join("\n");
  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "championscity_방문예약.csv";
  a.click();
  URL.revokeObjectURL(a.href);
});
$("#aClear").addEventListener("click", () => {
  if (!confirm("이 브라우저에 저장된 접수 내역을 지울까요?\n(서버로 전송된 내역은 지워지지 않습니다.)")) return;
  localStorage.removeItem(STORE_KEY);
  renderAdmin();
});
