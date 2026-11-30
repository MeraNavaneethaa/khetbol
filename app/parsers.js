/* KhetBol parsers: turn what a farmer says (Hindi / Marathi / Telugu / English, mixed) into clean values.
   Works in the browser (window.KB) and in Node (module.exports) so it can be tested. */
(function (root) {
  'use strict';

  const DIGITS = { '०':'0','१':'1','२':'2','३':'3','४':'4','५':'5','६':'6','७':'7','८':'8','९':'9',
                   '౦':'0','౧':'1','౨':'2','౩':'3','౪':'4','౫':'5','౬':'6','౭':'7','౮':'8','౯':'9' };
  const toAscii = s => s.replace(/[०-९౦-౯]/g, c => DIGITS[c]);
  const norm = s => toAscii(String(s || '').toLowerCase()).replace(/\s+/g, ' ').trim();
  const tokens = s => norm(s).split(/[\s,।!?;:"'()\-\/]+/).filter(Boolean);
  const isLatin = a => /^[a-z]+$/.test(a);

  // spoken number words -> number (Hindi, Marathi, Telugu, English)
  const DW = {
    zero:0, shunya:0, sifar:0, 'शून्य':0, 'సున్నా':0,
    ek:1, one:1, 'एक':1, 'ఒకటి':1, 'ఒక్కటి':1,
    do:2, two:2, 'दो':2, 'दोन':2, 'రెండు':2,
    teen:3, three:3, 'तीन':3, 'మూడు':3,
    char:4, chaar:4, four:4, 'चार':4, 'నాలుగు':4,
    paanch:5, panch:5, five:5, 'पांच':5, 'पाँच':5, 'पाच':5, 'ఐదు':5,
    chhe:6, che:6, chah:6, six:6, 'छह':6, 'छः':6, 'छे':6, 'सहा':6, 'ఆరు':6,
    saat:7, seven:7, 'सात':7, 'ఏడు':7,
    aath:8, eight:8, 'आठ':8, 'ఎనిమిది':8,
    nau:9, nine:9, 'नौ':9, 'नऊ':9, 'తొమ్మిది':9,
    das:10, ten:10, 'दस':10, 'दहा':10, 'పది':10
  };
  const SLASH = new Set(['slash', 'bata', 'बटा']);
  const FILL = new Set(['gaon','gaav','gav','village','naam','name','ka','ke','ki','of','is','hai','hain','mera','meri','mere','my',
    'survey','sarve','survay','number','nambar','no','aur','and','the',
    'गाँव','गांव','गाव','नाम','का','के','की','चा','ची','चे','है','हैं','आहे','मेरा','मेरी','मेरे','और','आणि',
    'सर्वे','सर्वे','नंबर','नम्बर','क्रमांक',
    'గ్రామం','ఊరు','పేరు','సర్వే','నంబర్','నెంబర్','మరియు','ఉంది']);

  // ---------- crops ----------
  const CROPS = [
    { id:'soybean',  hi:'सोयाबीन', mr:'सोयाबीन', te:'సోయాబీన్', en:'Soybean', a:['soyabean','soybean','soya','सोयाबीन','सोयाबिन','సోయాబీన్','సోయా'] },
    { id:'cotton',   hi:'कपास',    mr:'कापूस',   te:'పత్తి',     en:'Cotton',  a:['cotton','kapas','kapus','patti','कपास','कापूस','పత్తి'] },
    { id:'wheat',    hi:'गेहूँ',    mr:'गहू',     te:'గోధుమ',    en:'Wheat',   a:['wheat','gehu','gehun','gahu','godhuma','गेहूं','गेहूँ','गहू','గోధుమ'] },
    { id:'rice',     hi:'धान',     mr:'भात',     te:'వరి',      en:'Rice',    a:['rice','paddy','dhan','chawal','bhat','tandul','vari','धान','चावल','भात','तांदूळ','वरी','వరి'] },
    { id:'maize',    hi:'मक्का',   mr:'मका',     te:'మొక్కజొన్న', en:'Maize',   a:['maize','corn','makka','maka','mokkajonna','मक्का','मका','మొక్కజొన్న'] },
    { id:'tur',      hi:'तुअर',    mr:'तूर',     te:'కందులు',   en:'Tur (pigeon pea)', a:['tur','toor','tuar','arhar','tuvar','kandi','kandulu','तुअर','तूर','अरहर','కందులు','కంది'] },
    { id:'gram',     hi:'चना',     mr:'हरभरा',   te:'శనగ',     en:'Gram (chana)', a:['gram','chana','harbhara','sanaga','चना','हरभरा','శనగ'] },
    { id:'jowar',    hi:'ज्वार',   mr:'ज्वारी',  te:'జొన్న',    en:'Jowar',   a:['jowar','jwari','jonna','ज्वार','ज्वारी','జొన్న'] },
    { id:'bajra',    hi:'बाजरा',   mr:'बाजरी',   te:'సజ్జ',     en:'Bajra',   a:['bajra','bajri','sajja','बाजरा','बाजरी','సజ్జ'] },
    { id:'groundnut',hi:'मूँगफली', mr:'भुईमूग',  te:'వేరుశనగ',  en:'Groundnut', a:['groundnut','peanut','moongfali','mungfali','bhuimug','verusenaga','मूंगफली','मूँगफली','भुईमूग','వేరుశనగ'] },
    { id:'sugarcane',hi:'गन्ना',   mr:'ऊस',      te:'చెరకు',    en:'Sugarcane', a:['sugarcane','ganna','cheraku','गन्ना','ऊस','చెరకు'] },
    { id:'onion',    hi:'प्याज़',   mr:'कांदा',   te:'ఉల్లి',    en:'Onion',   a:['onion','pyaz','pyaaz','kanda','ulli','प्याज','प्याज़','कांदा','కాందా','ఉల్లి'] },
    { id:'tomato',   hi:'टमाटर',   mr:'टोमॅटो',  te:'టమాటా',    en:'Tomato',  a:['tomato','tamatar','tamata','टमाटर','टोमॅटो','टोमाटो','టమాటా','టమోటా'] },
    { id:'chilli',   hi:'मिर्च',   mr:'मिरची',   te:'మిరప',     en:'Chilli',  a:['chilli','chili','mirch','mirchi','mirapa','मिर्च','मिरची','మిరప'] },
    { id:'sunflower',hi:'सूरजमुखी',mr:'सूर्यफूल', te:'పొద్దుతిరుగుడు', en:'Sunflower', a:['sunflower','suraj mukhi','surajmukhi','suryaphul','सूरजमुखी','सूर्यफूल','పొద్దుతిరుగుడు'] }
  ];

  // ---------- causes (order matters: hail before flood so "ola barish" = hail) ----------
  const CAUSES = [
    { id:'hail',    hi:'ओला',     mr:'गारपीट',  te:'వడగళ్ళు', en:'Hail',    a:['ola','ole','hail','hailstorm','garpit','olavrishti','ओला','ओले','गारपीट','వడగళ్','వడగండ్ల'] },
    { id:'pest',    hi:'कीड़ा',    mr:'कीड',     te:'పురుగు',  en:'Pest',    a:['keeda','kida','keet','pest','insect','kid','kide','कीड़ा','कीड़े','कीड','कीट','इल्ली','పురుగు','తెగులు','purugu','tegulu'] },
    { id:'drought', hi:'सूखा',    mr:'दुष्काळ', te:'కరువు',   en:'Drought', a:['sookha','sukha','sukhaa','drought','dushkal','सूखा','सुखा','दुष्काळ','दुष्काल','కరువు','karuvu'] },
    { id:'flood',   hi:'बाढ़ या बारिश', mr:'पूर किंवा पाऊस', te:'వరద లేదా వర్షం', en:'Flood / heavy rain',
      a:['baarish','barish','barsat','baadh','badh','flood','rain','paani','pani','paus','pur','vrishti','बारिश','बरसात','बाढ़','बाढ','पूर','पाऊस','पावसा','वृष्टि','వరద','వర్ష','నీరు'] },
    { id:'other',   hi:'अन्य',    mr:'इतर',     te:'ఇతర',     en:'Other',   a:['other','anya','kuch aur','अन्य','और कुछ','इतर','दुसरे','ఇతర','ఇంకా'] }
  ];

  function matchList(list, text) {
    const s = norm(text), t = tokens(text);
    for (const item of list) {
      for (const a of item.a) {
        if (isLatin(a)) { if (t.some(x => (a.length > 4 ? x.startsWith(a) : x === a))) return item.id; }
        else if (s.includes(a)) return item.id;
      }
    }
    return null;
  }
  const parseCrop = text => matchList(CROPS, text);
  const parseCause = text => matchList(CAUSES, text);

  // ---------- location: village + survey number ----------
  function parseLoc(text, prev) {
    const t = norm(text).split(/[\s,।!?;:"'()]+/).filter(Boolean);
    let sv = '', vill = [];
    for (const tok of t) {
      if (/\d/.test(tok)) sv += tok.replace(/[^0-9\/\-]/g, '');
      else if (Object.prototype.hasOwnProperty.call(DW, tok)) sv += String(DW[tok]);
      else if (SLASH.has(tok)) sv += '/';
      else if (!FILL.has(tok) && tok.length > 1) vill.push(tok);
    }
    sv = sv.replace(/^[\/\-]+|[\/\-]+$/g, '');
    const village = vill.length ? vill.join(' ').replace(/(^|\s)([a-z])/g, (m, a, b) => a + b.toUpperCase()) : (prev && prev.village) || null;
    const survey = sv || (prev && prev.survey) || null;
    if (!village && !survey) return null;
    return { village, survey };
  }

  // ---------- area in acres ----------
  function numTok(x) {
    if (/^\d+(?:[.,]\d+)?$/.test(x)) return parseFloat(x.replace(',', '.'));
    return Object.prototype.hasOwnProperty.call(DW, x) ? DW[x] : null;
  }
  function parseArea(text) {
    const s = norm(text);
    if (/dhai|ढाई|अडीच|రెండున్నర/.test(s)) return 2.5;
    if (/derh|dedh|डेढ़|डेढ|दीड|ఒకటిన్నర/.test(s)) return 1.5;
    const half = s.match(/(?:sadhe|saadhe|साढ़े|साढे|साडे)\s*(\S+)/);
    if (half) { const n = numTok(half[1]); if (n != null) return n + 0.5; }
    if (/aadha|adha|आधा|अर्धा|అర్ధ/.test(s)) return 0.5;
    let v = null;
    const m = s.match(/\d+(?:[.,]\d+)?/);
    if (m) v = parseFloat(m[0].replace(',', '.'));
    else for (const tok of s.split(/[\s,।]+/)) { if (Object.prototype.hasOwnProperty.call(DW, tok)) { v = DW[tok]; break; } }
    if (v == null || !(v > 0) || v > 500) return null;
    return v;
  }

  // ---------- yes / no, language, field to change, option number, off-topic ----------
  const YES = new Set(['haan','han','ha','haa','yes','yeah','yep','sahi','theek','thik','ok','okay','correct','right','ji','hoy','hoye','barobar',
    'हाँ','हां','हा','जी','सही','ठीक','बरोबर','होय','हो','అవును','ఔను','సరే','సరైనది','సరైనదే']);
  const NO = new Set(['nahi','nahin','nai','no','nope','galat','wrong','naahi','nako',
    'नहीं','नही','गलत','नाही','चूक','नको','కాదు','లేదు','తప్పు']);
  function parseYesNo(text) {
    const t = tokens(text);
    if (t.some(x => NO.has(x))) return false;
    if (t.some(x => YES.has(x))) return true;
    return null;
  }
  function parseLang(text) {
    const s = norm(text);
    if (/hindi|हिंदी|हिन्दी|హిందీ/.test(s)) return 'hi';
    if (/marathi|मराठी|మరాఠీ|మరాఠి/.test(s)) return 'mr';
    if (/telugu|तेलुगु|तेलुगू|तेलगू|తెలుగు/.test(s)) return 'te';
    return null;
  }
  function fieldFrom(text) {
    const s = norm(text);
    if (/fasal|crop|फसल|पीक|పంట|panta/.test(s)) return 'crop';
    if (/kaaran|karan|cause|कारण|కారణం/.test(s)) return 'cause';
    if (/gaon|gaav|gav|village|survey|sarve|गाँव|गांव|गाव|सर्वे|గ్రామం|సర్వే|ooru|ఊరు/.test(s)) return 'loc';
    if (/acre|ekad|ekar|area|एकड़|एकड|एकर|ఎకరా/.test(s)) return 'area';
    return null;
  }
  function parseChoice(text) {
    for (const tok of tokens(text)) {
      const n = numTok(tok);
      if (n != null && n >= 1 && n <= 3) return n;
    }
    return null;
  }
  function isOffTopic(text) {
    return /mausam|weather|bhav|price|loan|helpline|who are you|मौसम|भाव|कर्ज|तुम कौन|तू कोण|వాతావరణం|ధర|ఎవరు|\?/i.test(text || '');
  }

  const KB = { CROPS, CAUSES, norm, tokens, parseCrop, parseCause, parseLoc, parseArea, parseYesNo, parseLang, fieldFrom, parseChoice, isOffTopic };
  if (typeof module !== 'undefined' && module.exports) module.exports = KB; else root.KB = KB;
})(typeof window !== 'undefined' ? window : globalThis);
