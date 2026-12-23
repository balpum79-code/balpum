/* 부동산 매물광고 검수기 — 사무소 설정 저장소 (구글 시트 + Apps Script 웹 앱)
   검수기 "사무소 설정" 화면에서 대표가 저장한 회사 기준값을 사무소별로 보관하고, 같은 사용 코드를 쓰는 PC가 읽어 갑니다.
   - 시트에는 사무소별로 잠긴 값(그 사무소 사용 코드로 잠김)과 쓰기 확인값의 해시만 저장됩니다. 이 시트에서는 내용을 읽을 수 없습니다.
   - 사무소 설정 비밀번호를 잊은 사무소는 시트에서 그 줄을 지우면, 다음 저장 때 새 비밀번호를 정할 수 있습니다.
   - 비밀번호를 10번 틀리면 1시간 동안 그 사무소 저장을 막습니다.
   배포: 배포 → 새 배포 → 유형 "웹 앱" → 다음 사용자로 실행 "나", 액세스 권한 "모든 사용자"
   코드를 고친 뒤: 편집기에서 setup 함수를 한 번 실행(권한 허용) → 배포 → 배포 관리 → 연필 → 버전 "새 버전" → 배포(주소 그대로) */
const SHEET = 'offices';
const HEX64 = /^[0-9a-f]{64}$/;
const BLOB = /^[A-Za-z0-9+/=]+\.[A-Za-z0-9+/=]+$/;

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(SHEET);
  if (!s) { s = ss.insertSheet(SHEET); s.appendRow(['사무소', '확인값', '설정(잠김)', '저장 시각', '버전']); }
  return s;
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function hex_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)
    .map(function (b) { return ((b + 256) % 256).toString(16).padStart(2, '0'); }).join('');
}
/* 칸 값 앞에 글자를 붙여 저장 — 시트가 숫자·날짜·수식으로 바꾸지 않게 */
function find_(s, id) {
  const n = s.getLastRow(); if (n < 2) return 0;
  const ids = s.getRange(2, 1, n - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === 'o' + id) return i + 2;
  return 0;
}
function doGet(e) {
  const id = String((e && e.parameter && e.parameter.id) || '');
  if (!HEX64.test(id)) return json_({ ok: false, err: 'ID' });
  const s = sheet_(); const r = find_(s, id);
  if (!r) return json_({ ok: true, none: true });
  const v = s.getRange(r, 1, 1, 5).getValues()[0];
  return json_({ ok: true, blob: String(v[2]).slice(1), at: String(v[3]).slice(1), ver: Number(v[4]) || 1 });
}
function doPost(e) {
  let b; try { b = JSON.parse(e.postData.contents); } catch (x) { return json_({ ok: false, err: 'BODY' }); }
  if (b.op && b.op !== 'put') return notifyPost_(b);
  const id = String(b.id || ''), auth = String(b.auth || ''), blob = String(b.blob || ''), na = b.newAuth ? String(b.newAuth) : '';
  if (b.op !== 'put' || !HEX64.test(id) || !HEX64.test(auth) || (na && !HEX64.test(na))) return json_({ ok: false, err: 'BAD' });
  if (blob.length > 45000 || !BLOB.test(blob)) return json_({ ok: false, err: 'BLOB' });
  const cache = CacheService.getScriptCache(); const fk = 'f' + id; const fails = Number(cache.get(fk) || 0);
  if (fails >= 10) return json_({ ok: false, err: 'LOCKED' });
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const s = sheet_(); const r = find_(s, id); const now = 't' + new Date().toISOString();
    if (!r) { s.appendRow(['o' + id, 'h' + hex_(na || auth), 'b' + blob, now, 1]); return json_({ ok: true, ver: 1, created: true }); }
    const v = s.getRange(r, 1, 1, 5).getValues()[0];
    if (String(v[1]) !== 'h' + hex_(auth)) { cache.put(fk, String(fails + 1), 3600); return json_({ ok: false, err: 'AUTH' }); }
    const ver = (Number(v[4]) || 1) + 1;
    s.getRange(r, 2, 1, 4).setValues([['h' + hex_(na || auth), 'b' + blob, now, ver]]);
    cache.remove(fk);
    return json_({ ok: true, ver: ver });
  } finally { lock.releaseLock(); }
}

