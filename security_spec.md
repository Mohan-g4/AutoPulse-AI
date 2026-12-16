# Security Specification — AutoPulse AI

## 1. Data Invariants
1. **User Isolation**: A `users/{userId}` document is strictly private (contains PII `email`) and may only be read, created, or updated by the verified user whose `request.auth.uid == userId`. Listing `/users` is forbidden.
2. **Vehicle Ownership**: Every `vehicles/{vehicleId}` document must have `ownerId == request.auth.uid` on creation, and `ownerId` and `createdAt` are immutable thereafter.
3. **Referential Integrity for Telemetry & Maintenance**: Every `diagnosticScans/{scanId}` and `maintenanceTasks/{taskId}` must reference an existing `vehicles/{vehicleId}` whose `ownerId == request.auth.uid`.
4. **Immutable Audit Trail for Diagnostic Scans**: Once a `diagnosticScans/{scanId}` record is created, its telemetry and prediction snapshot cannot be modified (only read or deleted by its owner).
5. **Terminal State Locking for Maintenance Tasks**: Once a `maintenanceTasks/{taskId}` reaches `status == 'completed'`, it cannot be updated back to `scheduled` or `in_progress`.
6. **Strict Server Time & Size Caps**: All `createdAt` and `updatedAt` timestamps must equal `request.time`. All string and array fields enforce strict upper bounds and `^[a-zA-Z0-9_\-]+$` ID checks.

## 2. Dirty Dozen Adversarial Payloads
1. **Shadow Field Injection on Vehicle Create**: `{ ..., isAdmin: true }` -> Rejected by `keys().hasOnly(...)`.
2. **Owner Spoofing on Vehicle Create**: `{ ownerId: "victim_uid", ... }` -> Rejected by `data.ownerId == request.auth.uid`.
3. **Unverified Email Write**: Token with `email_verified: false` -> Rejected by `isVerifiedUser()`.
4. **Oversized ID Poisoning**: Document ID of 500 characters or containing `/` or `$` -> Rejected by `isValidId()`.
5. **Orphaned Diagnostic Scan**: `vehicleId: "non_existent_car"` -> Rejected by `get(...)` parent ownership check.
6. **Cross-Tenant Scan Creation**: `vehicleId` belonging to another user -> Rejected by `get(...).data.ownerId == request.auth.uid`.
7. **Timestamp Forgery**: `createdAt` set to past/future client timestamp -> Rejected by `createdAt == request.time`.
8. **Immutable Field Tampering**: Updating `vehicle.ownerId` or `vehicle.createdAt` -> Rejected by `affectedKeys().hasOnly(...)` and equality check.
9. **Terminal State Reversal**: Updating `maintenanceTask` when `existing().status == 'completed'` -> Rejected by terminal lock.
10. **PII Blanket Read**: Authenticated user A reading `/users/user_B` -> Rejected by `isOwner(userId)`.
11. **Unscoped List Query**: Client querying `vehicles` without `where('ownerId', '==', uid)` -> Rejected by `allow list: if isVerifiedUser() && resource.data.ownerId == request.auth.uid`.
12. **Array Exhaustion**: `dtcCodes` array with 50 items or oversized `aiSummary` (>2000 chars) -> Rejected by `.size()` bounds.
