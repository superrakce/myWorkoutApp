import foods from './china-food-composition.json'

export const foodSourceId = 'china-food-composition-v6'
export const foodSourceUrl = 'https://github.com/Sanotsu/china-food-composition-data/tree/d15675c27582748307023b7ee7aca2a63fc52756'

const foodsById = new Map(foods.map((food) => [food.id, food]))
const normalize = (value) => value.normalize('NFKC').toLowerCase().trim()
const searchIndex = foods.map((food) => ({
  food,
  text: normalize([food.code, ...Object.values(food.name), food.category].join(' ')),
}))

export const findFood = (id) => foodsById.get(id)

export function searchFoods(input) {
  const terms = normalize(input).split(/\s+/)
  return searchIndex
    .filter(({ text }) => terms.every((term) => text.includes(term)))
    .map(({ food }) => food)
}
