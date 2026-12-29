# Security Specification — Pharmacy Inventory RBAC

## 1. Data Invariants
- Only authenticated users with verified emails (`email_verified == true`) can create or modify Firestore documents.
- `newbarakathmedical@gmail.com` (verified) is bootstrapped as `admin`.
- Newly registered staff users in `/staffProfiles/{uid}` may only create their profile with `role == 'staff'` (unless bootstrapped admin) and cannot modify their own `role`.
- `/staffProfiles/{uid}` contains PII (`email`); `get` and `list` are strictly restricted to owner (`uid == request.auth.uid`) or `isAdmin()`.
- `/inventoryBatches/{batchId}` requires `isStaffMember()` for reads/writes; `create` and `delete` require `isPharmacistOrAdmin()`; `staff` (technicians) can only update `quantity`, `reorderStatus` (to `flagged`), `updatedBy`, and `updatedAt`.
- `/inventoryLogs/{logId}` are append-only immutable records tied to an existing `inventoryBatches/{batchId}` document (`exists()` check on create).
- All timestamps (`createdAt`, `updatedAt`, `seededAt`) must equal `request.time`.

## 2. Dirty Dozen Adversarial Payloads
1. **Self-Assigned Admin**: Non-admin creates `/staffProfiles/{uid}` with `role: "admin"`. Expected: `PERMISSION_DENIED`.
2. **Role Escalation Update**: Staff user updates their own `/staffProfiles/{uid}` setting `role: "pharmacist"`. Expected: `PERMISSION_DENIED`.
3. **Spoofed Email Admin**: Attacker with `email: "newbarakathmedical@gmail.com"` and `email_verified: false`. Expected: `PERMISSION_DENIED`.
4. **Shadow Field Injection**: Valid batch payload with extra ghost field `isVerified: true`. Expected: `PERMISSION_DENIED`.
5. **Cross-User Profile PII Read**: Non-admin staff attempts `get(/staffProfiles/otherUid)`. Expected: `PERMISSION_DENIED`.
6. **Technician Threshold Tamper**: `staff` role updates `reorderThreshold` on `/inventoryBatches/{id}`. Expected: `PERMISSION_DENIED`.
7. **Technician Delete Attempt**: `staff` role calls `delete` on `/inventoryBatches/{id}`. Expected: `PERMISSION_DENIED`.
8. **Orphaned Audit Log**: Create `/inventoryLogs/{id}` referencing nonexistent `batchId: "ghost-batch"`. Expected: `PERMISSION_DENIED`.
9. **Audit Log Mutation**: Any role attempts `update` or `delete` on `/inventoryLogs/{id}`. Expected: `PERMISSION_DENIED`.
10. **Forged Actor UID**: Pharmacist creates log with `actorUid: "another-user"`. Expected: `PERMISSION_DENIED`.
11. **Backdated Timestamp**: Batch created with client `createdAt` instead of `request.time`. Expected: `PERMISSION_DENIED`.
12. **Poisoned ID / 1MB String**: Create batch with 500-char ID or 5000-char `medicineName`. Expected: `PERMISSION_DENIED`.
