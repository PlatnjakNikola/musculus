import { odrezi } from './tekst';

/** One sport as read from a line of someone's plan. Without a time or a distance it's simply that sport. */
export interface Aktivnost {
  vjezbaId: string;
  /** The line, or the part of it this came from. */
  naziv: string;
  serije: number;
  sekunde?: number;
  /** Metres, for each set. `najmanje`: that far or more ("1k+"). */
  metara?: number;
  najmanje?: boolean;
  odmor?: number;
  /** What else the line said, in its own words. */
  napomena?: string;
  /** "swim 50m": a number that can be minutes or metres. Nobody guesses; the person is asked. */
  nejasno?: number;
  /** The sport itself is a guess: "8x400m" with nothing else is a runner's shorthand. */
  pogodjeno?: boolean;
}

const bezKvacica = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');

/** What marks a gym exercise, whatever sport its name also has in it: walking lunge, farmer's walk, seated row, pool of weights. */
const TERETANA = /\b(?:lunges?|iskora\w*|crunch\w*|trbusnja\w*|farmer\w*|carry|nosenj\w*|curls?|pregib\w*|press\w*|potis\w*|squats?|cucan\w*|cucnj\w*|deadlift\w*|mrtv\w*|stretch\w*|istez\w*|raises?|podiz\w*|barbell|dumbbells?|bucic\w*|sipk\w*|cable|sajl\w*|seated|sjedec\w*|pendlay|t ?bar|chest|bent|pogrbljen\w*|mountain climbers?|kick ?backs?|upright|inverted|kroc\w*|reps?|ponavljanj\w*|kg|lbs?|rpe|rir)\b/;

const PLIVANJE = /\b(?:swim\w*|pliva\w*|pool|bazen\w*)\b/;
/** Swimming strokes; on their own they count only with a distance or minutes, since butterfly is a machine in the gym too. */
const STILOVI: [RegExp, string][] = [
  [/\b(?:open water|otvoren\w* vod\w*|(?:u|na) (?:moru|jezeru))\b/, 'swimming_open_water'],
  [/\b(?:kickboard|kick drills?|legs only|samo nog\w*|(?:s|sa) dask\w*|daska)\b/, 'swimming_kick'],
  [/\b(?:medley|mjesovit\w*|mijesan\w*)\b/, 'swimming_medley'],
  [/\b(?:freestyle|front crawl|crawl|kraul\w*|craul\w*|slobodn\w*(?: stil\w*)?)\b/, 'swimming_freestyle'],
  [/\b(?:breast ?stroke|prsn\w*)\b/, 'swimming_breaststroke'],
  [/\b(?:back ?stroke|ledn\w*)\b/, 'swimming_backstroke'],
  [/\b(?:butterfly|leptir\w*|delfin\w*)\b/, 'swimming_butterfly']
];

