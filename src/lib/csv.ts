import { uKg } from './jedinice';
import { uidIz } from './oznake';
import { VJEZBE } from '../data/vjezbe';
import type { Jedinica, OpremaVjezbe, TipUnosa, Vjezba } from '../types';
import { prevedi } from './jezik';

/** Minimal CSV parser: quoted fields, escaped quotes, comma or semicolon. */
export function parseCsv(tekst: string): string[][] {
  const bezBom = tekst.replace(/^﻿/, '');
  const prviRed = bezBom.split(/\r?\n/, 1)[0] ?? '';
  const razdjelnik = (prviRed.match(/;/g)?.length ?? 0) > (prviRed.match(/,/g)?.length ?? 0) ? ';' : ',';
  const redovi: string[][] = [];
  let red: string[] = [];
  let polje = '';
  let uNavodnicima = false;
  for (let i = 0; i < bezBom.length; i++) {
    const c = bezBom[i];
    if (uNavodnicima) {
      if (c === '"') {
        if (bezBom[i + 1] === '"') { polje += '"'; i++; } else uNavodnicima = false;
      } else polje += c;
    } else if (c === '"') uNavodnicima = true;
    else if (c === razdjelnik) { red.push(polje); polje = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && bezBom[i + 1] === '\n') i++;
      red.push(polje); polje = '';
      if (red.some((p) => p !== '')) redovi.push(red);
      red = [];
    } else polje += c;
  }
  red.push(polje);
  if (red.some((p) => p !== '')) redovi.push(red);
  return redovi;
}

export interface UvezenaSerija {
  vjezba: string;
  kg?: number;
  ponavljanja?: number;
  sekunde?: number;
  /** How far, in metres. */
  metara?: number;
  zagrijavanje: boolean;
}

export interface UvezeniTrening {
  datum: Date;
  naziv: string;
  trajanjeMin: number;
  serije: UvezenaSerija[];
}

export interface RezultatUvoza {
  izvor: 'Hevy' | 'Strong';
  treninzi: UvezeniTrening[];
  /** The unit the file itself names; without it, the one that was asked for was used. */
  jedinica?: Jedinica;
  /** Rows left out because their date couldn't be read. */
  bezDatuma?: number;
}

const bezZnakova = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** "29 Nov 2024, 18:05", also with dots or "de" around the month, as other languages write it. */
const HEVY_DATUM = /^(\d{1,2})\.? (?:de )?(\p{L}+)\.? (?:de )?(\d{4})\.?,? (\d{1,2}):(\d{2})/u;
/** Hevy writes months in the language of the phone. */
const JEZICI = ['en', 'es', 'de', 'fr', 'it', 'pt', 'nl', 'pl', 'tr', 'ru', 'hr'];
const mjeseci = new Map<string, string[]>();

/** The month (0 to 11) a short name stands for in a language, or -1 when none or more than one fits. */
function mjesecIz(rijec: string, jezik: string): number {
  if (!mjeseci.has(jezik)) {
    const f = new Intl.DateTimeFormat(jezik, { day: 'numeric', month: 'long' });
    mjeseci.set(jezik, Array.from({ length: 12 }, (_, m) => bezZnakova(f.formatToParts(new Date(2026, m, 15)).find((d) => d.type === 'month')!.value)));
  }
  const r = bezZnakova(rijec);
  const odgovaraju = mjeseci.get(jezik)!.flatMap((x, m) => (x.startsWith(r) ? [m] : []));
  return odgovaraju.length === 1 ? odgovaraju[0] : -1;
}

/** The language that reads the most of a file's dates: "lis" is October in one and November in another. */
function jezikDatuma(datumi: string[]): string {
  const rijeci = [...new Set(datumi.map((d) => HEVY_DATUM.exec(d.trim())?.[2]).filter((r) => r !== undefined))];
  const procitano = (j: string) => rijeci.filter((r) => mjesecIz(r, j) >= 0).length;
  return JEZICI.reduce((a, j) => (procitano(j) > procitano(a) ? j : a));
}

