/**
 * Security Rules Verification Specification for AutoPulse AI
 * Documents expected ALLOW / DENY behavior for the Dirty Dozen payloads.
 */
export interface SecurityTestCase {
  name: string;
  collection: 'users' | 'vehicles' | 'diagnosticScans' | 'maintenanceTasks';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'ALLOW' | 'DENY';
  reason: string;
}

export const DIRTY_DOZEN_TEST_CASES: SecurityTestCase[] = [
  {
    name: 'Shadow field injection on vehicle create',
    collection: 'vehicles',
    operation: 'create',
    expected: 'DENY',
    reason: 'Extra keys rejected by keys().hasOnly(...)'
  },
  {
    name: 'Owner spoofing on vehicle create',
    collection: 'vehicles',
    operation: 'create',
    expected: 'DENY',
    reason: 'ownerId must match request.auth.uid'
  },
  {
    name: 'Unverified email write',
    collection: 'vehicles',
    operation: 'create',
    expected: 'DENY',
    reason: 'request.auth.token.email_verified == true required'
  },
  {
    name: 'Oversized or malformed document ID',
    collection: 'vehicles',
    operation: 'create',
    expected: 'DENY',
    reason: 'isValidId enforces <=128 chars and ^[a-zA-Z0-9_-]+$'
  },
  {
    name: 'Orphaned diagnostic scan referencing non-existent vehicle',
    collection: 'diagnosticScans',
    operation: 'create',
    expected: 'DENY',
    reason: 'Parent vehicle existence and ownership checked via get()'
  },
  {
    name: 'Cross-tenant scan referencing another user vehicle',
    collection: 'diagnosticScans',
    operation: 'create',
    expected: 'DENY',
    reason: 'Parent vehicle ownerId must equal request.auth.uid'
  },
  {
    name: 'Client-forged createdAt timestamp',
    collection: 'vehicles',
    operation: 'create',
    expected: 'DENY',
    reason: 'createdAt == request.time required'
  },
  {
    name: 'Tampering with immutable ownerId during update',
    collection: 'vehicles',
    operation: 'update',
    expected: 'DENY',
    reason: 'affectedKeys().hasOnly(...) blocks ownerId and createdAt mutations'
  },
  {
    name: 'Reverting completed maintenance task',
    collection: 'maintenanceTasks',
    operation: 'update',
    expected: 'DENY',
    reason: 'Terminal state lock forbids updates when existing().status == completed'
  },
  {
    name: 'Reading another user PII profile',
    collection: 'users',
    operation: 'get',
    expected: 'DENY',
    reason: 'isOwner(userId) enforces strict user isolation'
  },
  {
    name: 'Unscoped list query on vehicles',
    collection: 'vehicles',
    operation: 'list',
    expected: 'DENY',
    reason: 'allow list requires resource.data.ownerId == request.auth.uid'
  },
  {
    name: 'Array size exhaustion on dtcCodes',
    collection: 'diagnosticScans',
    operation: 'create',
    expected: 'DENY',
    reason: 'dtcCodes.size() <= 10 enforced in isValidDiagnosticScan()'
  }
];
