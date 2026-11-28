// Adversarial security verification cases corresponding to security_spec.md
export const DIRTY_DOZEN_CASES = [
  { name: 'Unauthenticated read on /users/uid123', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-user read on /users/otherUid', expected: 'PERMISSION_DENIED' },
  { name: 'Identity spoofing create id != auth.uid', expected: 'PERMISSION_DENIED' },
  { name: 'Shadow field role=admin injection', expected: 'PERMISSION_DENIED' },
  { name: 'Oversized fullName > 120 chars', expected: 'PERMISSION_DENIED' },
  { name: 'Invalid userId path characters', expected: 'PERMISSION_DENIED' },
  { name: 'Forged createdAt != request.time', expected: 'PERMISSION_DENIED' },
  { name: 'Mutating immutable provider on update', expected: 'PERMISSION_DENIED' },
  { name: 'Collection list query on /users', expected: 'PERMISSION_DENIED' },
  { name: 'Disallowed provider value', expected: 'PERMISSION_DENIED' },
  { name: 'Orphaned healthProfile without parent /users/{uid}', expected: 'PERMISSION_DENIED' },
  { name: 'Out-of-bounds healthProfile age < 0 or heightCm > 300', expected: 'PERMISSION_DENIED' },
] as const;