/** Hevy writes "29 Nov 2024, 18:05"; Strong writes "2024-11-29 18:05:12". */
export function parseDatum(t: string, jezik = 'en'): Date | null {
  const s = t.trim();
  const hevy = HEVY_DATUM.exec(s);
  if (hevy) {
    const m = mjesecIz(hevy[2], jezik);
    if (m < 0) return null;
    return new Date(Number(hevy[3]), m, Number(hevy[1]), Number(hevy[4]), Number(hevy[5]));
  }
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]), Number(iso[4]), Number(iso[5]), Number(iso[6] ?? 0));
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

const broj = (t: string | undefined): number | undefined => {
  if (t === undefined) return undefined;
  const n = Number(t.trim().replace(',', '.'));
  return Number.isFinite(n) && t.trim() !== '' ? n : undefined;
};

function indeksi(zaglavlje: string[]): Record<string, number> {
  const r: Record<string, number> = {};
  zaglavlje.forEach((h, i) => { r[h.trim().toLowerCase()] = i; });
  return r;
}

const uJedinicu = (t: string | undefined): Jedinica | undefined => (/^lbs?$/i.test(t?.trim() ?? '') ? 'lbs' : /^kgs?$/i.test(t?.trim() ?? '') ? 'kg' : undefined);

const uMetara = (n: number | undefined, jedinica: string): number | undefined => (n ? Math.round(n * (/^mi/i.test(jedinica) ? 1609.344 : /^m/i.test(jedinica) ? 1 : 1000)) : undefined);

