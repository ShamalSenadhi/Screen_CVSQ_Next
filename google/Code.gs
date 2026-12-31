// Optional: paste the ID of a second spreadsheet to keep frame data there. Leave empty to use a "Frames" tab.
var FRAMES_ID = '';
function doPost(e) {
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var p = JSON.parse(e.postData.contents), ss = SpreadsheetApp.getActiveSpreadsheet();
    var res = ss.getSheetByName('Results') || ss.insertSheet('Results');
    var head = res.getLastRow() ? res.getRange(1, 1, 1, res.getLastColumn()).getValues()[0] : [];
    if (head.length && res.getRange(1, 1, res.getLastRow(), 1).getValues().some(function (r) { return r[0] === p.sid; })) return reply({ ok: true });
    Object.keys(p.data).forEach(function (k) { if (head.indexOf(k) < 0) head.push(k); });
    add(FRAMES_ID ? SpreadsheetApp.openById(FRAMES_ID) : ss, 'Frames', ['session', 'frame', 'clock_time', 'elapsed_s', 'step', 'face_detected', 'ear', 'ear_ratio_to_baseline', 'below_blink_threshold', 'eye_closed', 'blink_number', 'blink_duration_ms', 'blink_min_ear', 'blink_incomplete', 'iris_x', 'iris_y', 'head_yaw', 'head_pitch', 'head_roll_deg', 'gaze_x', 'gaze_y', 'ear_left', 'ear_right', 'perclos_60s_pct', 'blink_rate_60s_per_min', 'mean_ear_60s', 'blinks_so_far', 'incomplete_blinks_60s_pct', 'mean_blink_ms_60s', 'seconds_since_last_blink', 'fixation_number', 'fixation_duration_ms', 'regression', 'off_screen', 'gaze_speed'], p.frames);
    grow(res, res.getLastRow() + 1, head.length);
    res.getRange(1, 1, 1, head.length).setValues([head]);
    res.appendRow(head.map(function (k) { return safe(p.data[k]); }));
    return reply({ ok: true });
  } catch (err) { return reply({ ok: false, error: String(err) }); }
  finally { lock.releaseLock(); }
}
function add(ss, name, head, rows) {
  var s = ss.getSheetByName(name) || ss.insertSheet(name);
  if (!s.getLastRow()) s.appendRow(head);
  grow(s, s.getLastRow() + rows.length, head.length);
  if (rows.length) s.getRange(s.getLastRow() + 1, 1, rows.length, head.length).setValues(rows.map(function (r) { return r.map(safe); }));
}
// setValues fails outside the grid (a new tab has 1000 rows and 26 columns), so enlarge it first
function grow(s, rows, cols) {
  if (rows > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), rows - s.getMaxRows());
  if (cols > s.getMaxColumns()) s.insertColumnsAfter(s.getMaxColumns(), cols - s.getMaxColumns());
}
// keep leading + or 0 in phone numbers and block formula injection
function safe(v) { return v === undefined || v === null ? '' : typeof v === 'string' && /^[=+\-@0]/.test(v) ? "'" + v : v; }
function reply(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
