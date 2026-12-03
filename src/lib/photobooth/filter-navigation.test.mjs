import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  FILTERS,
  ORIGINAL_FILTER_ID,
  getAdjacentFilterId,
} from './filters.ts'

test('dock Next and Previous move between Original and individual filters', () => {
  assert.equal(getAdjacentFilterId(ORIGINAL_FILTER_ID, 1), FILTERS[0].id)
  assert.equal(getAdjacentFilterId(ORIGINAL_FILTER_ID, -1), FILTERS[FILTERS.length - 1].id)
})

test('dock navigation visits every preset once before wrapping to Original', () => {
  let currentFilterId = ORIGINAL_FILTER_ID
  const visited = []

  for (let index = 0; index <= FILTERS.length; index += 1) {
    currentFilterId = getAdjacentFilterId(currentFilterId, 1)
    visited.push(currentFilterId)
  }

  assert.deepEqual(visited, [...FILTERS.map((filter) => filter.id), ORIGINAL_FILTER_ID])
  assert.equal(new Set(visited).size, FILTERS.length + 1)
})

test('unknown selected IDs recover to the first or last actual look', () => {
  assert.equal(getAdjacentFilterId('unsupported-saved-effect', 1), FILTERS[0].id)
  assert.equal(getAdjacentFilterId('unsupported-saved-effect', -1), FILTERS[FILTERS.length - 1].id)
})