export function uveziCsv(tekst: string, jedinica: Jedinica = 'kg'): RezultatUvoza | null {
  const redovi = parseCsv(tekst);
  if (redovi.length < 2) return null;
  const h = indeksi(redovi[0]);
  const lbs = (n: number | undefined) => (n === undefined ? undefined : uKg(n, 'lbs'));

  if ('exercise_title' in h && 'set_index' in h) {
    const mapa = new Map<string, UvezeniTrening>();
    const jezik = jezikDatuma(redovi.slice(1).map((r) => r[h['start_time']] ?? ''));
    let bezDatuma = 0;
    for (const r of redovi.slice(1)) {
      const start = r[h['start_time']] ?? '';
      const datum = parseDatum(start, jezik);
      if (!datum) { bezDatuma++; continue; }
      const kljuc = `${r[h['title']] ?? ''}|${start}`;
      let t = mapa.get(kljuc);
      if (!t) {
        const kraj = parseDatum(r[h['end_time']] ?? '', jezik);
        t = { datum, naziv: r[h['title']] || prevedi('Imported workout'), trajanjeMin: kraj ? Math.max(0, Math.round((kraj.getTime() - datum.getTime()) / 60000)) : 60, serije: [] };
        mapa.set(kljuc, t);
      }
      const kg = 'weight_kg' in h ? broj(r[h['weight_kg']]) : lbs(broj(r[h['weight_lbs']]));
      t.serije.push({
        vjezba: r[h['exercise_title']] ?? '',
        kg: kg && kg > 0 ? kg : undefined,
        ponavljanja: broj(r[h['reps']]),
        sekunde: broj(r[h['duration_seconds']]) || undefined,
        metara: uMetara(broj(r[h['distance_km']]), 'km') ?? uMetara(broj(r[h['distance_miles']]), 'mi'),
        zagrijavanje: (r[h['set_type']] ?? '').toLowerCase() === 'warmup'
      });
    }
    return {
      izvor: 'Hevy', treninzi: [...mapa.values()].sort((a, b) => a.datum.getTime() - b.datum.getTime()),
      ...('weight_kg' in h ? { jedinica: 'kg' as const } : 'weight_lbs' in h ? { jedinica: 'lbs' as const } : {}), ...(bezDatuma ? { bezDatuma } : {})
    };
  }

  if ('exercise name' in h && 'set order' in h) {
    // Newer exports name the unit in the header, "Weight (kg)", and give the length in seconds.
    const tezine = ['weight', 'weight (kg)', 'weight (lbs)', 'weight (lb)'].find((k) => k in h) ?? 'weight';
    const uZaglavlju = uJedinicu(/\((\w+)\)/.exec(tezine)?.[1]);
    const mapa = new Map<string, UvezeniTrening>();
    let bezDatuma = 0;
    let uRetku: Jedinica | undefined;
    for (const r of redovi.slice(1)) {
      const red = (r[h['set order']] ?? '').trim();
      // A number is a working set, F a failure set, D a drop set, W a warm-up; anything else is a rest timer or a note.
      const zagrijavanje = red.toUpperCase() === 'W';
      if (!zagrijavanje && !/^(\d+|F|D)$/i.test(red)) continue;
      const datumTekst = r[h['date']] ?? '';
      const datum = parseDatum(datumTekst);
      if (!datum) { bezDatuma++; continue; }
      const kljuc = `${r[h['workout name']] ?? ''}|${datumTekst}`;
      let t = mapa.get(kljuc);
      if (!t) {
        const trajanje = r[h['duration'] ?? h['workout duration']] ?? '';
        const sati = Number(trajanje.match(/(\d+)\s*h/)?.[1] ?? 0);
        const min = Number(trajanje.match(/(\d+)\s*m/)?.[1] ?? 0);
        t = { datum, naziv: r[h['workout name']] || prevedi('Imported workout'), trajanjeMin: sati * 60 + min || Math.round((broj(r[h['duration (sec)']]) ?? 0) / 60) || 60, serije: [] };
        mapa.set(kljuc, t);
      }
      const tezina = broj(r[h[tezine]]);
      uRetku = uJedinicu(r[h['weight unit']]) ?? uRetku;
      const kg = (uZaglavlju ?? uRetku ?? jedinica) === 'lbs' ? lbs(tezina) : tezina;
      t.serije.push({
        vjezba: r[h['exercise name']] ?? '',
        kg: kg && kg > 0 ? kg : undefined,
        ponavljanja: broj(r[h['reps']]),
        sekunde: broj(r[h['seconds']]) || undefined,
        metara: uMetara(broj(r[h['distance'] ?? h['distance (meters)']]), 'distance (meters)' in h ? 'm' : r[h['distance unit']] || 'km'),
        zagrijavanje
      });
    }
    const uDatoteci = uZaglavlju ?? uRetku;
    return {
      izvor: 'Strong', treninzi: [...mapa.values()].sort((a, b) => a.datum.getTime() - b.datum.getTime()),
      ...(uDatoteci ? { jedinica: uDatoteci } : {}), ...(bezDatuma ? { bezDatuma } : {})
    };
  }
  return null;
}

/**
 * English names used by Hevy and Strong that the library writes differently, first match wins. An empty id keeps the
 * exercise as a custom one: the wrong version of a lift would give a rank nobody earned.
 */
