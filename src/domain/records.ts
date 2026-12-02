import type { Field, Item } from '../core/types'

export const fields: Field[] = [
  {key: 'kind', label: '布置对象', type: 'select', options: ['棚面', '摊位']},
  {key: 'east', label: '左下角东向坐标', type: 'number', unit: '米', min: -100, max: 100, step: 0.1},
  {key: 'north', label: '左下角北向坐标', type: 'number', unit: '米', min: -100, max: 100, step: 0.1},
  {key: 'width', label: '东西向宽', type: 'number', unit: '米', min: 0.5, max: 30, step: 0.1},
  {key: 'depth', label: '南北向深', type: 'number', unit: '米', min: 0.5, max: 30, step: 0.1},
  {key: 'height', label: '棚面或桌面距地', type: 'number', unit: '米', min: 0, max: 10, step: 0.1},
]

export const seedRecords: Item[] = [
  {id: 'C01', name: '风车廊顶篷', group: '临时篷面', values: {kind: '棚面', east: 0, north: 0, width: 6, depth: 4, height: 3}, note: '现场原点在篷面西南角投影。'},
  {id: 'C02', name: '河柳口辅篷', group: '临时篷面', values: {kind: '棚面', east: 7, north: 1, width: 4, depth: 3, height: 3}, note: '下午给辅篷外侧留出 1 米通行带。'},
  {id: 'T01', name: '入口导览桌', group: '基础服务', values: {kind: '摊位', east: 0, north: 2, width: 1.8, depth: 1.4, height: 0.8}, note: '有人值守，优先核对午间覆盖。'},
  {id: 'T02', name: '手工织带箱', group: '手作陈列', values: {kind: '摊位', east: 2.4, north: 2, width: 2.1, depth: 1.2, height: 0.9}, note: '沿风车廊内缘摆放。'},
  {id: 'T03', name: '干花标本桌', group: '手作陈列', values: {kind: '摊位', east: 4.7, north: 1.2, width: 2, depth: 1.6, height: 0.8}, note: '表面颜色在强光下变浅。'},
  {id: 'T04', name: '河风故事角', group: '公共活动', values: {kind: '摊位', east: 8, north: 3, width: 2.2, depth: 1.6, height: 0.7}, note: '坐垫和书箱一起占地。'},
  {id: 'T05', name: '公交方向牌台', group: '基础服务', values: {kind: '摊位', east: 10, north: 4.3, width: 1.8, depth: 0.8, height: 1.2}, note: '不可压住东向出口线。'},
  {id: 'T06', name: '旧纸折叠坡台', group: '手作陈列', values: {kind: '摊位', east: 5.8, north: 5.2, width: 2, depth: 1, height: 0.9}, note: '预留一处洽谈站位。'},
]
