// CVS-Q screening: details -> camera (required) -> calibration -> baseline -> 5 readings -> 16 symptoms -> submit to Google Sheets.
import { esc, uid, mean, isNum } from "../util.js";
import { EyeCapture } from "../eye.js"; import { compute, fitGaze, idt } from "../features.js";

const SYM = [
 ["Burning","Your eyes feel hot or sting, like when smoke or soap gets in them.","🔥"],["Itching","Your eyes tickle and you want to rub or scratch them.","✋"],["Foreign body feeling","It feels like sand, dust or an eyelash is inside your eye, even if nothing is there.","⏳"],["Tearing","Your eyes fill with water or tears run, although you are not crying.","💧"],
 ["Excessive blinking","You keep blinking again and again, more than usual.","😉"],["Eye redness","The white part of your eye turns pink or red.","🔴"],["Eye pain","Your eyes hurt or ache, inside or around them.","⚡"],["Heavy eyelids","Your eyelids feel heavy, as if you are sleepy, and it is hard to keep them open.","😪"],
 ["Dryness","Your eyes feel dry or rough, as if they need water or eye drops.","🏜️"],["Blurred vision","Letters or pictures look unclear or smudged.","🌫️"],["Double vision","One letter or object looks like two.","👥"],["Difficulty focusing near","It takes effort to see close things clearly, such as small text on a phone.","🔍"],
 ["Light sensitivity","The screen or room lights feel too bright, so you squint or look away.","☀️"],["Coloured halos","You see coloured circles around lamps or bright spots on the screen.","🌈"],["Sight getting worse","You feel your eyesight is weaker than before.","👓"],["Headache","Your head hurts during or after using a screen.","🤕"]];
const DOTS = [0.1,0.5,0.9].flatMap((y)=>[0.1,0.5,0.9].map((x)=>[x,y]));
const WORK = "Many people now spend most of their working day looking at computers, tablets and phones. When we concentrate on a screen, we often blink less, and some blinks do not close the eyes fully. This can leave the surface of the eyes dry and uncomfortable. The work environment also matters. Bright windows or ceiling lights can cause glare on the screen, while air conditioning and fans can dry the eyes. A screen that is too close, too high or set with very small text makes the eyes work harder. Simple habits can help. Place the screen about an arm's length away, with the top at or slightly below eye level. Increase the text size when reading is difficult. Reduce reflections by moving the screen or closing blinds. Many people also follow the 20-20-20 rule: every twenty minutes, look at something about twenty feet away for twenty seconds. Remember to blink fully, take short breaks and have regular eye examinations. If discomfort continues, speak to an eye care professional.";
const CSS = `#cam{position:fixed;right:12px;bottom:12px;width:150px;padding:6px;margin:0;z-index:50}#cam video{width:100%;height:auto;display:block;border-radius:8px}#cs{font-size:11px}
#step{font-size:19px;line-height:1.6;margin-bottom:170px}#step h2{font-size:28px}#step .read{font-size:22px;line-height:1.9}#step .sub,#step .opt{font-size:18px}#step .btn{font-size:18px}
@media(max-width:600px){#cam{width:100px}#step .read{font-size:20px}}`;
const BASE = "Please read this neutral text silently at your normal pace. Rivers carry water from high ground to the sea. Along the way they shape valleys, feed forests and provide a path for travellers. Seasons change the flow: spring brings fast water, summer slows it, and autumn leaves gather along the banks. Keep your head still and your eyes on the screen.";
export const S = { stage: "form" };
const $ = (s) => document.querySelector(s);
const pic = (icon) => `<svg viewBox="0 0 120 80" width="150" role="img" aria-label="symptom picture"><path d="M5 40Q60-5 115 40Q60 85 5 40Z" fill="#fff" stroke="#334" stroke-width="3"/><circle cx="60" cy="40" r="17" fill="#47a"/><circle cx="60" cy="40" r="8" fill="#123"/><text x="88" y="28" font-size="28">${icon}</text></svg>`;
const err = (m) => { const e = $("#err"); e.innerHTML = m ? `<div class="errb">${m}</div>` : ""; };
const card = (html) => { $("#step").innerHTML = html + `<div id="err" role="alert"></div>`; window.scrollTo(0, 0); };
const next = (label = "Next") => `<div class="row" style="margin-top:14px"><button class="btn" id="next">${label}</button></div>`;

