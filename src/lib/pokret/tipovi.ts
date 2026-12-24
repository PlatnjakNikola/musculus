/**
 * How an exercise moves: a few poses the body passes through, and what it holds or lies on.
 *
 * Seen from the side, facing right. Metres; the floor is y = 0. Limb angles say where the limb points from the upper joint:
 * 0 straight down, 90 to the front, 180 up, -90 to the back. The trunk leans to the front: 0 upright, 90 face down, -90 on the back.
 */
export type Tocka = readonly [x: number, y: number];

export interface RukaPoza {
  /** Upper arm and forearm by angle… */
  k?: readonly [nadlaktica: number, podlaktica: number];
  /** …or a place for the hand; the elbow follows. */
  c?: Tocka;
  /** The hand's place is measured from the hip along the trunk [to the front, up], so it goes along when the trunk leans. */
  trup?: boolean;
  /** How far to the side the hand is, from the middle of the body. */
  z?: number;
  /** Which way the elbow points: [front, up, out], along the trunk when `trup`. */
  l?: readonly [number, number, number];
  /** Angle of the hand (against the trunk when `trup`); without it the hand goes on in line with the forearm. */
  s?: number;
  /** The hand lies flat (on the floor, a wall, a thigh) instead of holding something. */
  dlan?: boolean;
}

export interface NogaPoza {
  /** Thigh and shin by angle… */
  k?: readonly [bedro: number, goljenica: number];
  /** …or a place for the ankle; the knee bends to the front (or to the back with `iza`). */
  c?: Tocka;
  iza?: boolean;
  /** Angle of the sole: 0 flat, negative when the heel is up. */
  s?: number;
  /** How much shorter the leg looks because the knee points out to the side (0 to 1). */
  van?: number;
  /** The same for the shin alone, when it doesn't go along with the thigh. */
  vanG?: number;
}

export interface Poza {
  /** The point the body is placed by; without it the near foot stands on the floor at x = 0. */
  kuk?: Tocka;
  /** The near ankle, when it isn't flat on the floor at x = 0. */
  glezanj?: Tocka;
  /** The shoulder, for hanging. */
  rame?: Tocka;
  /** Lean of the trunk. */
  t: number;
  /** Bend of the spine: how much more the chest leans than the pelvis. */
  b?: number;
  /** Head against the chest; without it the head looks ahead. */
  g?: number;
  /** Shoulders up (a shrug). */
  r?: number;
  /** Near leg, far leg (the same as the near one without it). */
  n: NogaPoza;
  d?: NogaPoza;
  /** Near arm, far arm. */
  a: RukaPoza;
  e?: RukaPoza;
}

/** What the cable ends in: a bar seen from its end, a rope, a narrow V grip, a single handle, a cuff round the ankle. */
export type Rucka = 'sipka' | 'uze' | 'v' | 'rucka' | 'manzeta';

export type Oprema =
  /** A bar seen from its end, in the hands or on the body [front, up along the trunk]. */
  | { v: 'sipka'; r?: number; trup?: Tocka; /** On the sole of the near foot. */ na?: 'stopalo' }
  /** A bar along the front, between the legs, with a hand on each side of the body. */
  | { v: 'sipkaUz'; r?: number }
  /** A dumbbell in each hand (or only in the near one, or the far one); `uz` along the front instead of from its end, at an angle or in line with the forearm. */
  | { v: 'bucica'; uz?: boolean; jedna?: boolean | 'dalja'; r?: number; kut?: number | 'ruka'; na?: 'stopalo' }
  /**
   * A kettlebell hangs from the hand, goes on in line with the arm, or (`polica`) turns over the hand as the forearm comes
   * up and rests on its back: at the shoulder, overhead, and on the way there.
   */
  | { v: 'girja'; jedna?: boolean | 'dalja'; kut?: number | 'ruka' | 'polica'; r?: number }
  /** A plate from its face, from its edge (`bok`), or lying on the lap. */
  | { v: 'ploca'; r?: number; trup?: Tocka; bok?: boolean; lezi?: boolean }
  /** Medicine ball in the hands. */
  | { v: 'medicinka'; r?: number }
  /** A big ball under the body, or one that rolls along under the feet or the forearms. */
  | { v: 'lopta'; x: number; y?: number; r?: number; na?: 'stopalo' | 'ruka' }
  /** A pad from one point to the other, on legs, on one post, or on its own. */
  | { v: 'klupa'; od: Tocka; do: Tocka; noge?: boolean | 'stup' }
  | { v: 'kutija'; x: number; w: number; h: number }
  /** A fixed bar at the hands, seen from its end (pull-ups), or along the front (dips). */
  | { v: 'precka'; x: number; y: number; uz?: number }
  /** Rings on straps, held in the hands. */
  | { v: 'prsten'; x: number; y: number }
  | { v: 'zid'; x: number }
  /** A post to hold on to. */
  | { v: 'stup'; x: number }
  /** A band or a rope between a fixed point and a hand, a foot, or the trunk. */
  | { v: 'traka'; od: Tocka; na: 'ruka' | 'stopalo' | 'prsti' | 'koljeno' | 'kuk'; tanka?: boolean; /** Behind the body. */ iza?: boolean; /** From the soles of the feet instead of a fixed point. */ stopala?: boolean }
  /** A bar on a hinge at the floor (landmine, T-bar), held in the hands. */
  | { v: 'landmine'; od: Tocka; r?: number }
  | { v: 'kotac'; r?: number }
  /** Smith machine: the bar runs on rails, so it only goes straight up and down. */
  | { v: 'smith'; x: number }
  /** Suspension straps from a point up high to both hands, both feet, or only the far foot. */
  | { v: 'trx'; od: Tocka; na: 'ruka' | 'stopalo' | 'dalje' }
  /** A cable station: a pulley at `od`, on its own post or on an arm of the post at `stup`; the cable goes to the near hand or ankle. */
  | { v: 'kabel'; od: Tocka; stup?: number; na?: 'stopalo'; rucka: Rucka; /** The cable runs behind the body. */ iza?: boolean }
  /** The far end of what the hands hold: a wide trap bar is drawn round the body. */
  | { v: 'valjak'; x: number; y: number; r: number };

export interface Pokret {
  /** The poses in order; the body goes there and back, or round and round when `krug`. */
  poze: readonly Poza[];
  krug?: boolean;
  /** Seconds for one repetition. */
  s?: number;
  oprema?: readonly Oprema[];
}