/* ── 자동 점검 결과 알림 (검수기 2.6.74) ─────────────────────────────
   자동 점검이 끝나면 그 사무소가 고른 방법으로 결과를 보냄: 메일(이 계정 Gmail로 발송) 또는 카카오톡 "나에게 보내기"
   - 알림 설정·카카오 연결은 스크립트 속성 'n:'+사무소id 에 보관(시트에는 남기지 않음)
   - 설정 보기·바꾸기·시험·카카오 연결은 그 사무소 대표 비밀번호(사무소 설정 저장과 같은 확인값)가 있어야 함
   - 결과 보내기(notify)는 사용 코드만 있으면 됨(자동 점검 PC) — 6시간에 6번까지
   - 카카오: 스크립트 속성 KAKAO_REST_KEY(카카오 앱 REST API 키), KAKAO_SECRET(클라이언트 시크릿을 켰으면)을 대표가 직접 넣음
     카카오 앱 설정: 카카오 로그인 켜기, Redirect URI = NOTIFY_REDIRECT, 동의항목 "카카오톡 메시지 전송", 플랫폼 Web 사이트 도메인 = https://balpum79-code.github.io */
const NOTIFY_REDIRECT = 'https://balpum79-code.github.io/balpum/notify.html';
const SITE = 'https://balpum79-code.github.io/balpum/';
const MAIL_RE = /^[^\s@<>"',;]{1,64}@[^\s@<>"',;]{1,190}\.[A-Za-z]{2,24}$/;
const LINK_OK = /^https:\/\/(fin\.land\.naver\.com|m\.land\.naver\.com|new\.land\.naver\.com|balpum79-code\.github\.io)\/[^\s"<>]*$/;
function props_() { return PropertiesService.getScriptProperties(); }
function nload_(id) { try { return JSON.parse(props_().getProperty('n:' + id) || '{}'); } catch (x) { return {}; } }
function nsave_(id, o) { props_().setProperty('n:' + id, JSON.stringify(o)); }
function boss_(id, auth) {
  const cache = CacheService.getScriptCache(); const fk = 'f' + id; const fails = Number(cache.get(fk) || 0);
  if (fails >= 10) return 'LOCKED';
  const s = sheet_(); const r = find_(s, id); if (!r) return 'NOOFFICE';
  const v = s.getRange(r, 1, 1, 2).getValues()[0];
  if (String(v[1]) !== 'h' + hex_(auth)) { cache.put(fk, String(fails + 1), 3600); return 'AUTH'; }
  cache.remove(fk); return '';
}
function esc_(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function clean_(lines) {
  return (Array.isArray(lines) ? lines : []).slice(0, 60).map(function (l) {
    const u = String((l && l.u) || ''); return { t: String((l && l.t) || '').replace(/\s+/g, ' ').slice(0, 160), u: LINK_OK.test(u) ? u : '' };
  }).filter(function (l) { return l.t; });
}
/* 메일 */
function msend_(n, title, lines, link) {
  const foot = '매물광고 검수기 — 자동 점검이 끝나면 보내는 알림입니다. 그만 받으려면 검수기 "결과 알림"에서 받지 않음으로 바꾸세요.';
  const body = title + '\n\n' + lines.map(function (x) { return '· ' + x.t + (x.u ? '\n  ' + x.u : ''); }).join('\n') + (lines.length ? '\n\n' : '') + '결과 보기(PC): ' + link + '\n\n' + foot;
  const html = '<div style="font-family:sans-serif;font-size:15px;line-height:1.6"><p style="font-size:16px"><b>' + esc_(title) + '</b></p>'
    + (lines.length ? '<ul style="padding-left:18px;margin:0 0 12px">' + lines.map(function (x) { return '<li>' + esc_(x.t) + (x.u ? ' <a href="' + esc_(x.u) + '">매물 보기</a>' : '') + '</li>'; }).join('') + '</ul>' : '')
    + '<p><a href="' + esc_(link) + '">결과 보기(PC)</a></p><p style="color:#666;font-size:13px">' + esc_(foot) + '</p></div>';
  try { MailApp.sendEmail({ to: n.e, subject: '[매물광고 검수기] ' + title, body: body, htmlBody: html, name: '매물광고 검수기' }); return ''; }
  catch (x) { return 'MAIL'; }
}
/* 카카오톡 나에게 보내기 */
function kkey_() { return String(props_().getProperty('KAKAO_REST_KEY') || '').trim(); }
function ktoken_(payload) {
  const sec = String(props_().getProperty('KAKAO_SECRET') || '').trim(); if (sec) payload.client_secret = sec;
  const r = UrlFetchApp.fetch('https://kauth.kakao.com/oauth/token', { method: 'post', payload: payload, muteHttpExceptions: true });
  let j = {}; try { j = JSON.parse(r.getContentText()); } catch (x) {}
  return { code: r.getResponseCode(), j: j };
}
function kaccess_(id, n) {
  if (!n.kr) return '';
  if (n.ka && Number(n.kx || 0) > Date.now() + 60000) return n.ka;
  const t = ktoken_({ grant_type: 'refresh_token', client_id: kkey_(), refresh_token: n.kr });
  if (t.code !== 200 || !t.j.access_token) {
    if (t.code === 400 || t.code === 401) { n.kr = ''; n.ka = ''; n.kgone = new Date().toISOString(); nsave_(id, n); }
    return '';
  }
  n.ka = t.j.access_token; n.kx = Date.now() + (Number(t.j.expires_in) || 3600) * 1000; if (t.j.refresh_token) n.kr = t.j.refresh_token; nsave_(id, n);
  return n.ka;
}
function kshort_(title, lines) {
  let t = title, k = 0;
  for (let i = 0; i < lines.length; i++) { const add = '\n· ' + lines[i].t; if ((t + add).length > 180) break; t += add; k++; }
  if (k < lines.length) t += '\n외 ' + (lines.length - k) + '건';
  return t.slice(0, 200);
}
function ksend_(id, n, text, link) {
  const at = kaccess_(id, n); if (!at) return 'KAKAO_RELOGIN';
  const tpl = { object_type: 'text', text: text, link: { web_url: link, mobile_web_url: link }, button_title: '결과 보기' };
  const r = UrlFetchApp.fetch('https://kapi.kakao.com/v2/api/talk/memo/default/send', { method: 'post', headers: { Authorization: 'Bearer ' + at }, payload: { template_object: JSON.stringify(tpl) }, muteHttpExceptions: true });
  if (r.getResponseCode() === 200) return '';
  if (r.getResponseCode() === 401) { n.ka = ''; n.kx = 0; nsave_(id, n); }
  return 'KAKAO_' + r.getResponseCode();
}
/* 받는 방법은 메일·카카오톡 각각 켜고 끔(둘 다 가능). 예전 값(n.m)도 읽음 */
function flags_(n) { return { mail: n.mm != null ? !!n.mm : (n.m === 'mail' || n.m === 'both'), kakao: n.mk != null ? !!n.mk : (n.m === 'kakao' || n.m === 'both') }; }
function setFlags_(n, mail, kakao) { n.mm = !!mail; n.mk = !!kakao; n.m = n.mm && n.mk ? 'both' : n.mm ? 'mail' : n.mk ? 'kakao' : 'off'; }
/* → {sent: 보낸 곳 수, errs: [실패 사유], via: ['kakao','mail']} — 카카오만 켰는데 실패하면 메일 주소가 있을 때 메일로 대신 */
function deliver_(id, n, title, lines, link) {
  const f = flags_(n), out = { sent: 0, errs: [], via: [] };
  let kfail = '';
  if (f.kakao) { kfail = ksend_(id, n, kshort_(title, lines), link); if (kfail) out.errs.push(kfail); else { out.sent++; out.via.push('kakao'); } }
  if ((f.mail || (kfail && n.e)) && n.e) {
    const note = kfail ? (kfail === 'KAKAO_RELOGIN' ? ' (카카오 연결이 풀려 메일로도 보냅니다)' : ' (카카오톡을 보내지 못해 메일로 보냅니다)') : '';
    const m = msend_(n, title + note, lines, link); if (m) out.errs.push(m); else { out.sent++; out.via.push('mail'); }
  }
  if (!f.kakao && !f.mail) out.errs.push('OFF');
  return out;
}
function dres_(d) { return { ok: d.sent > 0, err: d.sent ? '' : (d.errs[0] || 'OFF'), part: d.sent && d.errs.length ? d.errs[0] : '', via: d.via }; }
function notifyPost_(b) {
  const op = String(b.op || ''), id = String(b.id || ''), auth = String(b.auth || '');
  if (op === 'report') return report_(b);
  if (op === 'kdone') return kdone_(b);
  if (!HEX64.test(id)) return json_({ ok: false, err: 'BAD' });
  if (op === 'notify') return notify_(id, b);
  if (!HEX64.test(auth)) return json_({ ok: false, err: 'BAD' });
  const bad = boss_(id, auth); if (bad) return json_({ ok: false, err: bad });
  const n = nload_(id);
  const view = function () { const f = flags_(n); return { ok: true, mode: n.m || 'off', mail_on: f.mail, kakao_on: f.kakao, mail: n.e || '', kakao: !!n.kr, kgone: n.kgone || '', kready: !!kkey_() }; };
  if (op === 'nget') return json_(view());
  if (op === 'nset') {
    let mo, ko;
    if (b.mail_on != null || b.kakao_on != null) { mo = !!b.mail_on; ko = !!b.kakao_on; }
    else { const m = String(b.mode || 'off'); if (['off', 'mail', 'kakao', 'both'].indexOf(m) < 0) return json_({ ok: false, err: 'BAD' }); mo = m === 'mail' || m === 'both'; ko = m === 'kakao' || m === 'both'; }
    const mail = String(b.mail || '').trim();
    if ((mail && !MAIL_RE.test(mail)) || (mo && !mail)) return json_({ ok: false, err: 'MAIL_BAD' });
    if (ko && !n.kr) return json_({ ok: false, err: 'NOKAKAO' });
    setFlags_(n, mo, ko); n.e = mail; n.t = new Date().toISOString(); nsave_(id, n);
    return json_(view());
  }
  if (op === 'ntest') return json_(dres_(deliver_(id, n, '시험 알림 — 자동 점검이 끝나면 이렇게 결과가 옵니다', [], SITE + 'batch.html')));
  if (op === 'kstart') {
    const key = kkey_(); if (!key) return json_({ ok: false, err: 'NOKEY' });
    const st = Utilities.getUuid(); CacheService.getScriptCache().put('ks' + st, id, 900);
    return json_({ ok: true, url: 'https://kauth.kakao.com/oauth/authorize?response_type=code&client_id=' + encodeURIComponent(key) + '&redirect_uri=' + encodeURIComponent(NOTIFY_REDIRECT) + '&scope=talk_message&state=' + st });
  }
  if (op === 'kdel') { const f = flags_(n); n.kr = ''; n.ka = ''; n.kx = 0; setFlags_(n, f.mail || (f.kakao && !!n.e), false); nsave_(id, n); return json_(view()); }
  return json_({ ok: false, err: 'BAD' });
}
function kdone_(b) {
  const st = String(b.state || ''), code = String(b.code || '');
  if (!/^[0-9a-f-]{36}$/.test(st) || !code || code.length > 600) return json_({ ok: false, err: 'BAD' });
  const cache = CacheService.getScriptCache(); const id = cache.get('ks' + st); if (!id) return json_({ ok: false, err: 'STATE' });
  cache.remove('ks' + st);
  if (!kkey_()) return json_({ ok: false, err: 'NOKEY' });
  const t = ktoken_({ grant_type: 'authorization_code', client_id: kkey_(), redirect_uri: NOTIFY_REDIRECT, code: code });
  if (t.code !== 200 || !t.j.refresh_token) return json_({ ok: false, err: 'KAKAO_TOKEN', why: String((t.j && (t.j.error_code || t.j.error)) || t.code).slice(0, 40) });
  const n = nload_(id);
  const f0 = flags_(n);
  n.kr = t.j.refresh_token; n.ka = t.j.access_token || ''; n.kx = Date.now() + (Number(t.j.expires_in) || 3600) * 1000; n.kgone = ''; setFlags_(n, f0.mail, true); n.t = new Date().toISOString(); nsave_(id, n);
  const r = ksend_(id, n, '카카오톡 연결됐습니다 — 자동 점검이 끝나면 여기로 결과가 옵니다.', SITE + 'batch.html');
  return json_({ ok: true, sent: !r, err: r, mail_on: f0.mail });
}
function notify_(id, b) {
  const n = nload_(id); const f = flags_(n); if (!f.mail && !f.kakao) return json_({ ok: true, off: true });
  const title = String(b.title || '').replace(/\s+/g, ' ').slice(0, 120); if (!title) return json_({ ok: false, err: 'BAD' });
  const cache = CacheService.getScriptCache(); const ck = 'nl' + id; const cnt = Number(cache.get(ck) || 0);
  if (cnt >= 6) return json_({ ok: false, err: 'LIMIT' });
  cache.put(ck, String(cnt + 1), 21600);
  return json_(dres_(deliver_(id, n, title, clean_(b.lines), SITE + 'batch.html')));
}
/* 편집기에서 한 번 실행 → 메일 보내기·외부 연결(카카오) 권한 허용 창이 뜸 */
function setup() { Session.getEffectiveUser().getEmail(); SpreadsheetApp.getActiveSpreadsheet().getUrl(); MailApp.getRemainingDailyQuota(); PropertiesService.getScriptProperties().getKeys(); UrlFetchApp.getRequest('https://kauth.kakao.com/oauth/token'); }

/* ── 검수 오류 신고 (검수기 2.6.133) ─────────────────────────────
   검수 결과 화면의 [검수 오류 신고]로 보낸 내용을 이 시트의 "검수 오류 신고" 탭에 한 줄씩 쌓고, 이 계정 메일로 알림.
   - 로그인·비밀번호 없이 받음 → 칸마다 길이 제한, 하루 300건, 같은 매물·같은 내용은 10분에 1번, 메일은 하루 50통까지
   - 받는 것: 검수기·확장 버전, 플랫폼, 매물번호·제목, 판정·지적 목록, 사무소 이름, 신고 내용, 읽어 온 광고 원문(공개된 광고 글)
   - 사용 코드·비밀번호·인증키는 받지 않음 */
const REPORT_SHEET = '검수 오류 신고';
function rsheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet(); let s = ss.getSheetByName(REPORT_SHEET);
  if (!s) { s = ss.insertSheet(REPORT_SHEET); s.appendRow(['받은 시각', '사무소', '검수기', '확장', '플랫폼', '매물번호', '제목', '판정', '지적', '신고 내용', '광고 원문', '처리']); s.setFrozenRows(1); }
  return s;
}
/* 수식으로 바뀌지 않게(=·+·-·@로 시작하면 ' 붙임) */
function cell_(v, n) { let t = String(v == null ? '' : v).replace(/\r/g, '').slice(0, n); if (/^[=+\-@]/.test(t)) t = "'" + t; return t; }
function report_(b) {
  const p = props_(); const day = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd'); const ck = 'rep:' + day; const cnt = Number(p.getProperty(ck) || 0);
  if (cnt >= 300) return json_({ ok: false, err: 'LIMIT' });
  const note = String(b.note || '').trim().slice(0, 500); const no = String(b.no || '').slice(0, 40); const office = String(b.office || '').slice(0, 60);
  const cache = CacheService.getScriptCache(); const dk = 'r' + hex_(no + '|' + note + '|' + office).slice(0, 40);
  if (cache.get(dk)) return json_({ ok: true, dup: true });
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    rsheet_().appendRow([Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'), cell_(office, 60), cell_(b.v, 20), cell_(b.ext, 20), cell_(b.site, 20), cell_(no, 40), cell_(b.title, 120), cell_(b.verdict, 60), cell_(b.res, 800), cell_(note, 500), cell_(b.text, 6000), '']);
    p.setProperty(ck, String(cnt + 1)); cache.put(dk, '1', 600);
  } finally { lock.releaseLock(); }
  try {
    const me = Session.getEffectiveUser().getEmail();
    if (me && cnt < 50) MailApp.sendEmail({ to: me, name: '매물광고 검수기',
      subject: '[매물광고 검수기] 검수 오류 신고 — ' + (office || '사무소 미상') + ' · ' + no,
      body: '신고 내용: ' + (note || '(없음)') + '\n매물: ' + String(b.site || '').slice(0, 20) + ' ' + no + ' ' + String(b.title || '').slice(0, 80) + '\n지적: ' + String(b.res || '').slice(0, 300)
        + '\n\n모든 신고: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl() + ' ("' + REPORT_SHEET + '" 탭)\nClaude에게 "의견 시트 확인해"라고 하면 읽고 고칩니다.' });
  } catch (x) {}
  return json_({ ok: true });
}
