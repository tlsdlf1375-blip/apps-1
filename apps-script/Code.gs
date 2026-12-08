/**
 * 오늘의 마음 우체통 — Google Apps Script (수신 서버)
 * ------------------------------------------------------------
 * 1) script.google.com 에서 새 프로젝트를 만들고 이 코드를 붙여 넣습니다.
 * 2) 위쪽 함수 선택에서 setup 을 고르고 ▶ 실행 → 권한 허용
 *    → 내 구글 드라이브에 '마음 챙김' 스프레드시트가 만들어집니다.
 * 3) 배포 > 새 배포 > 유형: 웹 앱
 *      - 실행 사용자: 나
 *      - 액세스 권한: 모든 사용자
 *    → 나온 웹 앱 URL(…/exec)을 config.js 의 SCRIPT_URL 에 넣습니다.
 */

var SPREADSHEET_NAME = '마음 챙김';
var SHEET_NAME = '마음 기록';
var TIMEZONE = 'Asia/Seoul';
var HEADERS = ['제출 시각', '날짜', '학년', '반', '번호', '이름', '기분', '이유', '상담 희망'];

// 웹페이지(app.js)의 기분 이름과 같아야 해요. [배경색, 글자색]
var MOODS = {
  '😄 행복해요': ['#FFF3C4', '#7A5B00'],
  '🥰 설레요':   ['#FFE1EC', '#8E2451'],
  '😌 편안해요': ['#DFF3E3', '#2E6B34'],
  '😪 피곤해요': ['#E4E9F7', '#3A4590'],
  '😟 불안해요': ['#E3F2FD', '#1F5F99'],
  '😢 속상해요': ['#EDE4F6', '#5B3A8C']
};

/** 처음 한 번 실행: 스프레드시트 생성 + 권한 승인 */
function setup() {
  var ss = getSpreadsheet_();
  getSheet_(ss);
  Logger.log('✅ 마음 챙김 스프레드시트: ' + ss.getUrl());
  return ss.getUrl();
}

/** 학생 제출 받기 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    if (!e || !e.postData || !e.postData.contents) throw new Error('보낸 내용이 없어요.');

    var data = JSON.parse(e.postData.contents);
    var v = validate_(data);

    var ss = getSpreadsheet_();
    var sheet = getSheet_(ss);
    var now = new Date();

    sheet.appendRow([
      now,
      Utilities.formatDate(now, TIMEZONE, 'yyyy-MM-dd'),
      v.grade,
      v.classNo,
      v.number,
      v.name,
      v.moodLabel,
      v.reason,
      v.wantsTalk ? '🙋 예' : ''
    ]);
    var row = sheet.getLastRow();
    sheet.getRange(row, 1).setNumberFormat('yyyy-mm-dd hh:mm:ss');
    sheet.getRange(row, 2).setNumberFormat('@');

    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, message: String(err && err.message ? err.message : err) });
  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}

/** 주소 확인용 (브라우저로 열면 동작 여부 표시) */
function doGet() {
  return json_({ ok: true, message: '마음 우체통 수신기가 잘 동작하고 있어요 💌' });
}

/* ------------------------------------------------------------------ */

function validate_(d) {
  var grade = toInt_(d.grade), classNo = toInt_(d.classNo), number = toInt_(d.number);
  if (!(grade >= 1 && grade <= 3)) throw new Error('학년을 확인해 주세요.');
  if (!(classNo >= 1 && classNo <= 7)) throw new Error('반을 확인해 주세요.');
  if (!(number >= 1 && number <= 32)) throw new Error('번호를 확인해 주세요.');

  var name = clean_(d.name, 20);
  if (!name) throw new Error('이름을 적어 주세요.');

  var mood = String(d.mood || '').trim();
  var moodLabel = null;
  Object.keys(MOODS).forEach(function (k) { if (k.split(' ')[1] === mood) moodLabel = k; });
  if (!moodLabel) throw new Error('기분을 골라 주세요.');

  var reason = clean_(d.reason, 500);
  if (reason.length < 2) throw new Error('이유를 적어 주세요.');

  return {
    grade: grade, classNo: classNo, number: number, name: name,
    moodLabel: moodLabel, reason: reason, wantsTalk: d.wantsTalk === true
  };
}

function toInt_(x) { var n = parseInt(x, 10); return isNaN(n) ? 0 : n; }

/** 길이 제한 + 수식 입력 방지(=, +, -, @ 로 시작하면 글자로 저장) */
function clean_(s, max) {
  s = String(s == null ? '' : s).replace(/\r\n/g, '\n').trim().slice(0, max);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/** '마음 챙김' 스프레드시트를 찾고, 없으면 새로 만들어요 */
function getSpreadsheet_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SPREADSHEET_ID');
  if (id) {
    try {
      if (!DriveApp.getFileById(id).isTrashed()) return SpreadsheetApp.openById(id);
    } catch (e) { /* 삭제됐거나 접근 불가 → 새로 만들기 */ }
  }
  var ss = SpreadsheetApp.create(SPREADSHEET_NAME);
  ss.setSpreadsheetTimeZone(TIMEZONE);
  props.setProperty('SPREADSHEET_ID', ss.getId());
  return ss;
}

/** '마음 기록' 시트를 준비해요 (머리글, 너비, 색상 규칙) */
function getSheet_(ss) {
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (sheet) return sheet;

  var sheets = ss.getSheets();
  if (sheets.length === 1 && sheets[0].getLastRow() === 0) {
    sheet = sheets[0].setName(SHEET_NAME);
  } else {
    sheet = ss.insertSheet(SHEET_NAME, 0);
  }

  sheet.getRange(1, 1, 1, HEADERS.length)
    .setValues([HEADERS])
    .setFontWeight('bold')
    .setBackground('#FF8A65')
    .setFontColor('#FFFFFF')
    .setHorizontalAlignment('center');
  sheet.setFrozenRows(1);
  sheet.setRowHeight(1, 34);

  var widths = [150, 95, 55, 50, 55, 90, 110, 420, 85];
  widths.forEach(function (w, i) { sheet.setColumnWidth(i + 1, w); });
  sheet.getRange('C:G').setHorizontalAlignment('center');
  sheet.getRange('I:I').setHorizontalAlignment('center');
  sheet.getRange('H:H').setWrap(true).setVerticalAlignment('top');

  // 기분별 색상 + 상담 희망 강조
  var rules = Object.keys(MOODS).map(function (label) {
    return SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo(label)
      .setBackground(MOODS[label][0])
      .setFontColor(MOODS[label][1])
      .setRanges([sheet.getRange('G2:G')])
      .build();
  });
  rules.push(SpreadsheetApp.newConditionalFormatRule()
    .whenTextContains('예')
    .setBackground('#FFCDD2')
    .setFontColor('#B71C1C')
    .setBold(true)
    .setRanges([sheet.getRange('I2:I')])
    .build());
  sheet.setConditionalFormatRules(rules);

  return sheet;
}