export function renderForm(root) {
  S.stage = "form";
  const inp = (id, label, type = "text", extra = "") => `<div class="fld"><label for="${id}">${label} *</label><input id="${id}" name="${id}" type="${type}" ${extra} required></div>`;
  const sel = (id, label, o) => `<div class="fld"><label for="${id}">${label} *</label><select id="${id}" name="${id}" required><option value="">Select…</option>${o.map((x) => `<option>${x}</option>`).join("")}</select></div>`;
  root.innerHTML = `<div class="hero"><h2>ScreenFit · Computer Vision Syndrome check</h2><p>Camera check, two short readings and 16 eye-symptom questions.</p></div>
  <form class="card" id="frm"><div class="fg">${inp("name","Full name")}${inp("age","Age","number",'min="18" max="80"')}${sel("gender","Gender",["Female","Male","Other","Prefer not to say"])}${inp("email","Email","email")}${inp("phone","Contact number","tel",'pattern="\\+?[0-9 \\-]{9,15}"')}${inp("screen_hours","Screen hours per day","number",'min="0" max="18" step="0.5"')}${sel("eyewear","Eyewear",["None","Glasses","Contact lenses","Both"])}</div>
  <label class="opt"><input type="checkbox" required> <span>I agree to take part. My webcam is analysed in this browser and video is never recorded. My details, answers and eye measurements are saved to the organiser's Google Sheet. This is not a diagnosis.</span></label>
  <button class="btn" type="submit">Continue to camera</button></form>`;
  $("#frm").onsubmit = (e) => { e.preventDefault(); S.meta = Object.fromEntries(new FormData(e.target)); camera(root); };
}

function camera(root) {
  S.stage = "run"; S.sid = uid(); S.ans = []; S.read = [];
  root.innerHTML = `<style>${CSS}</style><div class="card" id="step"></div><div class="card" id="cam"><div id="v"></div><div class="sub" id="cs"></div></div>`;
  const eye = (S.eye = new EyeCapture(document.createElement("video")));
  Object.assign(eye.video, { className: "pv", muted: true, playsInline: true }); $("#v").appendChild(eye.video);
  window.onbeforeunload = (e) => { e.preventDefault(); e.returnValue = ""; };
  card(`<h2>Turn on your camera</h2><p>The camera is required. Face the screen, about 60 cm away, with light in front of you.</p>${next("Start camera")}`);
  $("#next").onclick = async () => {
    const b = $("#next"); b.disabled = true;
    if (!eye.playing && !(await eye.start((m) => ($("#cs").textContent = m)))) { b.disabled = false; return err("Allow camera access, then try again."); }
    b.textContent = "Start calibration"; b.disabled = false;
    b.onclick = () => (seen() ? calibrate() : err("Your face is not clearly detected. Adjust your position and light."));
  };
}
const seen = () => S.eye.rows.length > 45 && S.eye.faceRate() >= 0.8;

function calibrate() {
  S.eye.label = "calib"; let i = 0; $("#cam").style.opacity = "0";
  card(`<h2>Look at each dot until it moves</h2><div class="cal">${DOTS.map(() => "<i></i>").join("")}</div>`);
  const show = () => {
    if (i === 9) { clearInterval(t); S.eye.target = [NaN, NaN]; $("#cam").style.opacity = "1"; return reading(0); }
    document.querySelectorAll(".cal i").forEach((d, k) => (d.className = k === i ? "on" : "")); S.eye.target = DOTS[i++];
  };
  const t = setInterval(show, 6000); show();
}

// p = 0 is the baseline; 1 is the workplace reading. No timer is shown; a minimum time guards against skipping.
function reading(p) {
  const text = p ? WORK : BASE, words = text.split(/\s+/).length, t0 = Date.now();
  S.eye.label = p ? `read${p}` : "baseline";
  card(`<h2>${p ? "Your eyes at work" : "Warm-up reading"}</h2><p class="read">${esc(text)}</p>${next("I have finished reading")}`);
  $("#next").onclick = () => {
    const s = (Date.now() - t0) / 1000;
    if (!seen()) return err("Face not detected. Please face the camera.");
    if (s < words / 8) return err("Please read the whole text before continuing.");
    if (p) S.read.push({ s, wpm: (words * 60) / s });
    p < 1 ? reading(p + 1) : symptom(0);
  };
}

