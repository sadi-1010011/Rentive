import { HttpError } from './httpError';

export const CONDITION_EVENT_TYPES = ['handover', 'return'] as const;
export type ConditionEventType = (typeof CONDITION_EVENT_TYPES)[number];

export const CHECKLIST_ITEM_STATUSES = ['ok', 'damaged', 'missing'] as const;
export type ChecklistItemStatus = (typeof CHECKLIST_ITEM_STATUSES)[number];

export const CONDITION_PHOTO_BUCKET = 'condition-photos' as const;
export const CONDITION_PHOTO_MAX_PER_EVENT = 6;
export const CONDITION_PHOTO_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
export const CONDITION_SIGNED_URL_TTL_SECONDS = 60 * 5; // 5-minute expiring signed URL
export const CONDITION_TEMPLATE_MAX_ITEMS = 30;
export const CONDITION_TEMPLATE_MAX_LABEL_LENGTH = 80;
export const CONDITION_TEMPLATE_MAX_ID_LENGTH = 64;
export const CONDITION_NOTE_MAX_LENGTH = 300;
export const CONDITION_CAPTION_MAX_LENGTH = 160;
export const CONDITION_EVENT_NOTES_MAX_LENGTH = 1000;

export const CONDITION_PHOTO_ALLOWED_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const CONDITION_MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const CONDITION_PATH_EXT_REGEX = /\.(jpe?g|png|webp)$/i;
const TEMPLATE_ID_REGEX = /^[a-z0-9][a-z0-9_-]*$/i;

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
  customTemplate: unknown,
  categoryName?: string | null,
): ChecklistTemplateItem[] {
  if (Array.isArray(customTemplate) && customTemplate.length > 0) {
    const valid: ChecklistTemplateItem[] = [];
    for (const raw of customTemplate) {
      if (
        raw &&
        typeof raw === 'object' &&
        typeof (raw as { id?: unknown }).id === 'string' &&
        typeof (raw as { label?: unknown }).label === 'string'
      ) {
        const id = (raw as { id: string }).id.trim();
        const label = (raw as { label: string }).label.trim();
        if (id && label) valid.push({ id, label });
      }
    }
    if (valid.length > 0) return valid;
  }
  return getDefaultChecklistForCategory(categoryName);
}

/**
 * Validates shop-edited category checklist template:
 * max 30 items, trimmed non-empty label <= 80 chars, unique valid IDs <= 64 chars.
 */
export function validateChecklistTemplate(input: unknown): ChecklistTemplateItem[] | null {
  if (input === null || input === undefined) return null;
  if (!Array.isArray(input)) {
    throw new HttpError(400, 'checklist_template must be an array of { id, label } items.');
  }
  if (input.length === 0) return null;
  if (input.length > CONDITION_TEMPLATE_MAX_ITEMS) {
    throw new HttpError(
      400,
      `Checklist template cannot exceed ${CONDITION_TEMPLATE_MAX_ITEMS} items.`,
    );
  }

  const seenIds = new Set<string>();
  const normalized: ChecklistTemplateItem[] = [];

  for (let i = 0; i < input.length; i += 1) {
    const raw = input[i];
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new HttpError(400, `Checklist item #${i + 1} must be an object with id and label.`);
    }
    const rawId = (raw as { id?: unknown }).id;
    const rawLabel = (raw as { label?: unknown }).label;

    if (typeof rawLabel !== 'string' || !rawLabel.trim()) {
      throw new HttpError(400, `Checklist item #${i + 1} requires a non-empty label.`);
    }
    const label = rawLabel.trim();
    if (label.length > CONDITION_TEMPLATE_MAX_LABEL_LENGTH) {
      throw new HttpError(
        400,
        `Checklist item "${label.slice(0, 24)}…" exceeds ${CONDITION_TEMPLATE_MAX_LABEL_LENGTH} characters.`,
      );
    }

    if (typeof rawId !== 'string' || !rawId.trim()) {
      throw new HttpError(400, `Checklist item #${i + 1} requires a non-empty id.`);
    }
    const id = rawId.trim();
    if (id.length > CONDITION_TEMPLATE_MAX_ID_LENGTH || !TEMPLATE_ID_REGEX.test(id)) {
      throw new HttpError(
        400,
        `Checklist item id "${id}" must be alphanumeric (dashes/underscores allowed) and up to ${CONDITION_TEMPLATE_MAX_ID_LENGTH} characters.`,
      );
    }

    const lowered = id.toLowerCase();
    if (seenIds.has(lowered)) {
      throw new HttpError(400, `Duplicate checklist item id "${id}". IDs must be unique.`);
    }
    seenIds.add(lowered);
    normalized.push({ id, label });
  }

  return normalized;
}

/**
 * Validates checklist snapshot submitted at handover or return.
 */
