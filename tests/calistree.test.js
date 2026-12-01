import { expect, it } from 'vitest'
import { calistreeCatalog } from '../src/data/calistree.js'

it('keeps public Calistree plans, routines and exercise references navigable', () => {
  const { plans, routines, exercises } = calistreeCatalog
  const routinePaths = new Set(routines.map(({ path }) => path))
  const exercisePaths = new Set(exercises.map(({ path }) => path))
  expect(plans.length).toBeGreaterThan(30)
  expect(routines.length).toBeGreaterThan(150)
  expect(exercises.length).toBeGreaterThan(1900)
  expect(routinePaths.size).toBe(routines.length)
  expect(exercisePaths.size).toBe(exercises.length)
  for (const plan of plans) {
    expect(plan.weeks).toBeGreaterThan(0)
    expect(plan.perWeek).toBeGreaterThan(0)
    expect(plan.routines.length).toBeGreaterThan(0)
    expect(plan.routines.every((path) => routinePaths.has(path))).toBe(true)
  }
  for (const routine of routines) {
    expect(routine.minutes).toBeGreaterThan(0)
    expect(routine.exercises.length).toBeGreaterThan(0)
    expect(routine.exercises.every((path) => exercisePaths.has(path))).toBe(true)
  }
  expect(exercises.find(({ path }) => path.endsWith('high-knees-e002'))).toMatchObject({
    zh: '高抬膝',
    steps: expect.arrayContaining([expect.any(String)]),
  })
})
