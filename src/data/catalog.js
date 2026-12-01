import guideExercises from './gym-guide.json'
import datasetExercises from './exercise-dataset.json'

export const axes = ['chest', 'back', 'shoulders', 'arms', 'lower_body', 'core']
export const parts = [...axes, 'glutes', 'quads', 'hamstrings', 'calves', 'forearms', 'wrist', 'neck', 'full_body']
export const difficulties = ['beginner', 'intermediate', 'advanced', 'unrated']
export const equipment = [
  'bodyweight',
  'dumbbell',
  'barbell',
  'kettlebell',
  'band',
  'cable',
  'machine',
  'pullup',
  'bench',
  'treadmill',
  'bike',
  'elliptical',
  'rower',
  'other',
]
export const partAxis = {
  chest: 'chest',
  back: 'back',
  shoulders: 'shoulders',
  arms: 'arms',
  forearms: 'arms',
  glutes: 'lower_body',
  quads: 'lower_body',
  hamstrings: 'lower_body',
  calves: 'lower_body',
  lower_body: 'lower_body',
  core: 'core',
}
const rows = [
  ['pushup', 'Push-up', '伏地挺身', 'chest', 'bodyweight'],
  ['incline', 'Incline push-up', '上斜伏地挺身', 'chest', 'bodyweight,bench'],
  ['press', 'Dumbbell bench press', '啞鈴臥推', 'chest', 'dumbbell,bench'],
  ['barpress', 'Barbell bench press', '槓鈴臥推', 'chest', 'barbell,bench'],
  ['fly', 'Cable fly', '滑輪夾胸', 'chest', 'cable'],
  ['row', 'Dumbbell row', '啞鈴划船', 'back', 'dumbbell,bench'],
  ['pullup', 'Pull-up', '引體向上', 'back', 'bodyweight,pullup'],
  ['pulldown', 'Lat pulldown', '滑輪下拉', 'back', 'machine'],
  ['bandrow', 'Band row', '彈力帶划船', 'back', 'band'],
  ['shoulderpress', 'Shoulder press', '啞鈴肩推', 'shoulders', 'dumbbell'],
  ['lateral', 'Lateral raise', '側平舉', 'shoulders', 'dumbbell'],
  ['pike', 'Pike push-up', '派克伏地挺身', 'shoulders', 'bodyweight'],
  ['curl', 'Biceps curl', '二頭彎舉', 'arms', 'dumbbell'],
  ['triceps', 'Triceps pushdown', '三頭下壓', 'arms', 'cable'],
  ['wristcurl', 'Wrist curl', '手腕彎舉', 'forearms', 'dumbbell'],
  ['squat', 'Bodyweight squat', '徒手深蹲', 'quads,glutes', 'bodyweight'],
  ['goblet', 'Goblet squat', '高腳杯深蹲', 'quads,glutes', 'kettlebell'],
  ['deadlift', 'Romanian deadlift', '羅馬尼亞硬舉', 'hamstrings,glutes', 'barbell'],
  ['lunge', 'Reverse lunge', '後弓箭步', 'quads,glutes', 'bodyweight'],
  ['calf', 'Calf raise', '站姿提踵', 'calves', 'bodyweight'],
  ['legpress', 'Leg press', '腿推', 'quads', 'machine'],
  ['plank', 'Plank', '棒式', 'core', 'bodyweight', 'strength', 'time'],
  ['deadbug', 'Dead bug', '死蟲式', 'core', 'bodyweight'],
  ['birddog', 'Bird dog', '鳥狗式', 'core', 'bodyweight'],
  ['mountain', 'Mountain climber', '登山式', 'chest,core', 'bodyweight'],
  ['walk', 'Treadmill walk', '跑步機健走', 'lower_body', 'treadmill', 'cardio', 'time'],
  ['cycling', 'Stationary cycling', '健身車', 'lower_body', 'bike', 'cardio', 'time'],
  ['rowing', 'Indoor rowing', '划船機', 'back,lower_body', 'rower', 'cardio', 'time'],
  ['stretch', 'Hip stretch', '髖部伸展', 'glutes', 'bodyweight', 'mobility', 'time'],
  ['wrist', 'Wrist mobility', '手腕活動', 'wrist', 'bodyweight', 'recovery', 'time'],
]
const originalExercises = rows.map(
  ([id, en, zh, primary, eq, type = 'strength', mode = 'reps'], i) => ({
    id,
    name: { en, 'zh-TW': zh },
    aliases: [en, zh],
    type,
    mode,
    difficulty: i % 4 === 0 ? 'intermediate' : 'beginner',
    primary: primary.split(','),
    secondary: [],
    joints: id.includes('wrist') ? ['wrist'] : [],
    equipment: eq.split(','),
    requiredEquipment: eq.split(','),
    media: {
      author: 'FORM',
      source: 'original SVG placeholder',
      license: 'project-owned',
      version: 1,
      reviewed: false,
    },
    steps: {
      en: [
        'Set up in a stable, comfortable starting position.',
        'Move slowly through a comfortable range; keep your trunk steady.',
        'Return with control. Stop if the movement causes pain.',
      ],
      'zh-TW': [
        '以穩定、舒適的姿勢就位。',
        '在舒適活動範圍內緩慢移動，保持軀幹穩定。',
        '控制回到起始位置；如有疼痛請停止。',
      ],
    },
  }),
)
export const exercises = [...originalExercises, ...guideExercises, ...datasetExercises]
const exercisesById = new Map(exercises.map((exercise) => [exercise.id, exercise]))
export const findExercise = (id) => exercisesById.get(id)
export const item = (id) => ({
  exerciseId: id,
  mode: findExercise(id).mode,
  target: findExercise(id).mode === 'time' ? 30 : 12,
  weight: 0,
})
export const templates = [
  {
    id: 'fullbody',
    name: { en: 'Everyday strength', 'zh-TW': '日常全身肌力' },
    description: {
      en: 'A little consistency. A stronger you.',
      'zh-TW': '從規律開始，累積你的力量。',
    },
    sets: 3,
    mode: 'circuit',
    prepare: 5,
    setRest: 30,
    transitionRest: 20,
    roundRest: 60,
    cooldown: 10,
    items: ['squat', 'pushup', 'row', 'plank'].map(item),
  },
  {
    id: 'circuit',
    name: { en: 'Move & reset', 'zh-TW': '循環動起來' },
    description: {
      en: 'A simple full-body circuit.',
      'zh-TW': '簡單的全身循環訓練。',
    },
    sets: 2,
    mode: 'circuit',
    prepare: 5,
    setRest: 15,
    transitionRest: 15,
    roundRest: 30,
    cooldown: 10,
    items: ['lunge', 'shoulderpress', 'deadbug'].map(item),
  },
  {
    id: 'tabata',
    tabata: true,
    name: { en: '4-minute intervals', 'zh-TW': '四分鐘間歇' },
    description: {
      en: 'An adjustable 20 / 10 timer template.',
      'zh-TW': '可調整的 20／10 計時模板。',
    },
    sets: 8,
    mode: 'circuit',
    prepare: 5,
    setRest: 10,
    transitionRest: 10,
    roundRest: 10,
    cooldown: 10,
    items: [{ exerciseId: 'squat', mode: 'time', target: 20, weight: 0 }],
  },
]
// Curated illustrative values, intentionally not represented as a verified TFDA dataset.
export const foods = [
  ['rice', 'Cooked rice', '熟白飯', 130, 2.7, 28, 0.3],
  ['egg', 'Boiled egg', '水煮蛋', 155, 13, 1.1, 11],
  ['chicken', 'Cooked chicken breast', '熟雞胸肉', 165, 31, 0, 3.6],
  ['banana', 'Banana', '香蕉', 89, 1.1, 23, 0.3],
  ['oats', 'Dry oats', '乾燕麥', 389, 17, 66, 7],
  ['milk', 'Whole milk', '全脂牛奶', 61, 3.2, 4.8, 3.3],
  ['tofu', 'Firm tofu', '板豆腐', 85, 8.5, 2, 5],
  ['broccoli', 'Cooked broccoli', '熟青花菜', 35, 2.4, 7, 0.4],
  ['salmon', 'Cooked salmon', '熟鮭魚', 206, 22, 0, 12],
  ['apple', 'Apple', '蘋果', 52, 0.3, 14, 0.2],
  ['yogurt', 'Plain yogurt', '原味優格', 61, 3.5, 4.7, 3.3],
  ['sweetpotato', 'Cooked sweet potato', '熟地瓜', 90, 2, 21, 0.2],
].map(([id, en, zh, kcal, protein, carbs, fat]) => ({
  id,
  name: { en, 'zh-TW': zh },
  kcal,
  protein,
  carbs,
  fat,
  source: 'illustrative-v1',
}))