const MAPA: [RegExp, string][] = [
  [/incline.*press.*smith/, 'smith_kosi'],
  [/(overhead|shoulder|military) press.*smith/, 'shoulder_press_smith'],
  [/calf raise.*smith/, 'standing_calf_raise_smith'],
  [/assisted|smith|decline|band|weighted|iso lateral|suspension|trx|squat row/, ''],
  [/calf press/, 'leg_press_calf_raise'],
  [/knee raise.*(captain|parallel)|(captain|parallel).*knee raise/, 'captains_chair_knee_raise'],
  // Particular versions before the general rows below, which would take them for something else.
  [/reverse nordic/, 'reverse_nordic'],
  [/nordic/, 'nordic_curl'],
  [/(reverse|reverse grip|palms down) wrist curl.*barbell/, 'reverse_wrist_curl_barbell'],
  [/(reverse|reverse grip|palms down) wrist curl/, 'reverse_wrist_curl_dumbbell'],
  [/behind the back.*wrist curl/, 'behind_the_back_wrist_curl_barbell'],
  [/wrist curl.*cable/, 'wrist_curl_cable'],
  [/wrist curl.*barbell|barbell.*wrist curl/, 'wrist_curl_barbell'],
  [/wrist curl/, 'wrist_curl_dumbbell'],
  [/wrist roller/, 'wrist_roller'],
  [/skull crusher.*dumbbell/, 'skull_crusher_dumbbell'],
  [/skull crusher.*cable/, 'skull_crusher_cable'],
  [/skull crusher.*barbell/, 'skull_crusher_barbell'],
  [/skull crusher/, 'skull_crusher_ez'],
  [/reverse (pec deck|fly.*machine)|rear delt.*machine/, 'reverse_pec_deck'],
  [/(reverse|rear delt).*fly.*cable|cable.*(reverse|rear delt).*fly/, 'obrnuto_razvlacenje'],
  [/chest supported.*reverse fly/, 'chest_supported_reverse_fly'],
  [/reverse fly|rear delt.*(fly|raise)|bent over.*(lateral raise|fly)/, 'reverse_fly_dumbbell'],
  [/chest supported.*row.*dumbbell/, 'chest_supported_row_dumbbell'],
  [/straight arm.*(pulldown|pushdown)/, 'straight_arm_pulldown'],
  [/single arm.*cable row|one arm.*cable row/, 'single_arm_cable_row'],
  [/hip abductor/, 'abdukcija'],
  [/hip adductor/, 'adukcija'],
  [/treadmill/, 'treadmill_running'],
  [/clean and jerk/, 'clean_and_jerk'],
  [/hang (power )?clean/, 'hang_clean'],
  [/power clean/, 'power_clean'],
  [/hang snatch/, 'hang_snatch'],
  [/power snatch/, 'power_snatch'],
  [/^snatch/, 'snatch_barbell'],
  [/shoulder press machine$/, 'potisak_iznad_sprava'],
  [/seated leg press/, 'horizontal_leg_press'],
  [/jump squat|squat jump/, 'jump_squat'],
  [/(squat|air).*bodyweight|bodyweight squat|air squat/, 'cucanj_tt'],
  [/pistol squat/, 'pistol_squat'],
  [/sissy squat/, 'sissy_squat'],
  [/cossack squat/, 'cossack_squat'],
  [/pendulum squat/, 'pendulum_squat'],
  [/belt squat/, 'belt_squat'],
  [/overhead squat/, 'overhead_squat'],
  [/zercher squat/, 'zercher_squat'],
  [/pause squat/, 'pause_squat'],
  [/sumo squat/, 'sumo_squat_dumbbell'],
  [/hack squat.*barbell/, 'hack_squat_barbell'],
  [/preacher curl.*machine/, 'pregib_sprava'],
  [/preacher curl.*dumbbell/, 'preacher_curl_dumbbell'],
  [/preacher curl.*cable/, 'preacher_curl_cable'],
  [/preacher curl.*barbell/, 'preacher_curl_barbell'],
  [/preacher curl/, 'preacher_curl_ez'],
  [/concentration curl/, 'concentration_curl'],
  [/spider curl/, 'spider_curl'],
  [/zottman curl/, 'zottman_curl'],
  [/drag curl/, 'drag_curl'],
  [/cross body.*hammer/, 'cross_body_hammer_curl'],
  [/rope.*hammer|hammer curl.*cable/, 'rope_hammer_curl'],
  [/reverse curl.*(ez|barbell)/, 'reverse_curl_barbell'],
  [/reverse curl.*cable/, 'reverse_curl_cable'],
  [/reverse curl/, 'reverse_curl_dumbbell'],
  [/seated calf/, 'list_sjedeci'],
  [/calf raise.*bodyweight/, 'list_tt'],
  [/calf raise.*dumbbell/, 'standing_calf_raise_dumbbell'],
  [/calf raise.*barbell/, 'standing_calf_raise_barbell'],
  [/leg extension/, 'ekstenzija_nogu'],
  [/lying leg curl/, 'lying_leg_curl'],
  [/standing leg curl/, 'standing_leg_curl'],
  [/lying leg raise/, 'lying_leg_raise'],
  [/captain|leg raise parallel|parallel bars/, 'captains_chair_leg_raise'],
  // Machines and accessories the app knows by name (machine versions are fine here).
  [/incline.*press.*dumbbell|incline dumbbell (bench )?press/, 'bucice_kosa'],
  [/incline.*(cable|machine)/, ''],
  [/incline (bench )?press/, 'bench_kosi'],
  [/bench press.*(cable|machine)/, ''],
  [/bench press.*dumbbell|dumbbell bench/, 'bucice_ravna'],
  [/chest press/, 'sprava_prsa'],
  [/hack squat/, 'hack_cucanj'],
  [/leg press/, 'leg_press'],
  [/leg curl/, 'pregib_nogu'],
  [/calf raise/, 'list'],
  [/lat pulldown/, 'lat_pull'],
  [/cable row|seated row/, 'veslanje_kabel'],
  [/face pull/, 'face_pull'],
  [/lateral raise.*cable/, 'lateralno_kabel'],
  [/lateral raise.*machine/, 'lateralno_sprava'],
  [/lateral raise/, 'lateralno'],
  [/(pec|butterfly|chest fly|fly).*(machine|deck)|pec deck|butterfly/, 'letenje_sprava'],
  [/incline.*fly/, 'incline_chest_fly_dumbbell'],
  [/fly.*dumbbell|dumbbell fly/, 'chest_fly_dumbbell'],
  [/fly/, 'letenje_kabel'],
  [/hammer curl/, 'cekic'],
  [/incline.*curl/, 'biceps_kosa'],
  [/curl.*(ez|e z)\b|(ez|e z) bar.*curl/, 'ez_bar_curl'],
  [/curl.*barbell|barbell.*curl/, 'barbell_curl'],
  [/curl.*cable|cable.*curl/, 'cable_curl'],
  [/curl up/, ''],
  [/curl/, 'biceps'],
  [/pushdown/, 'triceps_kabel'],
  [/triceps dip/, 'triceps_dip'],
  [/bench dip/, 'bench_dip'],
  [/kickback.*cable/, ''],
  [/triceps kickback/, 'kickback_dumbbell'],
  [/triceps.*cable/, 'triceps_iznad_kabel'],
  [/triceps.*(ez|barbell)/, 'overhead_triceps_extension_ez'],
  [/triceps.*machine/, 'triceps_extension_machine'],
  [/triceps/, 'triceps_iznad'],
  [/side plank/, 'bocni_plank'],
  [/plank/, 'plank'],
  [/ab wheel|ab roller/, 'ab_wheel'],
  [/leg raise/, 'podizanje_nogu'],
  [/dead bug/, 'dead_bug'],
  [/bird dog/, 'bird_dog'],
  [/pallof/, 'pallof'],
  [/kettlebell swing/, 'kb_swing'],
  [/back extension|hyperextension/, 'hiperekstenzija'],
  [/glute bridge.*barbell/, 'glute_bridge_barbell'],
  [/glute bridge/, 'most_tt'],
  [/diamond push/, 'dijamant_sklek'],
  [/close grip push/, 'close_grip_push_up'],
  [/push up/, 'sklekovi'],
  [/\bdips?\b/, 'propadanja'],
  [/machine|lever|\bt bar/, ''],
  // Free-weight lifts that carry a rank.
  [/front squat/, 'prednji_cucanj'],
  [/box squat/, 'cucanj_klupa'],
  [/goblet squat/, 'goblet_cucanj'],
  [/bulgarian/, 'bulgarian_split_squat_dumbbell'],
  [/split squat/, 'split_squat_dumbbell'],
  [/single leg.*squat|squat.*single leg/, ''],
  [/walking lunge/, 'walking_lunge_dumbbell'],
  [/reverse lunge/, 'reverse_lunge_dumbbell'],
  [/lunge/, 'iskorak_bucice'],
  [/step up/, 'step_up'],
  [/squat.*dumbbell|dumbbell squat/, 'squat_dumbbell'],
  [/squat.*kettlebell|squat.*trap|squat.*landmine/, ''],
  [/squat/, 'cucanj'],
  [/(single|one) leg.*(deadlift|rdl).*dumbbell/, 'single_leg_rdl_dumbbell'],
  [/(single|one) leg.*(deadlift|rdl)/, ''],
  [/romanian deadlift.*dumbbell|dumbbell romanian/, 'rdl_bucice'],
  [/(stiff|straight) leg.*deadlift.*dumbbell/, 'rdl_bucice'],
  [/(stiff|straight) leg.*deadlift/, 'stiff_leg_deadlift'],
  [/romanian deadlift|\brdl\b/, 'rumunjsko'],
  [/trap bar|hex bar/, 'trap_bar'],
  [/sumo deadlift/, 'sumo_deadlift'],
  [/deficit deadlift/, 'deficit_deadlift'],
  [/rack pull/, 'rack_pull'],
  [/deadlift.*dumbbell/, 'deadlift_dumbbell'],
  [/deadlift high pull/, ''],
  [/deadlift/, 'mrtvo'],
  [/hip thrust/, 'hip_thrust'],
  [/close grip.*bench|bench.*close grip/, 'close_grip_bench'],
  [/bench press/, 'bench'],
  [/arnold/, 'arnold'],
  [/landmine press/, 'landmine'],
  [/push press/, 'push_press'],
  [/(shoulder|overhead) press.*dumbbell|dumbbell shoulder/, 'bucice_iznad'],
  [/(shoulder|overhead) press.*(cable|kettlebell)/, ''],
  [/overhead press|military press|shoulder press/, 'vojnicki'],
  [/chin up/, 'chin_up'],
  [/pull up/, 'zgibovi'],
  [/inverted row/, 'australsko'],
  [/pendlay/, 'pendlay_row'],
  [/bent over row.*dumbbell/, 'bent_over_row_dumbbell'],
  [/upright row/, ''],
  [/dumbbell row|row.*dumbbell/, 'veslanje_bucica'],
  [/bent over row|barbell row/, 'veslanje_sipka']
];

