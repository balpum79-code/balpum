/* 부동산 매물광고 검수기 — 사무소 설정 저장소 (구글 시트 + Apps Script 웹 앱)
   검수기 "사무소 설정" 화면에서 대표가 저장한 회사 기준값을 사무소별로 보관하고, 같은 사용 코드를 쓰는 PC가 읽어 갑니다.
   - 시트에는 사무소별로 잠긴 값(그 사무소 사용 코드로 잠김)과 쓰기 확인값의 해시만 저장됩니다. 이 시트에서는 내용을 읽을 수 없습니다.
   - 사무소 설정 비밀번호를 잊은 사무소는 시트에서 그 줄을 지우면, 다음 저장 때 새 비밀번호를 정할 수 있습니다.
   - 비밀번호를 10번 틀리면 1시간 동안 그 사무소 저장을 막습니다.
   배포: 배포 → 새 배포 → 유형 "웹 앱" → 다음 사용자로 실행 "나", 액세스 권한 "모든 사용자" */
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
