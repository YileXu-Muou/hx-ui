export type MenuIconName =
  | 'sales'
  | 'finance'
  | 'hr'
  | 'system'
  | 'ai'
  | 'treasury'
  | 'invoice'
  | 'bizfin'
  | 'payroll'
  | 'ledger'
  | 'calendar'
  | 'contract'
  | 'project'
  | 'workbench'
  | 'report'
  | 'folder'

const VALID_ICONS = new Set<MenuIconName>([
  'sales',
  'finance',
  'hr',
  'system',
  'ai',
  'treasury',
  'invoice',
  'bizfin',
  'payroll',
  'ledger',
  'calendar',
  'contract',
  'project',
  'workbench',
  'report',
  'folder',
])

export function resolveMenuIcon(_title: string, explicit?: string): MenuIconName {
  return VALID_ICONS.has(explicit as MenuIconName) ? explicit as MenuIconName : 'folder'
}
