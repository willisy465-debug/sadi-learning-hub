/** Canonical delivery modes for SADI Online. */

export const DELIVERY_MODES = [
  {
    value: 'ONLINE_SELF_PACED',
    label: 'Online Self-Paced Courses',
    /** Main catalogue branch — all topic categories sit under this mode */
    isMainBranch: true,
  },
  {
    value: 'INSTRUCTOR_LED_LIVE',
    label: 'Instructor-Led Live (Zoom/Teams)',
    isMainBranch: false,
  },
  {
    value: 'VIRTUAL_IN_HOUSE',
    label: 'Virtual In-House Training',
    isMainBranch: false,
  },
  {
    value: 'FACE_TO_FACE',
    label: 'Pretoria SADI Campus',
    isMainBranch: false,
  },
  {
    value: 'NAIROBI_SADI_CAMPUS',
    label: 'Nairobi SADI Campus',
    isMainBranch: false,
  },
  {
    value: 'BLENDED',
    label: 'Blended Online & Masterclass',
    isMainBranch: false,
  },
] as const;

export type DeliveryModeValue = (typeof DELIVERY_MODES)[number]['value'];

export const DEFAULT_DELIVERY_MODE: DeliveryModeValue = 'ONLINE_SELF_PACED';

/** Legacy aliases that belong under Online Self-Paced. */
export const ONLINE_SELF_PACED_METHODS = [
  'ONLINE_SELF_PACED',
  'SELF_PACED',
  'SELF_PACED_VIDEOS',
] as const;

export const CAMPUS_METHODS = ['FACE_TO_FACE', 'NAIROBI_SADI_CAMPUS'] as const;

export const LIVE_METHODS = [
  'FACE_TO_FACE',
  'NAIROBI_SADI_CAMPUS',
  'INSTRUCTOR_LED_LIVE',
] as const;

export function isOnlineSelfPaced(method?: string | null): boolean {
  return ONLINE_SELF_PACED_METHODS.includes(
    String(method || '') as (typeof ONLINE_SELF_PACED_METHODS)[number]
  );
}

export function matchesDeliveryFilter(courseMethod: string | null | undefined, selected: string): boolean {
  if (!selected) return true;
  const method = String(courseMethod || '');
  if (method === selected) return true;
  if (selected === 'ONLINE_SELF_PACED' && isOnlineSelfPaced(method)) return true;
  if (
    selected === 'FACE_TO_FACE' &&
    (method === 'FACE_TO_FACE' || method === 'NAIROBI_SADI_CAMPUS')
  ) {
    // exact campus filters should not collapse together — only exact match above
    return false;
  }
  return false;
}

export function formatDeliveryLabel(method?: string | null): string {
  const found = DELIVERY_MODES.find((d) => d.value === method);
  if (found) return found.label;
  return String(method || 'Online Self-Paced Courses').replace(/_/g, ' ');
}
