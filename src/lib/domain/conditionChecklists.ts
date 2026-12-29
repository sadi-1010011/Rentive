export type ChecklistItemStatus = 'ok' | 'damaged' | 'missing';

export interface ChecklistTemplateItem {
  id: string;
  label: string;
}

export interface ChecklistSnapshotItem {
  id: string;
  label: string;
  status: ChecklistItemStatus;
  note?: string;
}

export const CONDITION_PHOTO_MAX_PER_EVENT = 6;
export const CONDITION_TEMPLATE_MAX_ITEMS = 30;
export const CONDITION_TEMPLATE_MAX_LABEL_LENGTH = 80;
export const CONDITION_NOTE_MAX_LENGTH = 300;

const DEFAULT_TEMPLATES_BY_KEYWORD: Array<{ match: RegExp; items: ChecklistTemplateItem[] }> = [
  {
    match: /camera|cam\b|body|mirrorless|cinema|dslr/i,
    items: [
      { id: 'body', label: 'Camera body' },
      { id: 'lens', label: 'Lens & mount' },
      { id: 'battery', label: 'Battery' },
      { id: 'charger', label: 'Charger & cable' },
      { id: 'card', label: 'Memory card' },
      { id: 'bag', label: 'Carry bag / case' },
    ],
  },
  {
    match: /lens|optic|prime|zoom/i,
    items: [
      { id: 'front-glass', label: 'Front glass element' },
      { id: 'rear-glass', label: 'Rear glass & mount' },
      { id: 'caps', label: 'Front & rear caps' },
      { id: 'hood', label: 'Lens hood' },
      { id: 'ring', label: 'Focus / zoom rings' },
      { id: 'pouch', label: 'Case / pouch' },
    ],
  },
  {
    match: /gimbal|stabilizer|ronin|steadicam/i,
    items: [
      { id: 'motors', label: 'Arms & motors' },
      { id: 'plate', label: 'Quick-release plate' },
      { id: 'handle', label: 'Battery grip / handle' },
      { id: 'tripod-foot', label: 'Mini tripod foot' },
      { id: 'cables', label: 'Control cables' },
      { id: 'case', label: 'Hard case' },
    ],
  },
  {
    match: /light|led|strobe|flash|softbox|aputure/i,
    items: [
      { id: 'lamp', label: 'Light head & diffuser' },
      { id: 'power', label: 'Power adapter / cable' },
      { id: 'controller', label: 'Controller / ballast' },
      { id: 'modifier', label: 'Reflector / softbox' },
      { id: 'stand', label: 'Stand / clamp' },
      { id: 'bag', label: 'Carry bag' },
    ],
  },
  {
    match: /audio|mic|sound|recorder|boom|wireless/i,
    items: [
      { id: 'mic', label: 'Microphone body' },
      { id: 'windscreen', label: 'Windscreen / blimp' },
      { id: 'cable', label: 'XLR / audio cable' },
      { id: 'mount', label: 'Shock mount / clip' },
      { id: 'power', label: 'Batteries / charger' },
      { id: 'case', label: 'Case' },
    ],
  },
  {
    match: /drone|uav|mavic|fpv/i,
    items: [
      { id: 'airframe', label: 'Airframe & gimbal' },
      { id: 'props', label: 'Propellers (all intact)' },
      { id: 'controller', label: 'Remote controller' },
      { id: 'batteries', label: 'Flight batteries' },
      { id: 'charger', label: 'Charging hub' },
      { id: 'case', label: 'Carry case' },
    ],
  },
  {
    match: /tripod|stand|monopod|rig/i,
    items: [
      { id: 'legs', label: 'Legs & locks' },
      { id: 'head', label: 'Fluid head / pan bar' },
      { id: 'plate', label: 'Quick-release plate' },
      { id: 'spreader', label: 'Spreader / feet' },
      { id: 'bag', label: 'Carry bag' },
    ],
  },
];

export const DEFAULT_GENERIC_CHECKLIST: ChecklistTemplateItem[] = [
  { id: 'exterior', label: 'Exterior & body' },
  { id: 'power', label: 'Power / battery' },
  { id: 'cables', label: 'Cables & adapters' },
  { id: 'accessories', label: 'Included accessories' },
  { id: 'case', label: 'Bag / case' },
];

export function getDefaultChecklistForCategory(categoryName?: string | null): ChecklistTemplateItem[] {
  const name = (categoryName || '').trim();
  if (name) {
    for (const entry of DEFAULT_TEMPLATES_BY_KEYWORD) {
      if (entry.match.test(name)) {
        return entry.items.map((item) => ({ ...item }));
      }
    }
  }
  return DEFAULT_GENERIC_CHECKLIST.map((item) => ({ ...item }));
}

export function resolveChecklistTemplate(
  customTemplate?: ChecklistTemplateItem[] | null,
  categoryName?: string | null,
): ChecklistTemplateItem[] {
  if (Array.isArray(customTemplate) && customTemplate.length > 0) {
    const valid = customTemplate
      .filter((i) => i && i.id?.trim() && i.label?.trim())
      .map((i) => ({ id: i.id.trim(), label: i.label.trim() }));
    if (valid.length > 0) return valid;
  }
  return getDefaultChecklistForCategory(categoryName);
}

export function initChecklistSnapshot(
  template: ReadonlyArray<ChecklistTemplateItem>,
  existing?: ReadonlyArray<ChecklistSnapshotItem>,
): ChecklistSnapshotItem[] {
  if (existing && existing.length > 0) {
    return existing.map((item) => ({ ...item }));
  }
  return template.map((item) => ({
    id: item.id,
    label: item.label,
    status: 'ok' as const,
  }));
}

export function summarizeChecklistFlags(items: ReadonlyArray<ChecklistSnapshotItem>): {
  hasDamage: boolean;
  hasMissing: boolean;
  damagedCount: number;
  missingCount: number;
  okCount: number;
} {
  let damagedCount = 0;
  let missingCount = 0;
  let okCount = 0;
  for (const item of items) {
    if (item.status === 'damaged') damagedCount += 1;
    else if (item.status === 'missing') missingCount += 1;
    else okCount += 1;
  }
  return {
    hasDamage: damagedCount > 0,
    hasMissing: missingCount > 0,
    damagedCount,
    missingCount,
    okCount,
  };
}

export function slugifyChecklistItemId(label: string, existingIds: ReadonlySet<string>): string {
  const base =
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'item';
  if (!existingIds.has(base)) return base;
  let n = 2;
  while (existingIds.has(`${base}-${n}`)) {
    n += 1;
  }
  return `${base}-${n}`;
}