export function validateChecklistSnapshot(input: unknown): ChecklistSnapshotItem[] {
  if (input === undefined || input === null) return [];
  if (!Array.isArray(input)) {
    throw new HttpError(400, 'checklist_snapshot must be an array.');
  }
  if (input.length > CONDITION_TEMPLATE_MAX_ITEMS) {
    throw new HttpError(
      400,
      `Checklist snapshot cannot exceed ${CONDITION_TEMPLATE_MAX_ITEMS} items.`,
    );
  }

  const seenIds = new Set<string>();
  const normalized: ChecklistSnapshotItem[] = [];

  for (let i = 0; i < input.length; i += 1) {
    const raw = input[i];
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new HttpError(400, `Checklist entry #${i + 1} must be an object.`);
    }
    const rawId = (raw as { id?: unknown }).id;
    const rawLabel = (raw as { label?: unknown }).label;
    const rawStatus = (raw as { status?: unknown }).status;
    const rawNote = (raw as { note?: unknown }).note;

    if (typeof rawId !== 'string' || !rawId.trim() || rawId.trim().length > CONDITION_TEMPLATE_MAX_ID_LENGTH) {
      throw new HttpError(400, `Checklist entry #${i + 1} requires a valid id.`);
    }
    const id = rawId.trim();
    if (!TEMPLATE_ID_REGEX.test(id)) {
      throw new HttpError(400, `Checklist entry id "${id}" contains invalid characters.`);
    }
    const lowered = id.toLowerCase();
    if (seenIds.has(lowered)) {
      throw new HttpError(400, `Duplicate checklist entry id "${id}".`);
    }
    seenIds.add(lowered);

    if (typeof rawLabel !== 'string' || !rawLabel.trim() || rawLabel.trim().length > CONDITION_TEMPLATE_MAX_LABEL_LENGTH) {
      throw new HttpError(400, `Checklist entry #${i + 1} requires a label (max ${CONDITION_TEMPLATE_MAX_LABEL_LENGTH} chars).`);
    }
    if (
      typeof rawStatus !== 'string' ||
      !(CHECKLIST_ITEM_STATUSES as readonly string[]).includes(rawStatus)
    ) {
      throw new HttpError(400, `Checklist entry "${rawLabel.trim()}" status must be ok, damaged, or missing.`);
    }

    let note: string | undefined;
    if (rawNote !== undefined && rawNote !== null && rawNote !== '') {
      if (typeof rawNote !== 'string') {
        throw new HttpError(400, `Checklist note for "${rawLabel.trim()}" must be text.`);
      }
      const trimmedNote = rawNote.trim();
      if (trimmedNote.length > CONDITION_NOTE_MAX_LENGTH) {
        throw new HttpError(
          400,
          `Checklist note for "${rawLabel.trim()}" exceeds ${CONDITION_NOTE_MAX_LENGTH} characters.`,
        );
      }
      if (trimmedNote) note = trimmedNote;
    }

    normalized.push({
      id,
      label: rawLabel.trim(),
      status: rawStatus as ChecklistItemStatus,
      ...(note ? { note } : {}),
    });
  }

  return normalized;
}

export function buildConditionPhotoPath(
  tenantId: string,
  bookingId: string,
  eventType: ConditionEventType,
  photoId: string,
  mimeType: string,
): string {
  const ext = CONDITION_MIME_TO_EXT[mimeType.toLowerCase()];
  if (!ext) {
    throw new HttpError(400, 'Only JPEG, PNG, or WebP images are supported for condition photos.');
  }
  return `${tenantId}/${bookingId}/${eventType}/${photoId}.${ext}`;
}

export function isTenantOwnedConditionPhotoPath(storagePath: string, tenantId: string): boolean {
  const trimmed = storagePath.trim();
  if (!trimmed) return false;
  if (/^(https?|data|javascript|file|blob):/i.test(trimmed) || trimmed.includes('://')) {
    return false;
  }
  if (trimmed.includes('..') || trimmed.includes('\\') || trimmed.includes('?') || trimmed.includes('#')) {
    return false;
  }
  if (!trimmed.startsWith(`${tenantId}/`)) return false;
  return CONDITION_PATH_EXT_REGEX.test(trimmed);
}

export function summarizeChecklistFlags(items: ReadonlyArray<ChecklistSnapshotItem>): {
  hasDamage: boolean;
  hasMissing: boolean;
  damagedLabels: string[];
  missingLabels: string[];
} {
  const damagedLabels: string[] = [];
  const missingLabels: string[] = [];
  for (const item of items) {
    if (item.status === 'damaged') damagedLabels.push(item.note ? `${item.label} (${item.note})` : item.label);
    if (item.status === 'missing') missingLabels.push(item.note ? `${item.label} (${item.note})` : item.label);
  }
  return {
    hasDamage: damagedLabels.length > 0,
    hasMissing: missingLabels.length > 0,
    damagedLabels,
    missingLabels,
  };
}
