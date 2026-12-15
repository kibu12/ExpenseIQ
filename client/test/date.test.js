import assert from 'node:assert/strict'
import test from 'node:test'
import { toDateInput, toLocalMonthBounds } from '../src/utils/date.js'

test('creates local month bounds including the last millisecond of leap February', () => {
  const bounds = toLocalMonthBounds(2024, 2)
  const start = new Date(bounds.startDate)
  const end = new Date(bounds.endDate)

  assert.deepEqual(
    [start.getFullYear(), start.getMonth(), start.getDate(), start.getHours()],
    [2024, 1, 1, 0],
  )
  assert.deepEqual(
    [end.getFullYear(), end.getMonth(), end.getDate(), end.getHours(), end.getMinutes(), end.getSeconds(), end.getMilliseconds()],
    [2024, 1, 29, 23, 59, 59, 999],
  )
})

test('formats a date for a native date input in local time', () => {
  assert.equal(toDateInput(new Date(2026, 2, 10, 12)), '2026-03-10')
})