/** One spelling for what the apps write in several ways: "Skullcrusher", "Bicep Curls", "Pullup". */
const ISTO: [RegExp, string][] = [
  [/skullcrushers?/g, 'skull crusher'], [/\bbicep\b/g, 'biceps'], [/\btricep\b/g, 'triceps'], [/\bhamstrings\b/g, 'hamstring'], [/\bflye?s?\b/g, 'fly'],
  [/\b(pull|push|chin|sit|step) ?ups?\b/g, '$1 up'], [/\bpush ?downs?\b/g, 'pushdown'], [/\bpull ?downs?\b/g, 'pulldown'],
  [/\b(curl|squat|lunge|row|raise|extension|dip|plank|crunch|deadlift|kickback|crusher)e?s\b/g, '$1']
];
const obican = (naziv: string) => ISTO.reduce((s, [re, u]) => s.replace(re, u), naziv.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim());
/** The same words in any order: "EZ Bar Biceps Curl" is "Biceps Curl (EZ Bar)". */
const rijeciNaziva = (naziv: string) => [...new Set(obican(naziv).split(' '))].sort().join(' ');
let poNazivu: Map<string, string> | null = null;

/** The library by name, and by its words where only one exercise has them: a fly from high to low isn't one from low to high. */
function nazivi(): Map<string, string> {
  const poRijecima = new Map<string, string | null>();
  for (const v of VJEZBE) { const k = rijeciNaziva(v.naziv); poRijecima.set(k, poRijecima.has(k) ? null : v.id); }
  return new Map([...[...poRijecima].flatMap(([k, id]) => (id ? [[k, id] as const] : [])), ...VJEZBE.map((v) => [obican(v.naziv), v.id] as const)]);
}

