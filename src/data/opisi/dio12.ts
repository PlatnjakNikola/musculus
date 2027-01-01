import type { OpisVjezbe } from './tip';

/** Sports. */
export const DIO_12: Record<string, OpisVjezbe> = {
  swimming_freestyle: {
    koraci: [
      'Warm up with a few easy lengths.',
      'Swim with long strokes, body flat, and turn your head to the side to breathe.',
      'Write down how far you swam, how long it took, or both.'
    ],
    savjet: 'Breathe to both sides, every third stroke, so both shoulders get the same work.'
  },
  swimming_breaststroke: {
    koraci: [
      'Warm up with a few easy lengths.',
      'Pull, breathe, kick, then glide with your arms straight before the next stroke.',
      'Write down how far you swam, how long it took, or both.'
    ],
    savjet: 'Keep the kick narrow if your knees complain, or swap a few lengths for backstroke.'
  },
  swimming_backstroke: {
    koraci: [
      'Warm up with a few easy lengths.',
      'Lie flat with your hips high, kick from the hips and pull one arm after the other past your thigh.',
      'Write down how far you swam, how long it took, or both.'
    ],
    savjet: 'Look straight up and keep your head still. It is the kindest stroke after a day of sitting.'
  },
  swimming_butterfly: {
    koraci: [
      'Warm up well, with easy lengths in another stroke first.',
      'Let the move start in your chest, with two kicks for each pull.',
      'Swim short distances with rest, and write down how far you went.'
    ],
    savjet: 'Stop when your hips sink. A few clean lengths do more than many tired ones.'
  },
  swimming_medley: {
    koraci: [
      'Warm up with a few easy lengths.',
      'Change strokes through the session: butterfly, backstroke, breaststroke, freestyle.',
      'Write down how far you swam in all, how long it took, or both.'
    ],
    savjet: 'Use backstroke to recover between the harder strokes.'
  },
  swimming_kick: {
    koraci: [
      'Hold the board with straight arms and keep your shoulders low.',
      'Kick from the hips with loose ankles and nearly straight knees.',
      'Write down how far you went, how long it took, or both.'
    ],
    savjet: 'Short fast kicks beat big slow ones. If your neck gets tired, put the board away and kick on your back.'
  },
  swimming_open_water: {
    koraci: [
      'Never go alone: swim with someone, or along the shore with a bright buoy.',
      'Start slowly until your breathing settles, and look up every few strokes to keep your line.',
      'Write down how far you swam, how long it took, or both.'
    ],
    savjet: 'Cold water tires you sooner than the pool. Turn back while you still feel strong.'
  },
  trail_running: {
    koraci: [
      'Warm up with five minutes of easy running on flat ground.',
      'Take short quick steps, look a few metres ahead and walk the steep parts.',
      'Write down the distance, the time, or both.'
    ],
    savjet: 'Go by effort, not pace: the same kilometre can take twice as long uphill.'
  },
  power_walking: {
    koraci: [
      'Walk tall with your elbows bent and swinging.',
      'Take quicker steps rather than longer ones, landing on the heel.',
      'Keep a pace that makes talking a little harder, and write down the distance or the time.'
    ],
    savjet: 'Nearly the work of an easy jog with much less load on your knees.'
  },
  nordic_walking: {
    koraci: [
      'Set the poles so your elbows are bent at a right angle.',
      'Plant each pole behind the opposite foot and push off it.',
      'Write down the distance, the time, or both.'
    ],
    savjet: 'Push the pole past your hip. That is what brings your arms and back into it.'
  },
  mountain_biking: {
    koraci: [
      'Check the brakes and tires, and put a helmet on.',
      'Stay seated and spin an easy gear uphill. Stand with bent knees and elbows going down.',
      'Write down the distance, the time, or both.'
    ],
    savjet: 'Look where you want to go, not at what you want to miss.'
  },
  inline_skating: {
    koraci: [
      'Put on a helmet and wrist guards, and roll a few easy minutes.',
      'Stay low with bent knees and push out to the side, not back.',
      'Write down the distance, the time, or both.'
    ],
    savjet: 'Practise stopping first. The lower you sit, the steadier you are.'
  },
  rowing_water: {
    koraci: [
      'Warm up with a few minutes of light strokes.',
      'Push with the legs first, then lean back, then pull the arms in. Come back in the opposite order.',
      'Write down the distance, the time, or both.'
    ],
    savjet: 'Keep your back straight when you reach forward, and let your legs do most of the work.'
  },
  kayaking: {
    koraci: [
      'Put on a life jacket and start with a few easy minutes.',
      'Turn your whole torso with each stroke instead of pulling only with your arms.',
      'Write down the distance, the time, or both.'
    ],
    savjet: 'Hold the paddle loosely. A tight grip tires your forearms long before your back.'
  },
  sup: {
    koraci: [
      'Start on your knees, then stand up in the middle of the board with your feet apart.',
      'Reach forward, put the whole blade in and pull it to your feet.',
      'Write down the distance, the time, or both.'
    ],
    savjet: 'Keep your knees soft and look at the horizon. Change sides every few strokes.'
  },
  surfing: {
    koraci: [
      'Warm up your shoulders and hips on the beach.',
      'Paddle with long strokes, pop up in one move and stay low.',
      'Write down how long you were in the water.'
    ],
    savjet: 'Most of it is paddling, so count it as a day of pulling for your shoulders.'
  },
  cross_country_skiing: {
    koraci: [
      'Start with ten easy minutes to warm up.',
      'Push off one leg, glide on the other and drive the opposite pole.',
      'Write down the distance, the time, or both.'
    ],
    savjet: 'One of the hardest workouts for the heart and easy on the joints. Dress lighter than you think.'
  },
  dancing: {
    koraci: [
      'Start with a slow song to loosen your hips and ankles.',
      'Move to the music at a pace that gets you warm.',
      'Write down how long you danced.'
    ],
    savjet: 'Wear shoes that let your foot turn, so your knee does not have to.'
  },
  pilates: {
    koraci: [
      'Lie or sit on a mat and find the position where your lower back feels neutral.',
      'Move slowly with your breath and keep your stomach gently tight.',
      'Write down how long the class or session was.'
    ],
    savjet: 'Small clean moves beat big ones. Stop a set when your back starts to arch.'
  },
  yoga_class: {
    koraci: [
      'Start with a few minutes of slow breathing and easy poses.',
      'Move from pose to pose without pain, and use a block where you can not reach.',
      'Write down how long the class or session was.'
    ],
    savjet: 'Breathe through your nose. If you have to hold your breath, the pose is too deep.'
  },
  martial_arts: {
    koraci: [
      'Warm up your hips, shoulders and ankles.',
      'Train technique first while you are fresh, sparring after.',
      'Write down how long the training was.'
    ],
    savjet: 'Keep heavy leg days and hard sparring at least a day apart.'
  },
  table_tennis: {
    koraci: [
      'Warm up with a few easy rallies.',
      'Stay low on your toes and move your feet before you reach.',
      'Write down how long you played.'
    ],
    savjet: 'Turn from your hips on the forehand and your shoulder will last longer.'
  },
  padel: {
    koraci: [
      'Warm up with easy volleys and a few side steps.',
      'Use the glass: let the ball pass and hit it after it comes back.',
      'Write down how long you played.'
    ],
    savjet: 'Hold the racket loosely between shots, which saves your elbow.'
  },
  handball: {
    koraci: [
      'Warm up with jogging, side steps and easy throws.',
      'Land on two bent legs after every jump shot.',
      'Write down how long you played or trained.'
    ],
    savjet: 'Warm up the throwing shoulder well before the first hard shot.'
  }
};
