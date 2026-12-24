const JEDNA = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, [0]]));
const OBRNUTO = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, [1, 0]]));

/**
 * Which poses show an exercise (their places in `poze`), where it isn't the first and the last one. One is something you
 * hold or carry; three are for a movement whose middle can't be guessed from its ends.
 */
export const SLIKE: Record<string, readonly number[]> = {
  ...JEDNA(
    'plank', 'rkc_plank', 'high_plank', 'kneeling_plank', 'trx_plank', 'bear_plank_hold', 'bocni_plank', 'kneeling_side_plank', 'trx_side_plank', 'copenhagen_plank',
    'bird_dog_hold', 'hollow_hold', 'v_sit_hold', 'half_boat_pose', 'l_sit', 'zidni_cucanj', 'dead_hang', 'static_hold_barbell', 'handstand', 'wall_handstand_hold', 'planche',
    'back_lever', 'front_lever', 'mountain_pose', 'crocodile_pose', 'legs_up_the_wall',
    'farmers_carry', 'farmers_carry_kettlebell', 'farmers_carry_trap_bar', 'suitcase_carry', 'front_rack_carry_kettlebell', 'waiters_carry_kettlebell', 'heel_walk'
  ),
  // Holds with a way into them that says nothing new: only the hold.
  ...Object.fromEntries([
    'yoga_z_press', 'doorway_chest_stretch', 'plank_lean', 'wall_calf_stretch', 'kneeling_hip_flexor_stretch', 'standing_hip_flexor_stretch', 'bound_angle_pose', 'palm_tree_pose',
    'cross_body_shoulder_stretch', 'lizard_pose', 'downward_dog', 'standing_shin_stretch', 'fingers_down_forearm_stretch'
  ].map((id) => [id, [1]])),
  // The steps begin at the other end.
  ...OBRNUTO(
    'tiger_bend_push_up', 'chest_fly_band', 'incline_cable_chest_press', 'single_arm_overhead_triceps_extension_cable', 'overhead_triceps_extension_band', 'dragon_flag',
    'bucice_kosa', 'decline_bench_press_dumbbell', 'neutral_grip_incline_bench_press_dumbbell', 'single_arm_incline_bench_press_dumbbell', 'single_arm_floor_press_kettlebell',
    'bench_pin_press', 'negative_pull_up', 'negative_chin_up', 'plank_shoulder_tap', 'sliding_leg_curl', 'cat_cow', 'seated_cat_cow', 'glute_bridge_march'
  ),
  // From the middle to one side.
  dead_bug: [1, 2],
  // One side, the middle, the other side.
  russian_twist: [0, 1, 2], russian_twist_weighted: [0, 1, 2], russian_twist_kettlebell: [0, 1, 2], landmine_rotation: [0, 1, 2], hanging_windshield_wiper: [0, 1, 2],

  // Down, then up, or the other way round.
  walking_lunge_dumbbell: [0, 1, 2], walking_lunge_bodyweight: [0, 1, 2],
  clap_push_up: [1, 0, 2], trx_atomic_push_up: [1, 0, 2], bulgarian_split_squat_jump: [1, 0, 2], jump_squat: [0, 1, 2], box_jump: [1, 2, 4],
  thruster_barbell: [2, 3, 0], thruster_dumbbell: [1, 2, 0], wall_ball: [1, 2, 0],
  push_press: [0, 1, 4], push_press_dumbbell: [0, 1, 2], kb_single_arm_push_press: [0, 1, 2], push_jerk: [0, 1, 4], split_jerk: [0, 1, 3], double_kettlebell_split_jerk: [0, 1, 2],
  kb_lunge_press: [0, 1, 2], kb_offset_reverse_lunge_press: [0, 1, 3], cuban_press_dumbbell: [0, 1, 3],
  // From the floor (or a hang) to the shoulders or overhead.
  power_clean: [0, 2, 4], clean_barbell: [0, 3, 4], hang_power_clean: [0, 1, 3], hang_clean: [0, 2, 3], hang_clean_dumbbell: [0, 1, 3], clean_high_pull: [0, 2, 3],
  clean_and_press_barbell: [0, 4, 6], clean_and_press_dumbbell: [0, 4, 5], clean_and_jerk: [0, 4, 7], kb_clean_and_press: [0, 2, 3], kb_clean_and_jerk: [0, 2, 5],
  kb_clean: [0, 1, 2], kb_snatch: [0, 1, 2], double_kettlebell_dead_clean: [0, 1, 2], double_kettlebell_dead_split_snatch: [0, 1, 2], double_kettlebell_swing_snatch: [0, 1, 2],
  snatch_barbell: [0, 4, 5], power_snatch: [0, 2, 5], hang_snatch: [0, 3, 4], snatch_dumbbell: [0, 2, 4], pause_deadlift: [0, 1, 2],
  // On the bar, the dip bars, the floor.
  lu_raise_dumbbell: [0, 1, 2], segmental_roll_down: [0, 1, 2], worlds_greatest_stretch: [0, 1, 2], warrior_to_downward_dog: [0, 2, 3],
  muscle_up: [0, 1, 3], kipping_pull_up: [0, 1, 2], russian_dip: [0, 1, 2], kneeling_cobra_push_up: [0, 1, 2], inchworm: [0, 1, 2], trx_saw_pike: [1, 0, 4]
};

/** Back and forth without a start and an end: legs that change places, a swing, circles, from side to side. */
export const NAIZMJENCE: ReadonlySet<string> = new Set([
  'mountain_climber', 'trx_mountain_climber', 'bicycle_crunch', 'flutter_kicks', 'bear_crawl', 'monster_walk', 'leg_swing_front_to_back', 'leg_swing_side_to_side', 'cat_cow', 'seated_cat_cow',
  'lying_ankle_pumps', 'stir_the_pot', 'seated_pelvic_rotation', 'pigeon_pose_rocks', 'hollow_body_rock', 'russian_twist', 'russian_twist_weighted', 'russian_twist_kettlebell', 'landmine_rotation', 'hanging_windshield_wiper'
]);