/** Sports by their English and Croatian names, the more exact first. `mjera`: only with a distance or minutes, because the word alone is a gym exercise. */
const SPORTOVI: [RegExp, string, 'mjera'?][] = [
  [/\b(?:water ?polo|vaterpol\w*)\b/, 'water_polo'],
  [/\b(?:table tennis|stoln\w* tenis\w*|ping ?pong\w*)\b/, 'table_tennis'],
  [/\b(?:tennis|tenis\w*)\b/, 'tennis'], [/\bpadel\w*\b/, 'padel'], [/\b(?:badminton\w*)\b/, 'badminton'],
  [/\b(?:handball|rukomet\w*)\b/, 'handball'], [/\b(?:basketball|kosark\w*)\b/, 'basketball'], [/\b(?:volleyball|odbojk\w*)\b/, 'volleyball'],
  [/\b(?:football|soccer|nogomet\w*)\b/, 'football_soccer'],
  [/\b(?:cross[ -]country ski\w*|skijask\w* trcanj\w*)\b/, 'cross_country_skiing'],
  [/\bsnowboard\w*\b/, 'snowboarding'], [/\b(?:ski ?erg)\b/, 'ski_erg'], [/\b(?:skiing|skijanj\w*)\b/, 'skiing'],
  [/\b(?:inline(?: skat\w*)?|roller ?(?:blad|skat)\w*|rolanj\w*|rolat\w*|role)\b/, 'inline_skating'], [/\b(?:skating|ice skat\w*|klizanj\w*)\b/, 'skating'],
  [/\b(?:trail (?:run\w*)|trail trcanj\w*)\b/, 'trail_running'],
  [/\b(?:treadmill run\w*|run\w* (?:on (?:a |the )?)?treadmill|trcanj\w* na trac\w*)\b/, 'treadmill_running'],
  [/\b(?:nordic walk\w*|nordijsk\w* hod\w*)\b/, 'nordic_walking'],
  [/\b(?:incline walk\w*|hod\w* (?:uz|na) nagib\w*)\b/, 'incline_walk_treadmill'],
  [/\b(?:power walk\w*|brz\w* hod\w*|brisk walk\w*)\b/, 'power_walking'],
  [/\b(?:hik(?:e|es|ing)|planinar\w*)\b/, 'hiking'], [/\bruck(?:s|ing)?\b/, 'rucking'],
  [/\b(?:mountain bik\w*|mtb|brdsk\w* bicikl\w*)\b/, 'mountain_biking'],
  [/\b(?:assault bike|air ?bike|echo bike)\b/, 'air_bike', 'mjera'],
  [/\b(?:spinning|spin class|spin bike)\b/, 'spinning'],
  [/\b(?:stationary bike|exercise bike|sobn\w* bicikl\w*)\b/, 'stationary_bike'],
  [/\b(?:bik(?:e|es|ing)|cycl(?:e|ing)|bicikl\w*|bicikliranj\w*)\b/, 'cycling'],
  [/\b(?:ergo?meter|concept ?2|rowing machine|veslack\w* ergometar\w*|veslanj\w* na spravi)\b/, 'rowing_machine', 'mjera'],
  [/\b(?:rowing on (?:the )?water|veslanj\w* na vodi)\b/, 'rowing_water'],
  [/\b(?:row(?:s|ing)?|veslanj\w*)\b/, 'rowing_machine', 'mjera'],
  [/\b(?:kayak\w*|canoe\w*|kajak\w*|kanu\w*)\b/, 'kayaking'], [/\b(?:sup|stand ?up paddl\w*|paddle ?board\w*)\b/, 'sup'], [/\bsurf(?:ing|anj\w*)?\b/, 'surfing'],
  [/\b(?:elliptical|elipti\w*|orbitrek\w*)\b/, 'elliptical_trainer'], [/\b(?:stair ?(?:climber|master)\w*|stepper\w*)\b/, 'stair_climber'],
  [/\b(?:jump(?:ing)? rope|skipping rope|uze|uzetom|vijac\w*|preskakanj\w*)\b/, 'jump_rope', 'mjera'],
  [/\b(?:shadow ?box\w*)\b/, 'shadow_boxing'], [/\b(?:kick ?box\w*|muay thai|mma|judo|karate\w*|taekwondo|bjj|jiu[ -]jitsu|martial arts?|borilack\w*)\b/, 'martial_arts'],
  [/\b(?:boxing|boks\w*)\b/, 'boxing', 'mjera'], [/\b(?:danc(?:e|ing)|ples\w*|zumb\w*)\b/, 'dancing'], [/\bpilates\w*\b/, 'pilates'], [/\b(?:yoga|jog[aeu])\b/, 'yoga_class'],
  [/\b(?:rock climbing|climbing|bouldering|penjanj\w*)\b/, 'climbing'], [/\bgolf\w*\b/, 'golf'],
  [/\b(?:sprints|sprintev\w*)\b/, 'sprints', 'mjera'],
  [/\b(?:run(?:s|ning)?|jog(?:s|ging)?|trc(?:anj\w*|ati|im)|dzog\w*)\b/, 'running'],
  [/\b(?:walk(?:s|ing)?|hod(?:anj\w*|ati|am)?|setnj\w*)\b/, 'walking']
];