function symptom(i) {
  S.eye.label = "cvsq"; const [name, desc, icon] = SYM[i];
  const radios = (n, o) => o.map(([v, l]) => `<label class="opt"><input type="radio" name="${n}" value="${v}"> <span>${l}</span></label>`).join("");
  card(`<div class="sub">Symptom ${i + 1} of 16</div><h2>${name}</h2>${pic(icon)}<p><b>How often do you have “${name.toLowerCase()}” while using a computer or doing digital activity (phone, tablet)?</b></p><p class="sub">${desc}</p>${radios("f", [[0,"Never"],[1,"Occasionally (now and then, or about once a week)"],[2,"Often or always (2–3 times a week or nearly every day)"]])}<div id="int" hidden><p><b>How strong is it?</b></p>${radios("n", [[1,"Moderate"],[2,"Intense"]])}</div>${next(i < 15 ? "Next" : "Finish")}`);
  const val = (n) => $(`input[name=${n}]:checked`)?.value;
  document.querySelectorAll("input[name=f]").forEach((r) => (r.onchange = () => ($("#int").hidden = r.value === "0")));
  $("#next").onclick = () => {
    const f = val("f"), n = val("n");
    if (f === undefined || (f !== "0" && !n)) return err("Please answer before continuing.");
    const freq = +f, intensity = freq ? +n : 0, x = freq * intensity;
    S.ans[i] = { freq, intensity, score: x === 4 ? 2 : x ? 1 : 0 };
    i < 15 ? symptom(i + 1) : finish();
  };
}

