import type { Field, Scenario } from '../core/types'

export const controls: Field[] = [
  {key: 'latitude', label: '场地纬度', type: 'number', unit: '°', min: -65, max: 65, step: 0.1},
  {key: 'day', label: '年内日序（1 月 1 日为 1）', type: 'number', min: 1, max: 365, step: 1},
  {key: 'start', label: '真太阳时开场', type: 'number', unit: '点', min: 5, max: 20, step: 0.25},
  {key: 'end', label: '真太阳时收场', type: 'number', unit: '点', min: 5, max: 20, step: 0.25},
  {key: 'minCover', label: '计入遮阴的最小覆盖率', type: 'number', unit: '%', min: 10, max: 100, step: 5},
  {key: 'required', label: '摊位达标的时段占比', type: 'number', unit: '%', min: 5, max: 100, step: 5},
]

export const scenarios: Scenario[] = [
  {name: '夏集午间', description: '以春末夏初的午间棚影核对值守桌和陈列摊。', values: {latitude: 30, day: 172, start: 10, end: 14, minCover: 60, required: 60}},
  {name: '偏晚开场', description: '秋日 14 至 18 点开场，棚影渐往东侧移动。', values: {latitude: 30, day: 275, start: 14, end: 18, minCover: 60, required: 60}},
  {name: '展示桌短时核对', description: '夏集只安排可连续暴露一小时的展示物，要求四分之三时段有阴影。', values: {latitude: 30, day: 172, start: 11, end: 13, minCover: 80, required: 75}},
]