const JEDINICE: [RegExp, number][] = [[/^(?:km|kilomet\w*|k)$/, 1000], [/^(?:mi|miles?|milj\w*)$/, 1609.344], [/^(?:yd|yds|yards?|jard\w*)$/, 0.9144], [/^(?:m|mt|met\w*)$/, 1]];
const uMetre = (n: number, j: string) => Math.round(n * JEDINICE.find(([re]) => re.test(j))![1]);
const DULJINA = String.raw`(km|kilomet\w*|k|miles?|mi|milj\w*|yards?|yds?|jard\w*|met(?:e?rs?|res?|r\w*|ar\w*)|mt|m)(?![a-z\d])`;
const BROJ = String.raw`(\d+(?:\.\d+)?)`;
/** A metre and a minute are both "m": under a hundred nobody can tell which. */
const SIGURNO_METARA = 100;
const NAJVISE_SERIJA = 10;

/** One sport in one piece of text, or null. */
function jedan(dio: string): Aktivnost | null {
  // Both copies stay the same length, so what is read from one is blanked out of both, and the rest is the note.
  let o = dio.replace(/[×✕✖]/g, 'x').replace(/[–—−]/g, '-').replace(/[’´`]/g, '\'').replace(/(\d),(\d)/g, '$1.$2');
  let w = [...o].map((c) => { const m = bezKvacica(c).toLowerCase(); return m.length === c.length ? m : c; }).join('');
  if (TERETANA.test(w)) return null;
  const nadji = (re: RegExp, f?: (m: RegExpExecArray) => boolean | void): RegExpExecArray | null => {
    const m = re.exec(w);
    if (!m || f?.(m) === false) return null;
    const prazno = ' '.repeat(m[0].length);
    w = w.slice(0, m.index) + prazno + w.slice(m.index + m[0].length);
    o = o.slice(0, m.index) + prazno + o.slice(m.index + m[0].length);
    return m;
  };

  const pliva = PLIVANJE.test(w), stil = STILOVI.find(([re]) => re.test(w));
  const staza = new RegExp(String.raw`^\s*\d{1,2}\s*x\s*(?:[2-9]\d\d|[1-5]000)\s*m(?![a-z\d])`).test(w);
  const s: (typeof SPORTOVI)[number] | null | undefined = pliva || stil ? null : SPORTOVI.find(([re]) => re.test(w)) ?? (staza ? [/(?!)/, 'running'] : undefined);
  if (!pliva && !stil && !s) return null;
  const a: Aktivnost = { vjezbaId: stil?.[1] ?? (pliva ? 'swimming' : s![1]), naziv: dio.trim(), serije: 1 };
  if (stil) nadji(stil[0]);
  if (pliva) nadji(PLIVANJE);
  if (s && !nadji(s[0])) a.pogodjeno = true;

  // Climbing metres are no distance: they stay in the note, as written.
  const uspon = /\b\d+(?:\.\d+)?\s*(?:m|met\w*|ft)?\s*(?:uspon\w*|visinsk\w*|elevation|ascent|climb|gain|up|vert\w*)\b(?:\s+gain)?|\b(?:uspon|elevation|ascent)\s*:?\s*\d+\s*m?\b/.exec(w);
  const napomenaUspona = uspon ? o.slice(uspon.index, uspon.index + uspon[0].length).trim() : '';
  if (uspon) nadji(/\b\d+(?:\.\d+)?\s*(?:m|met\w*|ft)?\s*(?:uspon\w*|visinsk\w*|elevation|ascent|climb|gain|up|vert\w*)\b(?:\s+gain)?|\b(?:uspon|elevation|ascent)\s*:?\s*\d+\s*m?\b/);

  const sek = (n: string, j: string | undefined) => Math.round(Number(n) * (!j || /^(?:s|")/.test(j) ? 1 : 60));
  nadji(new RegExp(String.raw`\b(?:rest|odmor\w*|pauz\w*|pause|break)\s*:?\s*${BROJ}\s*(s(?:ec|ek)?\w*|min\w*|m|'|")?(?![a-z])`), (m) => { a.odmor = sek(m[1], m[2]); })
    ?? nadji(new RegExp(String.raw`\b${BROJ}\s*(s(?:ec|ek)?\w*|min\w*|'|")\s*(?:rest|odmor\w*|pauz\w*|pause)\b`), (m) => { a.odmor = sek(m[1], m[2]); });

  /** A distance in words the app itself doesn't use: lengths of a pool, miles, yards. */
  let dionice = '';
  // 8x400m, 40x25m, 10 x 100 m: with a length after the second number it is a distance, however short.
  const interval = nadji(new RegExp(String.raw`\b(\d{1,3})\s*x\s*${BROJ}\s*${DULJINA}`), (m) => {
    const n = Number(m[1]), m1 = uMetre(Number(m[2]), m[3]);
    // Lengths of a pool are one swim, and so is anything with too many parts to tick off one by one.
    if (n > NAJVISE_SERIJA || (/^swimming/.test(a.vjezbaId) && !a.odmor)) { a.metara = n * m1; dionice = `${n} x ${m[2]} ${m[3]}`; } else { a.serije = Math.max(1, n); a.metara = m1; }
  });
  const nVremena = !interval && nadji(new RegExp(String.raw`\b(\d{1,2})\s*x\s*${BROJ}\s*(min\w*|'|h|s(?:ec|ek)?\w*|")(?![a-z\d])`), (m) => {
    a.serije = Math.min(NAJVISE_SERIJA, Math.max(1, Number(m[1]))); a.sekunde = Math.round(Number(m[2]) * (/^h/.test(m[3]) ? 3600 : /^(?:s|")/.test(m[3]) ? 1 : 60));
  });
  // Sets and reps make it a gym exercise after all.
  if (!interval && !nVremena && /\b\d{1,2}\s*x\s*\d/.test(w)) return null;

  if (!nVremena) {
    const H = String.raw`(?:h(?:rs?|ours?)?|sat\w*)(?![a-z])`, MIN = String.raw`(?:min\w*|')`;
    nadji(new RegExp(String.raw`\b(\d{1,2}):(\d{2})\s*${H}`), (m) => { a.sekunde = Number(m[1]) * 3600 + Number(m[2]) * 60; })
      ?? nadji(/\b(\d{1,2}):(\d{2}):(\d{2})\b/, (m) => { a.sekunde = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]); })
      ?? nadji(/(?:\b(?:in|za|u)\s+)?\b(\d{1,3}):(\d{2})\b(?!\s*(?:\/|am|pm))/, (m) => { a.sekunde = Number(m[1]) * 60 + Number(m[2]); })
      ?? nadji(new RegExp(String.raw`(?:\b(?:in|za|u)\s+)?\b${BROJ}\s*${H}(?:\s*(?:i|and)?\s*(\d{1,2})\s*(?:${MIN}|m(?![a-z]))?)?`), (m) => { a.sekunde = Math.round(Number(m[1]) * 3600 + Number(m[2] ?? 0) * 60); })
      ?? nadji(new RegExp(String.raw`(?:\b(?:in|za|u)\s+)?\b${BROJ}\s*(?:-\s*\d+\s*)?${MIN}(?![a-z])`), (m) => { a.sekunde = Math.round(Number(m[1]) * 60); });
  }
  if (!interval) {
    nadji(new RegExp(String.raw`\b${BROJ}\s*${DULJINA}\s*(\+)?`), (m) => {
      const n = Number(m[1]);
      if (m[2] === 'm' && n < SIGURNO_METARA) { if (a.sekunde) return false; a.nejasno = n; } else a.metara = uMetre(n, m[2]);
      if (m[3]) a.najmanje = true;
      // The app shows kilometres, so miles and yards stay as they were written too.
      if (/^(?:mi|y|j)/.test(m[2])) dionice = m[0].trim();
    });
  }
  const mjera = !!(a.metara || a.nejasno || (a.sekunde && a.sekunde >= 60));
  if ((s?.[2] === 'mjera' || (stil && !pliva)) && !mjera) return null;
  // "Row 4 km" yes, "row" with forty seconds no; and a long sentence that happens to name a sport is a note.
  if (a.sekunde !== undefined && a.sekunde < 60 && !a.metara) return null;
  const ostalo = o.replace(/\(\s*\)/g, ' ').replace(/\s+/g, ' ').replace(/^[\s:;,.\-|/()+*•]+|[\s:;,.\-|/(+*•]+$/g, '').trim();
  if (!mjera && ostalo.split(' ').length > 5) return null;
  const napomena = odrezi([dionice, napomenaUspona, /[a-zA-ZÀ-ž]{2,}/.test(ostalo) ? ostalo : ''].filter(Boolean).join(', '), 80);
  if (napomena) a.napomena = napomena;
  if (a.sekunde && a.sekunde > 6 * 3600) a.sekunde = 6 * 3600;
  return a;
}

/**
 * The sports in a line: "swimming 1k - freestyle", "run 5k in 25:30", "200m leđno, 100m leptir". Null when it isn't about a
 * sport, and the gym reader has its turn (lib/uvozPlana.ts).
 */
export function procitajSport(linija: string): Aktivnost[] | null {
  const t = linija.trim();
  if (!t || t.length > 200 || /https?:|www\.|\b(?:19|20)\d{2}\b(?!\s*(?:m|metar\w*|met\w*)\b)/i.test(t)) return null;
  const dijelovi = t.split(/\s*[;,]\s+|\s+\+\s+/).filter((x) => x.trim());
  if (dijelovi.length > 1) {
    const svi = dijelovi.map(jedan);
    if (svi.every((x) => x)) return svi as Aktivnost[];
  }
  const a = jedan(t);
  return a && [a];
}

/** "Day 1 swimming 1k", "Mon: swim", "D1) run": the day, and what stands behind it on the same line. */
export function odvojiDan(linija: string): { dan: string; ostatak: string } | null {
  const t = linija.trim().replace(/^[-*•·>#_\s]+/, '');
  const m = /^((?:day|dan|trening|workout|session|d)\s*\.?\s*(?:\d{1,2}|[a-g](?![a-z])))\s*[).:\-–—|]*\s*(.*)$/i.exec(t)
    ?? /^((?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?|pon(?:edjeljak)?|uto(?:rak)?|sri(?:jeda)?|[čc]et(?:vrtak)?|pet(?:ak)?|sub(?:ota)?|ned(?:jelja)?)\b\.?\s*[).:\-–—|]*\s*(.*)$/i.exec(t);
  return m && m[2] ? { dan: m[1].replace(/^d\s*(\d+)$/i, 'Day $1').trim(), ostatak: m[2].trim() } : null;
}

/** "20min full body - body weight training": how many minutes of it, when a line asks for a workout without equipment rather than naming exercises. */
export function kratkiTrening(linija: string): number | null {
  const w = bezKvacica(linija).toLowerCase();
  const cijelo = /\b(?:full[ -]?body|whole body|cijelo tijelo|total body)\b/.test(w), bez = /\b(?:body ?weight|vlastit\w* tezin\w*|no equipment|bez opreme|calisthenics|kalisteni\w*)\b/.test(w);
  const m = /\b(\d{1,3})\s*(?:min\w*|')/.exec(w);
  return bez && m && (cijelo || /\b(?:workout|training|trening|circuit|krug)\b/.test(w)) && !/\d\s*x\s*\d/.test(w) ? Math.min(90, Math.max(5, Number(m[1]))) : null;
}