function finish() {
  S.eye.label = "end"; S.eye.stop(); $("#cam").hidden = true;
  const rows = S.eye.release(), f = compute(rows);
  if (!f) { card(`<h2>Not enough eye data</h2><p>Please repeat the session with better lighting.</p>${next("Restart")}`); $("#next").onclick = () => location.reload(); return; }
  const score = S.ans.reduce((a, x) => a + x.score, 0), st = f.stats, ev = f.events, mins = f.frames.duration_s / 60;
  const data = { session: S.sid, date: new Date().toISOString(), ...S.meta, cvsq_score: score, cvs_result: score >= 6 ? "CVS (score 6 or more)" : "Below CVS cut-off" };
  S.ans.forEach((a, i) => { const k = SYM[i][0]; data[`${k} frequency`] = a.freq; data[`${k} intensity`] = a.intensity; data[`${k} score`] = a.score; });
  Object.assign(data, st, f.frames, { blinks_total: ev.length, blink_rate_per_min: ev.length / mins, mean_blink_ms: ev.length ? mean(ev.map((e) => e.dur_ms)) : "", gaze_error_deg: f.quality.gaze_err_deg });
  f.phases.forEach(({ phase, ...v }) => Object.entries(v).forEach(([k, x]) => (data[`${phase}_${k}`] = x)));
  f.para.forEach(({ para, ...v }) => {
    Object.entries(v).forEach(([k, x]) => (data[`read${para}_${k}`] = x));
    data[`read${para}_seconds`] = S.read[para - 1].s; data[`read${para}_wpm`] = S.read[para - 1].wpm;
    const r = rows.filter((q) => q.label === `read${para}` && q.ok === 1);
    ["ix", "iy", "yaw", "pitch", "roll"].forEach((k) => (data[`read${para}_mean_${k}`] = mean(r.map((q) => q[k]).filter(isNum))));
  });
  const model = fitGaze(rows).model, start = rows[0].t, r4 = (v) => (isNum(v) ? Math.round(v * 1e4) / 1e4 : "");
  const frames = rows.map((r, i) => {
    const d = new Date(r.t * 1000), g = model && r.ok ? model.predict([r.ix, r.iy, r.yaw, r.pitch]) : [];
    const el = r.t - start, b = r.ok ? ev.findIndex((e) => el >= e.t - 1e-6 && el < e.t + e.dur_ms / 1000 - 1e-6) : -1, e = ev[b];
    return [S.sid, i + 1, `${d.toTimeString().slice(0, 8)}.${String(d.getMilliseconds()).padStart(3, "0")}`, r4(r.t - start), r.label, r.ok, r4(r.ear), r4(r.ear / st.ear0), r.ok ? +(r.ear < st.thr_blink) : "", r.ok ? +(r.ear < st.thr_close) : "", e ? b + 1 : "", e ? r4(e.dur_ms) : "", e ? r4(e.min_ear) : "", e ? +(e.min_ear > st.thr_close) : "", r4(r.ix), r4(r.iy), r4(r.yaw), r4(r.pitch), r4(r.roll), r4(g[0]), r4(g[1])];
  });
  const rolls = rows.filter((q) => q.ok === 1).map((q) => q.roll).filter(isNum), rm = mean(rolls);
  Object.assign(data, { head_roll_mean_deg: rm, head_roll_sd_deg: Math.sqrt(mean(rolls.map((v) => (v - rm) ** 2))) });
  // rolling 60 s measures and eye movements for every frame (columns are added after gaze_y)
  const WIN = 60, el = rows.map((q) => q.t - start), pct = (n, d) => (d ? r4((100 * n) / d) : "");
  const done = ev.map((e) => ({ ...e, end: e.t + e.dur_ms / 1000 }));
  let a = 0, face = 0, closed = 0, sum = 0, nb = 0, first = 0;
  const add = (q, k) => { if (q.ok) { face += k; sum += k * q.ear; closed += k * (q.ear < st.thr_close); } };
  rows.forEach((q, i) => {
    add(q, 1); while (el[i] - el[a] > WIN) add(rows[a++], -1);
    while (nb < done.length && done[nb].end <= el[i]) nb++;
    while (first < nb && done[first].end < el[i] - WIN) first++;
    const w = done.slice(first, nb), span = Math.min(el[i], WIN), ok10 = span >= 10;
    frames[i].push(r4(q.earL), r4(q.earR), ok10 ? pct(closed, face) : "", ok10 ? r4((w.length * 60) / span) : "", face ? r4(sum / face) : "", nb,
      pct(w.filter((e) => e.min_ear > st.thr_close).length, w.length), w.length ? r4(mean(w.map((e) => e.dur_ms))) : "", nb ? r4(el[i] - done[nb - 1].end) : "", "", "", "", "", "");
  });
  if (model) {
    const idx = rows.map((q, i) => i).filter((i) => rows[i].ok), g = idx.map((i) => model.predict([rows[i].ix, rows[i].iy, rows[i].yaw, rows[i].pitch])), n = frames[0].length;
    idx.forEach((i, k) => {
      frames[i][n - 2] = +g[k].some((v) => v < -0.1 || v > 1.1);
      const dt = k ? rows[i].t - rows[idx[k - 1]].t : 0; if (dt > 0) frames[i][n - 1] = r4(Math.hypot(g[k][0] - g[k - 1][0], g[k][1] - g[k - 1][1]) / dt);
    });
    let prev = null;
    idt(g, idx.map((i) => rows[i].t)).forEach(([t, dur, c], f) => {
      const back = prev && ((Math.abs(c[1] - prev[1]) < 0.05 && c[0] - prev[0] < -0.06) || c[1] - prev[1] < -0.08); prev = c;
      idx.forEach((i) => { if (rows[i].t >= t && rows[i].t <= t + dur) { frames[i][n - 5] = f + 1; frames[i][n - 4] = r4(dur * 1000); frames[i][n - 3] = rows[i].label.startsWith("read") ? +!!back : ""; } });
    });
  }
  Object.assign(data, { perclos_overall_pct: pct(f.frames.closed, f.frames.face), incomplete_blink_overall_pct: pct(ev.filter((e) => e.min_ear > st.thr_close).length, ev.length) });
  const payload = { sid: S.sid, frames, data };
  card(`<h2>All done</h2><p>Press Submit to save your results.</p>${next("Submit")}`);
  $("#next").onclick = async () => {
    const b = $("#next"); b.disabled = true; b.textContent = "Saving…"; err("");
    try {
      const res = await fetch("/api/sheet", { method: "POST", headers: { "Content-Type": "application/gzip" }, body: await new Response(new Blob([JSON.stringify(payload)]).stream().pipeThrough(new CompressionStream("gzip"))).blob() });
      if (!res.ok) throw new Error((await res.json()).error);
      window.onbeforeunload = null; S.stage = "done";
      card(`<h2>Saved. Thank you!</h2><p>Your CVS-Q score: <b>${score}</b> / 32. ${data.cvs_result}. This is a screening result, not a diagnosis.</p><a class="btn" href="/" onclick="location.reload()">New session</a>`);
    } catch (e) { b.disabled = false; b.textContent = "Submit"; err("Not saved: " + esc(e.message) + ". Press Submit again."); }
  };
}
