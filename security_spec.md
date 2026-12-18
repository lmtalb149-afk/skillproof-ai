# Security Specification (Phase 0 — Payload-First TDD)

## 1. Data Invariants
1. **Identity & PII Isolation**: `users/{userId}` holds user `email` (PII) and is strictly readable and writable only by `request.auth.uid == userId` with a verified email. Public talent discovery uses `talent_profiles/{userId}` which stores zero PII (`uid`, `name`, `role`, `headline`, `skills`, `verifiedSkills`, `updatedAt`).
2. **Role Integrity**: `users/{userId}.role` can only be `'job_seeker'` or `'employer'` at creation time and is immutable thereafter (`incoming().role == existing().role`).
3. **Employer Ownership on Jobs**: Only a verified user whose `users/{uid}.role == 'employer'` can create a job in `jobs/{jobId}`, and `employerId` must equal `request.auth.uid`.
4. **Application Relational Integrity**: A job application in `applications/{applicationId}` can only be created for an existing `open` job, with `applicantId == request.auth.uid`, `employerId == job.employerId`, and `status == 'pending'`.
5. **Terminal State Locking on Applications**: Once an application status reaches `'accepted'` or `'rejected'`, no further updates are permitted.
6. **Immutable Assessments**: `assessments/{assessmentId}` records are append-only by the owning user (`userId == request.auth.uid`) and cannot be edited after creation.
7. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must equal `request.time`, and `createdAt` is immutable on updates.

## 2. Dirty Dozen Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Shadow Admin Role Escalation**: `POST /users/{uid}` with `role: "admin"`.
2. **Post-Creation Role Escalation**: `PATCH /users/{uid}` changing `role` from `"job_seeker"` to `"employer"`.
3. **PII Snooping**: `GET /users/{otherUid}` by an authenticated non-owner.
4. **Ghost Field Injection on User Update**: `PATCH /users/{uid}` with `{ isSuperAdmin: true }`.
5. **Job Creation by Job Seeker**: `POST /jobs/{jobId}` when caller's `users/{uid}.role == "job_seeker"`.
6. **Job Spoofing Employer ID**: `POST /jobs/{jobId}` with `employerId != request.auth.uid`.
7. **Oversized Job ID / Resource Poisoning**: `POST /jobs/{150-char-invalid-id!}` violating `isValidId()`.
8. **Orphaned Application**: `POST /applications/{appId}` referencing a non-existent `jobId`.
9. **Application Status Shortcutting**: `POST /applications/{appId}` created with `status: "accepted"`.
10. **Applicant Self-Accepting**: `PATCH /applications/{appId}` by `applicantId` changing `status` to `"accepted"`.
11. **Terminal State Mutation**: `PATCH /applications/{appId}` updating `status` after it is already `"accepted"` or `"rejected"`.
12. **Client Timestamp Forgery**: `POST /assessments/{id}` with a backdated client `createdAt` (`!= request.time`).
