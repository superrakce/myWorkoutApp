import { exercises as nativeExercises } from './catalog.js'
import plans from './calistree-plans.json'
import routines from './calistree-routines.json'
import exercisesA from './calistree-exercises-a.json'
import exercisesB from './calistree-exercises-b.json'

const translatedPlans = {
  '04db258e': '居家入門｜彈力帶、伏地挺身架與跳繩',
  '0b28c3cf': '推拉腿｜混合訓練入門',
  '0f40d95a': '鋼鐵雙腿',
  '179ac282': '徒手上肢／下肢分化',
  '1cd314e2': '上肢／下肢四日分化',
  '304d73a7': '健身房器械全身訓練｜入門',
  '3619db49': '徒手肌力訓練',
  '387327e5': '上肢／下肢技巧與肌力｜中階',
  '3cea3a95': '彈力帶與徒手全身訓練｜入門',
  '3fdcec82': '自行車騎士的耐力與肌力',
  '4885de9c': '阿諾六日分化',
  '4a88967d': '徒手訓練｜入門',
  '5b606def': '倒立進階計畫',
  '6398ec2f': '健身房器械六日分化',
  '650de389': '推拉腿分化｜進階',
  '70b9a736': '單槓全身訓練｜入門',
  '8dcf91b2': '第一下伏地挺身與引體向上',
  '91fa57a2': '啞鈴推拉腿｜入門',
  '9691d88d': '推拉腿與上下肢五日分化',
  'a0fc676a': '推拉腿分化｜中階',
  'ac440799': '每週六天綜合訓練｜中階',
  'b3bab4bf': '徒手推拉腿｜入門',
  'b74c7784': '推薦訓練課表',
  'c0f168ba': '槓鈴全身訓練｜入門',
  'c979067e': '忙碌日程的全身訓練 ABC',
  'd53c4a20': '健身房器械上下肢四日分化｜入門',
  'd7ef9411': '從零開始跑 5 公里',
  'e15712c0': '跑者肌力與耐力',
  'e47ba4fc': '鐵人三項肌力訓練',
  'f1a4968f': '游泳者肌力與耐力',
  'f1ab9ffb': '每日短時活動',
  'f4e7310e': '壺鈴與徒手全身訓練｜入門',
  'fdb21463': '啞鈴全身訓練｜入門',
  'fe159d07': '徒手推拉腿與上下肢訓練｜中階',
}

const exerciseKey = (name) => name.toLowerCase().replace(/[^a-z0-9]/g, '')
const translatedExercises = new Map([
  ...nativeExercises.slice().reverse()
    .filter(({ name }) => name.en !== name['zh-TW'])
    .map(({ name }) => [exerciseKey(name.en), name['zh-TW']]),
  ['highknees', '高抬膝'],
  ['buttkicks', '踢臀跑'],
  ['jumpingjack', '開合跳'],
  ['handstand', '倒立'],
  ['jumpropebasicskip', '基本跳繩'],
  ['jumpropesidetoside', '左右跳繩'],
  ['forwardlunge', '前弓箭步'],
  ['glutebridge', '臀橋'],
])

export const calistreeCatalog = {
  plans: plans.map((plan) => ({ ...plan, zh: translatedPlans[plan.path.split('_').at(-1).slice(0, 8)] })),
  routines,
  exercises: [...exercisesA, ...exercisesB].map((exercise) => ({
    ...exercise,
    zh: translatedExercises.get(exerciseKey(exercise.name)),
  })),
}

export const calistreeSource = 'https://calistree.app'