/** What a name says it is done with, against what the exercise is done with. */
const SPRAVE: [RegExp, OpremaVjezbe[]][] = [
  [/barbell|\bez\b|trap bar|hex bar/, ['sipka']], [/dumbbell/, ['bucice']], [/kettlebell/, ['kettlebell']],
  [/cable|machine|plate loaded|lever/, ['sprava', 'kabel']], [/bodyweight/, ['bez', 'sipka_zgibovi']]
];

/**
 * The library's exercise for a name from Hevy or Strong, or null to keep it as one's own. The library's own name first
 * (most are the same), then the table, and there only when the equipment in the name is the one the exercise is done with.
 */
export function prepoznajVjezbu(naziv: string): string | null {
  poNazivu ??= nazivi();
  const isti = poNazivu.get(obican(naziv)) ?? poNazivu.get(rijeciNaziva(naziv));
  if (isti) return isti;
  const n = obican(naziv);
  const id = MAPA.find(([re]) => re.test(n))?.[1];
  const v = id ? VJEZBE.find((x) => x.id === id) : undefined;
  if (!v) return null;
  const receno = SPRAVE.filter(([re]) => re.test(n));
  return receno.length === 0 || receno.some(([, o]) => o.includes(v.oprema)) ? v.id : null;
}

/** The same, when it's also counted like the sets that were logged: 30 reps of an exercise the app times would read as 0 s. */
export function prepoznajPoSerijama(naziv: string, serije: UvezenaSerija[]): string | null {
  const id = prepoznajVjezbu(naziv);
  const naVrijeme = VJEZBE.find((v) => v.id === id)?.tip === 'vrijeme';
  const [sek, pon] = [serije.some((s) => s.sekunde), serije.some((s) => s.ponavljanja)];
  return (naVrijeme ? sek || !pon : pon || !sek) ? id : null;
}

