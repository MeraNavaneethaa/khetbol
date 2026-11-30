/* KhetBol: voice-first crop damage report. One flow, six steps, no typing needed. */
(function () {
  'use strict';
  const { CROPS, CAUSES, parseCrop, parseCause, parseLoc, parseArea, parseYesNo, parseLang, fieldFrom, parseChoice, isOffTopic } = window.KB;
  const $ = s => document.querySelector(s);
  const LOCALE = { hi: 'hi-IN', mr: 'mr-IN', te: 'te-IN' };
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const TTS = 'speechSynthesis' in window;
  const ABORT = new Error('aborted');
  const SILENCE_MS = 6000, SPEAKING_CAP_MS = 12000, LOW_CONF = 0.7;

  const S = { lang: null, running: false, token: 0, demo: !SR, last: null, repeat: false,
              report: {}, flags: [], stopListen: null, cancelSpeak: null, demoResolve: null };

  // ------------------------------------------------------------ prompts
  const L = {
    hi: {
      q_crop: 'कौन सी फसल खराब हुई?',
      q_cause: 'नुकसान कैसे हुआ? बारिश, ओला, सूखा या कीड़ा?',
      q_loc: 'गाँव का नाम और सर्वे नंबर बताइए।',
      q_area: 'कितने एकड़ में नुकसान हुआ?',
      ex_crop: 'जैसे सोयाबीन, कपास या गेहूँ।',
      ex_cause: 'जैसे बारिश, ओला, सूखा या कीड़ा।',
      ex_loc: 'जैसे रामपुर, सर्वे नंबर एक एक दो।',
      ex_area: 'जैसे दो एकड़ या ढाई एकड़।',
      missing_village: 'गाँव का नाम भी बताइए।',
      missing_survey: 'अब सर्वे नंबर बताइए।',
      silence: 'आवाज़ सुनाई नहीं दी। फिर से बोलिए।',
      noisy: 'आवाज़ साफ़ नहीं आ रही। शांत जगह पर जाइए।',
      rephrase: 'समझ नहीं आया।',
      pick: 'आवाज़ साफ़ नहीं थी।',
      opt: (n, x) => `${n} के लिए ${x}`,
      sure: x => `क्या आपने ${x} कहा?`,
      offtopic: 'मैं सिर्फ़ फसल नुकसान की रिपोर्ट करता हूँ।',
      unk: 'पता नहीं',
      readback: r => `${r.crop}, ${r.cause}, गाँव ${r.village}, सर्वे नंबर ${r.survey}, ${r.area} एकड़। सही है?`,
      change: 'क्या बदलना है? फसल, कारण, गाँव या एकड़?',
      saved: id => `रिपोर्ट दर्ज हो गई। आपका नंबर है ${id}.`,
      savedFlag: id => `रिपोर्ट दर्ज हो गई, पर कुछ जानकारी की जाँच के लिए हमारा आदमी फोन करेगा। आपका नंबर है ${id}.`,
      micDenied: 'माइक की अनुमति दीजिए, या नीचे डेमो मोड चालू कीजिए।',
      offline: 'नेटवर्क नहीं है। रिपोर्ट फ़ोन में सुरक्षित है और बाद में भेजी जाएगी।'
    },
    mr: {
      q_crop: 'कोणते पीक खराब झाले?',
      q_cause: 'नुकसान कसे झाले? पाऊस, गारपीट, दुष्काळ की कीड?',
      q_loc: 'गावाचे नाव आणि सर्वे नंबर सांगा.',
      q_area: 'किती एकरात नुकसान झाले?',
      ex_crop: 'जसे सोयाबीन, कापूस किंवा गहू.',
      ex_cause: 'जसे पाऊस, गारपीट, दुष्काळ किंवा कीड.',
      ex_loc: 'जसे रामपूर, सर्वे नंबर एक एक दोन.',
      ex_area: 'जसे दोन एकर किंवा अडीच एकर.',
      missing_village: 'गावाचे नावही सांगा.',
      missing_survey: 'आता सर्वे नंबर सांगा.',
      silence: 'आवाज ऐकू आला नाही. पुन्हा बोला.',
      noisy: 'आवाज स्पष्ट येत नाही. शांत जागी जा.',
      rephrase: 'समजले नाही.',
      pick: 'आवाज स्पष्ट नव्हता.',
      opt: (n, x) => `${n} साठी ${x}`,
      sure: x => `तुम्ही ${x} म्हणालात का?`,
      offtopic: 'मी फक्त पीक नुकसानीचा अहवाल घेतो.',
      unk: 'माहीत नाही',
      readback: r => `${r.crop}, ${r.cause}, गाव ${r.village}, सर्वे नंबर ${r.survey}, ${r.area} एकर. बरोबर आहे का?`,
      change: 'काय बदलायचे आहे? पीक, कारण, गाव की एकर?',
      saved: id => `अहवाल नोंदवला गेला. तुमचा नंबर आहे ${id}.`,
      savedFlag: id => `अहवाल नोंदवला गेला, पण काही माहिती तपासण्यासाठी आमचा माणूस फोन करेल. तुमचा नंबर आहे ${id}.`,
      micDenied: 'माइकची परवानगी द्या, किंवा खाली डेमो मोड सुरू करा.',
      offline: 'नेटवर्क नाही. अहवाल फोनमध्ये सुरक्षित आहे, नंतर पाठवला जाईल.'
    },
    te: {
      q_crop: 'ఏ పంట పాడైంది?',
      q_cause: 'నష్టం ఎలా జరిగింది? వర్షం, వడగళ్ళు, కరువు లేదా పురుగు?',
      q_loc: 'గ్రామం పేరు మరియు సర్వే నంబర్ చెప్పండి.',
      q_area: 'ఎన్ని ఎకరాల్లో నష్టం జరిగింది?',
      ex_crop: 'ఉదాహరణకు సోయాబీన్, పత్తి లేదా గోధుమ.',
      ex_cause: 'ఉదాహరణకు వర్షం, వడగళ్ళు, కరువు లేదా పురుగు.',
      ex_loc: 'ఉదాహరణకు రామాపురం, సర్వే నంబర్ ఒకటి ఒకటి రెండు.',
      ex_area: 'ఉదాహరణకు రెండు ఎకరాలు లేదా రెండున్నర ఎకరాలు.',
      missing_village: 'గ్రామం పేరు కూడా చెప్పండి.',
      missing_survey: 'ఇప్పుడు సర్వే నంబర్ చెప్పండి.',
      silence: 'శబ్దం వినిపించలేదు. మళ్ళీ చెప్పండి.',
      noisy: 'శబ్దం స్పష్టంగా లేదు. ప్రశాంతమైన చోటుకు వెళ్ళండి.',
      rephrase: 'అర్థం కాలేదు.',
      pick: 'శబ్దం స్పష్టంగా లేదు.',
      opt: (n, x) => `${n} కోసం ${x}`,
      sure: x => `మీరు ${x} అన్నారా?`,
      offtopic: 'నేను పంట నష్టం నివేదికలు మాత్రమే తీసుకుంటాను.',
      unk: 'తెలియదు',
      readback: r => `${r.crop}, ${r.cause}, గ్రామం ${r.village}, సర్వే నంబర్ ${r.survey}, ${r.area} ఎకరాలు. సరైనదేనా?`,
      change: 'ఏం మార్చాలి? పంట, కారణం, గ్రామం లేదా ఎకరాలు?',
      saved: id => `నివేదిక నమోదైంది. మీ నంబర్ ${id}.`,
      savedFlag: id => `నివేదిక నమోదైంది, కానీ కొన్ని వివరాలు తనిఖీ చేయడానికి మా మనిషి ఫోన్ చేస్తారు. మీ నంబర్ ${id}.`,
      micDenied: 'మైక్ అనుమతి ఇవ్వండి, లేదా కింద డెమో మోడ్ ఆన్ చేయండి.',
      offline: 'నెట్‌వర్క్ లేదు. నివేదిక ఫోన్‌లో భద్రంగా ఉంది, తర్వాత పంపబడుతుంది.'
    }
  };
  const GREET = {
    hi: 'नमस्कार। हिंदी, मराठी या तेलुगु? बोलिए।',
    mr: 'नमस्कार. हिंदी, मराठी की तेलुगू? सांगा.',
    te: 'నమస్కారం. హిందీ, మరాఠీ లేదా తెలుగు? చెప్పండి.'
  };
  const T = (k, ...a) => { const v = L[S.lang || 'hi'][k]; return typeof v === 'function' ? v(...a) : v; };

  // ------------------------------------------------------------ steps
  const cropName = id => { const c = CROPS.find(x => x.id === id); return c ? c[S.lang || 'hi'] : T('unk'); };
  const causeName = id => { const c = CAUSES.find(x => x.id === id); return c ? c[S.lang || 'hi'] : T('unk'); };
  const STEPS = {
    crop:  { n: 2, label: 'Crop',     parse: parseCrop,  complete: () => true, name: cropName,  opts: ['soybean', 'cotton', 'wheat'],  show: cropName },
    cause: { n: 3, label: 'Cause',    parse: parseCause, complete: () => true, name: causeName, opts: ['flood', 'hail', 'drought'],    show: causeName },
    loc:   { n: 4, label: 'Location', parse: parseLoc,   complete: v => !!(v.village && v.survey), show: v => `${v.village || ''} ${v.survey || ''}` },
    area:  { n: 5, label: 'Area',     parse: parseArea,  complete: () => true, show: v => String(v) }
  };

  // ------------------------------------------------------------ UI helpers
  function setMode(m) {
    const mic = $('#mic');
    mic.classList.toggle('speaking', m === 'speaking');
    mic.classList.toggle('listening', m === 'listening');
    $('#state').textContent = m === 'speaking' ? 'App is speaking · tap mic to answer now'
      : m === 'listening' ? 'Listening… speak now'
      : S.running ? 'One moment…' : 'Tap to start · शुरू करने के लिए दबाइए';
  }
  const setCaption = t => { $('#caption').textContent = t; };
  const setTranscript = t => { $('#transcript').textContent = t; };
  function setProgress(n, label) {
    $('#barfill').style.width = (n / 6 * 100) + '%';
    $('#steptxt').textContent = `Step ${n} of 6 · ${label}`;
  }
  function banner(msg) { const b = $('#banner'); b.textContent = msg || ''; b.classList.toggle('on', !!msg); }
  function toast(msg) { const b = $('#toast'); b.textContent = msg; b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 5000); }
  function flag(why) { if (!S.flags.includes(why)) S.flags.push(why); }
  function checkAbort(tok) { if (tok !== S.token) throw ABORT; }

  // ------------------------------------------------------------ speech out
  function sayOnce(text, lang, rate) {
    const tok = S.token;
    setCaption(text);
    S.last = { text, lang };
    return new Promise(res => {
      if (!TTS) { setTimeout(res, Math.min(2500, 400 + text.length * 40)); return; }
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = LOCALE[lang]; u.rate = rate || 0.9;
      const voices = speechSynthesis.getVoices();
      const v = voices.find(x => x.lang.replace('_', '-') === LOCALE[lang]) || voices.find(x => x.lang.startsWith(lang));
      if (v) u.voice = v;
      let done = false, timer;
      const fin = () => { if (done) return; done = true; clearTimeout(timer); S.cancelSpeak = null; res(); };
      timer = setTimeout(fin, 3000 + text.length * 120);   // some Android builds never fire onend
      u.onend = fin; u.onerror = fin;
      S.cancelSpeak = () => { speechSynthesis.cancel(); fin(); };
      setMode('speaking');
      speechSynthesis.speak(u);
    }).then(() => { setMode('idle'); checkAbort(tok); });
  }
  async function say(text, lang, rate) {
    do { S.repeat = false; await sayOnce(text, lang || S.lang || 'hi', rate); } while (S.repeat);
  }

  // ------------------------------------------------------------ speech in
  function listen() {
    const tok = S.token;
    return new Promise(res => {
      let finished = false, timer, rec = null;
      const finish = v => {
        if (finished) return; finished = true; clearTimeout(timer);
        S.stopListen = null; S.demoResolve = null;
        try { rec && rec.abort(); } catch (e) {}
        setMode('idle'); res(v);
      };
      const arm = ms => { clearTimeout(timer); timer = setTimeout(() => finish(null), ms); };
      S.stopListen = () => finish(null);
      setMode('listening'); setTranscript('');
      if (S.demo || !SR) {
        arm(30000);
        S.demoResolve = (text, conf) => { setTranscript(text || ''); finish(text ? { text, conf: conf == null ? 0.95 : conf } : null); };
        return;
      }
      arm(SILENCE_MS);
      rec = new SR();
      rec.lang = LOCALE[S.lang || 'hi'];
      rec.interimResults = true; rec.maxAlternatives = 1; rec.continuous = false;
      rec.onresult = e => {
        arm(SPEAKING_CAP_MS);
        let txt = '', conf = 0, isFinal = false;
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i]; txt += r[0].transcript;
          if (r.isFinal) { isFinal = true; conf = r[0].confidence; }
        }
        setTranscript(txt);
        if (isFinal) finish({ text: txt.trim(), conf });
      };
      rec.onerror = e => {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { micBlocked(); }
        else if (e.error === 'network') { banner(T('offline')); savePartial(); }
        finish(null);
      };
      rec.onend = () => finish(null);
      try { rec.start(); } catch (e) { finish(null); }
    }).then(v => { checkAbort(tok); return v; });
  }
  function micBlocked() {
    banner(T('micDenied'));
    savePartial();
    S.demo = true; $('#demoToggle').checked = true; $('#demo').classList.add('on');
  }

  // ------------------------------------------------------------ dialogue helpers
  async function yesno(prompt) {
    let silences = 0, text = prompt;
    while (true) {
      await say(text);
      const res = await listen();
      if (!res) {
        if (S.repeat) { S.repeat = false; continue; }
        if (++silences >= 2) { await say(T('noisy')); return null; }
        text = T('silence') + ' ' + prompt; continue;
      }
      const yn = parseYesNo(res.text);
      if (yn !== null) return yn;
      if (++silences >= 2) return null;
      text = T('rephrase') + ' ' + prompt;
    }
  }
  async function offer(step) {
    const cfg = STEPS[step];
    const line = T('pick') + ' ' + cfg.opts.map((id, i) => T('opt', i + 1, cfg.name(id))).join(', ');
    await say(line);
    const res = await listen();
    if (!res) return null;
    const n = parseChoice(res.text);
    if (n && cfg.opts[n - 1]) return cfg.opts[n - 1];
    return cfg.parse(res.text);
  }

  // Ask one question and return a clean value (or null when unknown; the report is flagged for a human)
  async function collect(step, prev) {
    const cfg = STEPS[step];
    setProgress(cfg.n, cfg.label);
    let silences = 0, misses = 0, partial = prev || null, rate = 0.9, prompt = T('q_' + step);
    while (true) {
      await say(prompt, null, rate);
      const res = await listen();
      if (!res) {
        if (S.repeat) { S.repeat = false; continue; }
        if (++silences >= 2) { await say(T('noisy')); $('#callback').style.outline = '4px solid #F2A31B'; flag(step + ': not heard'); return partial; }
        prompt = T('silence') + ' ' + T('q_' + step); rate = 0.75; continue;
      }
      const v = cfg.parse(res.text, partial);
      if (v == null) {
        if (isOffTopic(res.text)) { await say(T('offtopic')); prompt = T('q_' + step); continue; }
        if (++misses >= 2) { flag(step + ': not understood'); return partial; }
        if (cfg.opts) { const pick = await offer(step); if (pick) return pick; flag(step + ': not understood'); return null; }
        prompt = T('rephrase') + ' ' + T('ex_' + step); rate = 0.8; continue;
      }
      if (!cfg.complete(v)) {
        partial = v;
        if (++misses >= 2) { flag(step + ': incomplete'); return v; }
        prompt = T(v.village ? 'missing_survey' : 'missing_village'); continue;
      }
      if (res.conf > 0 && res.conf < LOW_CONF) {            // low confidence: never guess
        const ok = await yesno(T('sure', cfg.show(v)));
        if (ok === true) return v;
        if (++misses >= 2) { flag(step + ': low confidence'); return null; }
        prompt = T('q_' + step); continue;
      }
      return v;
    }
  }

  // ------------------------------------------------------------ session
  async function chooseLanguage() {
    setProgress(1, 'Language');
    $('#chips').classList.add('on');
    S.lang = null;
    let silences = 0;
    while (!S.lang) {
      await say(GREET.hi, 'hi'); if (S.lang) break;
      await say(GREET.mr, 'mr'); if (S.lang) break;
      await say(GREET.te, 'te'); if (S.lang) break;
      const res = await listen();
      if (S.lang) break;
      if (!res) { if (S.repeat) { S.repeat = false; continue; } if (++silences >= 2) { S.lang = 'hi'; break; } continue; }
      const l = parseLang(res.text);
      if (l) S.lang = l; else if (++silences >= 2) S.lang = 'hi';
    }
    $('#chips').classList.remove('on');
    document.documentElement.lang = S.lang;
  }
  const missing = () => T('unk');
  const rbFields = () => ({
    crop: S.report.crop ? cropName(S.report.crop) : missing(),
    cause: S.report.cause ? causeName(S.report.cause) : missing(),
    village: S.report.village || missing(),
    survey: S.report.survey ? S.report.survey.split('').join(' ') : missing(),
    area: S.report.area != null ? S.report.area : missing()
  });
  async function redo(field) {
    if (field === 'crop') S.report.crop = await collect('crop');
    else if (field === 'cause') S.report.cause = await collect('cause');
    else if (field === 'loc') { const v = await collect('loc'); S.report.village = v && v.village; S.report.survey = v && v.survey; }
    else if (field === 'area') S.report.area = await collect('area');
  }
  async function confirmLoop() {
    let unclearChanges = 0;
    while (true) {
      setProgress(6, 'Confirm');
      const ok = await yesno(T('readback', rbFields()));
      if (ok === true) return save();
      if (ok === null) { flag('not confirmed by farmer'); return save(); }
      await say(T('change'));
      let res = await listen(), f = res && fieldFrom(res.text);
      if (!f) {
        if (++unclearChanges >= 2) { flag('farmer wanted a change; field unclear'); return save(); }
        continue;
      }
      await redo(f);
    }
  }
  function newId() { return 'KB-' + String(Math.floor(1000 + Math.random() * 9000)); }
  function loadReports() { try { return JSON.parse(localStorage.getItem('khetbol_reports') || '[]'); } catch (e) { return []; } }
  function storeReport(r) {
    try { const all = loadReports().filter(x => x.claimId !== r.claimId); all.push(r); localStorage.setItem('khetbol_reports', JSON.stringify(all)); } catch (e) {}
    renderPending();
  }
  function record(extra) {
    return Object.assign({ crop: null, cause: null, village: null, survey: null, area: null }, S.report,
      { language: S.lang || 'hi', timestamp: new Date().toISOString(), flags: S.flags.slice() }, extra);
  }
  function savePartial() {          // offline / mic problems: keep what we have on the phone
    if (!S.running || !Object.keys(S.report).length) return;
    storeReport(record({ claimId: 'DRAFT-' + (S.draftId = S.draftId || String(Date.now()).slice(-5)), status: 'draft', synced: false }));
  }
  async function save() {
    const id = newId();
    const needsHuman = S.flags.length > 0;
    const rec = record({ claimId: id, status: needsHuman ? 'needs human follow-up' : 'filed', synced: navigator.onLine });
    storeReport(rec);
    showSummary(rec);
    await say(needsHuman ? T('savedFlag', id.replace('-', ' ').split('').join(' ')) : T('saved', id.replace('-', ' ').split('').join(' ')));
    S.running = false; setMode('idle');
  }
  function showSummary(r) {
    const rows = [['Claim ID', r.claimId], ['Crop', r.crop ? CROPS.find(c => c.id === r.crop).en : '—'],
      ['Cause', r.cause ? CAUSES.find(c => c.id === r.cause).en : '—'], ['Village', r.village || '—'], ['Survey no.', r.survey || '—'],
      ['Area', r.area != null ? r.area + ' acre' : '—'], ['Language', { hi: 'Hindi', mr: 'Marathi', te: 'Telugu' }[r.language]],
      ['Filed at', new Date(r.timestamp).toLocaleString()], ['Status', r.status]];
    const dl = $('#summary'); dl.textContent = '';
    for (const [k, v] of rows) { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; dl.append(dt, dd); }
    $('#flag').textContent = r.flags.length ? 'Needs human follow-up: ' + r.flags.join('; ') : '';
    $('#card').classList.add('on');
  }
  function renderPending() {
    const p = loadReports().filter(r => !r.synced).length;
    $('#pending').textContent = p ? `${p} report(s) saved on this phone, waiting to send.` : '';
  }

  async function session() {
    const tok = ++S.token;
    S.running = true; S.report = {}; S.flags = []; S.draftId = null;
    $('#card').classList.remove('on'); banner(''); setTranscript('');
    try {
      await chooseLanguage();
      S.report.crop = await collect('crop');
      S.report.cause = await collect('cause');
      const loc = await collect('loc');
      S.report.village = loc && loc.village; S.report.survey = loc && loc.survey;
      S.report.area = await collect('area');
      await confirmLoop();
    } catch (e) {
      if (e !== ABORT) { console.error(e); banner('Something went wrong. Tap Start over.'); S.running = false; setMode('idle'); }
    }
  }
  function stopEverything() {
    S.token++; S.repeat = false;
    if (TTS) speechSynthesis.cancel();
    if (S.stopListen) S.stopListen();
    S.running = false; setMode('idle');
  }

  // ------------------------------------------------------------ wiring
  $('#mic').addEventListener('click', () => {
    if (!S.running) { session(); return; }
    if (S.cancelSpeak) S.cancelSpeak();      // tap while the app talks = skip ahead and answer now
  });
  $('#again').addEventListener('click', () => {
    if (!S.last) return;
    if (!S.running) { say(S.last.text, S.last.lang).catch(() => {}); return; }
    S.repeat = true;
    if (S.cancelSpeak) S.cancelSpeak(); else if (S.stopListen) S.stopListen();
  });
  $('#restart').addEventListener('click', () => { stopEverything(); setCaption('नमस्कार. फसल का नुकसान रिपोर्ट करने के लिए माइक दबाइए।'); setProgress(1, 'Language'); setTranscript(''); $('#card').classList.remove('on'); $('#chips').classList.remove('on'); banner(''); });
  $('#chips').addEventListener('click', e => {
    const l = e.target.dataset && e.target.dataset.lang; if (!l) return;
    S.lang = l; if (S.cancelSpeak) S.cancelSpeak(); if (S.stopListen) S.stopListen();
  });
  $('#callback').addEventListener('click', () => toast('Demo only: the real service would call this phone back in about a minute, in the same language.'));
  $('#demoToggle').addEventListener('change', e => {
    S.demo = e.target.checked || !SR; $('#demo').classList.toggle('on', S.demo);
    if (S.stopListen) S.stopListen();
  });
  $('#demoForm').addEventListener('submit', e => {
    e.preventDefault(); const i = $('#demoText'); const v = i.value.trim(); i.value = '';
    if (S.demoResolve) S.demoResolve(v, 0.95);
  });
  $('#simSilence').addEventListener('click', () => { if (S.demoResolve) S.demoResolve('', 0); });
  $('#simNoise').addEventListener('click', () => {      // garbled audio with low recognizer confidence
    const t = { crop: 'soyabean', cause: 'ola', loc: 'Rampur survey 112', area: 'do acre' };
    const step = Object.keys(STEPS).find(k => STEPS[k].label === ($('#steptxt').textContent.split('· ')[1] || ''));
    if (S.demoResolve) S.demoResolve(t[step] || 'haan', 0.4);
  });
  const updateNet = () => {
    const on = navigator.onLine, n = $('#net');
    n.textContent = on ? 'Online' : 'Offline · saving on phone'; n.classList.toggle('off', !on);
    if (on) { const all = loadReports(); if (all.some(r => !r.synced)) { all.forEach(r => r.synced = true); try { localStorage.setItem('khetbol_reports', JSON.stringify(all)); } catch (e) {} } }
    renderPending();
  };
  window.addEventListener('online', updateNet); window.addEventListener('offline', () => { updateNet(); if (S.running) { banner(T('offline')); savePartial(); } });
  if (TTS) speechSynthesis.onvoiceschanged = () => {};
  if (S.demo) { $('#demoToggle').checked = true; $('#demo').classList.add('on'); if (!SR) banner('This browser has no speech recognition. Use Chrome on Android or desktop for voice. Demo mode is on so you can still type.'); }
  updateNet();
})();