export function tipIzSerija(serije: UvezenaSerija[]): TipUnosa {
  if (serije.some((s) => (s.kg ?? 0) > 0)) return 'kg';
  if (serije.some((s) => (s.sekunde ?? 0) > 0) && !serije.some((s) => (s.ponavljanja ?? 0) > 0)) return 'vrijeme';
  return 'ponavljanja';
}

/** One spelling of a name for comparing: case, accents, spaces and signs make no difference. */
const isteRijeci = (naziv: string) => bezZnakova(naziv).replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim() || naziv.trim();

/**
 * The id of one's own exercise: the one it already has when `postojece` has that name, otherwise made from the name.
 * A name that doesn't fit the id whole (other letters, or too long) gets a mark made from all of it, so two such names
 * are never one exercise. Ids given before that rule stay as they are, that's why the name is looked up first.
 */
export function idVlastite(naziv: string, postojece: Iterable<Vjezba> = []): string {
  const ime = isteRijeci(naziv);
  for (const v of postojece) if (v.vlastita && isteRijeci(v.naziv) === ime) return v.id;
  const cijeli = ime.replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const kratko = cijeli.slice(0, 40);
  const izgubljeno = !kratko || kratko !== cijeli || /[\p{L}\p{N}]/u.test(ime.replace(/[a-z0-9]+/g, ''));
  return ['v', kratko, izgubljeno ? uidIz(ime).slice(1, 9) : ''].filter(Boolean).join('_');
}

/**
 * The export targets Excel set to Croatian: it expects semicolons and decimal commas, and needs the BOM to read č, ć, š, ž and đ.
 * Text that starts like a formula gets an apostrophe, so Excel shows it instead of running it.
 */
const celija = (v: string | number | undefined) => {
  if (v === undefined) return '';
  if (typeof v === 'number') return String(v).replace('.', ',');
  const s = /^[=+\-@\t]/.test(v) ? `'${v}` : v;
  return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function izveziCsv(redovi: { datum: string; trening: string; vjezba: string; serija: number; kg?: number; ponavljanja?: number; sekunde?: number; zagrijavanje: boolean; ocjena?: string; metara?: number }[]): string {
  const zaglavlje = ['Date', 'Workout', 'Exercise', 'Set', 'Kg', 'Reps', 'Seconds', 'Warm-up', 'Rating', 'Metres'];
  const linije = redovi.map((r) => [r.datum, r.trening, r.vjezba, r.serija, r.kg, r.ponavljanja, r.sekunde, r.zagrijavanje ? 'yes' : '', r.ocjena, r.metara].map(celija).join(';'));
  return '\uFEFF' + [zaglavlje.join(';'), ...linije].join('\r\n');
}
