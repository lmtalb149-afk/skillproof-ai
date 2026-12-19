import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithEmailPassword,
  signUpWithEmailPassword,
  updateCurrentAccountPassword,
} from '../firebase';
import {
  AdminAccount,
  ApplicationStatus,
  AssessmentResult,
  ContactMessage,
  EmployerRating,
  JobApplication,
  JobPosting,
  PlatformSettings,
  PortfolioItem,
  PublicCertificate,
  TalentProfile,
  UsernameLookup,
  UserProfile,
  UserRole,
  UserStatus,
  WorkMode,
  WorkRequest,
  WorkRequestType,
  YemeniWalletKey,
} from '../types';

function sanitizeString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

/**
 * Converts raw Firebase / FirestoreErrorInfo JSON errors into clear Arabic or English user messages.
 */
export function formatFirestoreUserError(error: unknown, lang: 'ar' | 'en' = 'ar'): string {
  const raw = error instanceof Error ? error.message : String(error || '');
  let innerMsg = raw;
  let targetPath = '';

  if (raw.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string; path?: string };
      if (parsed?.error) innerMsg = String(parsed.error);
      if (parsed?.path) targetPath = String(parsed.path);
    } catch {
      // Keep raw message if JSON parsing fails
    }
  }

  const lower = innerMsg.toLowerCase();
  if (lower.includes('missing or insufficient permissions') || lower.includes('permission-denied')) {
    if (targetPath.startsWith('users/')) {
      return lang === 'ar'
        ? 'تعذر حفظ التعديل في حسابك بسبب صلاحيات قاعدة البيانات (Firestore Rules). تأكد من تسجيل الدخول بحسابك الصحيح ثم أعد المحاولة، أو انشر قواعد firestore.rules المحدّثة من لوحة Firebase.'
        : 'Could not save changes to your account due to Firestore security rules. Please make sure you are signed in to your own account and that the latest firestore.rules are published.';
    }
    return lang === 'ar'
      ? 'ليس لديك صلاحية تنفيذ هذا الإجراء حالياً. تأكد من تسجيل الدخول وإعادة المحاولة، أو راجع قواعد أمان Firestore.'
      : 'You do not have permission to perform this action right now. Please sign in again or review Firestore security rules.';
  }

  if (lower.includes('not authenticated') || lower.includes('auth/')) {
    return lang === 'ar'
      ? 'انتهت جلسة تسجيل الدخول. يرجى تسجيل الدخول مجدداً والمحاولة مرة أخرى.'
      : 'Your sign-in session expired. Please sign in again and retry.';
  }

  if (lower.includes('client is offline') || lower.includes('unavailable') || lower.includes('network')) {
    return lang === 'ar'
      ? 'تعذر الاتصال بقاعدة البيانات. تحقق من اتصال الإنترنت وأعد المحاولة.'
      : 'Could not connect to the database. Please check your internet connection and retry.';
  }

  if (lower.includes('quota exceeded')) {
    return lang === 'ar'
      ? 'تم الوصول إلى الحد اليومي المؤقت لقاعدة البيانات. يرجى المحاولة لاحقاً.'
      : 'Daily database quota has been exceeded. Please try again later.';
  }

  return innerMsg || (lang === 'ar' ? 'حدث خطأ غير متوقع أثناء حفظ البيانات.' : 'An unexpected error occurred while saving.');
}

export function normalizeUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
}

export function isValidUsernameFormat(raw: string): boolean {
  return /^[a-zA-Z0-9_-]{2,60}$/.test(raw.trim());
}

/**
 * Validates & normalizes Yemeni mobile phone numbers (9 digits starting with 77, 73, 71, 70).
 * Accepts optional +967 / 00967 / 967 prefix or spaces/dashes, returning the clean 9-digit form (e.g. "771234567").
 */
export function normalizeYemeniPhone(raw: string): string | null {
  const digits = raw.replace(/[^0-9]/g, '');
  let local = digits;
  if (local.startsWith('00967')) {
    local = local.slice(5);
  } else if (local.startsWith('967') && local.length === 12) {
    local = local.slice(3);
  }
  if (/^(77|73|71|70)[0-9]{7}$/.test(local)) {
    return local;
  }
  return null;
}

export function formatYemeniWhatsAppHref(raw: string): string {
  const local = normalizeYemeniPhone(raw);
  if (local) {
    return `https://wa.me/967${local}`;
  }
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return '#';
  return `https://wa.me/${digits.startsWith('967') ? digits : `967${digits}`}`;
}

function sanitizeSkillList(skills: string[], maxItems: number): string[] {
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const raw of skills) {
    const item = sanitizeString(raw, 60);
    if (!item) continue;
    const key = item.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      cleaned.push(item);
      if (cleaned.length >= maxItems) break;
    }
  }
  return cleaned;
}

function getTimestampMillis(ts: unknown): number {
  if (!ts) return 0;
  if (
    typeof ts === 'object' &&
    ts !== null &&
    'toMillis' in ts &&
    typeof (ts as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (
    typeof ts === 'object' &&
    ts !== null &&
    'seconds' in ts &&
    typeof (ts as { seconds: number }).seconds === 'number'
  ) {
    return (ts as { seconds: number }).seconds * 1000;
  }
  return 0;
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
}

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  platformFeePercent: 10,
  jaibNumber: '774907728',
  floosakNumber: '',
  oneCashNumber: '',
  kuraimiNumber: '',
};

// --- Username & Account Auth Helpers ---
export async function lookupUsername(username: string): Promise<UsernameLookup | null> {
  const key = normalizeUsername(username);
  if (key.length < 2) return null;
  const path = `usernames/${key}`;
  try {
    const snap = await getDoc(doc(db, 'usernames', key));
    if (!snap.exists()) return null;
    return snap.data() as UsernameLookup;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function generateAvailableUsername(seed: string): Promise<string> {
  let base = normalizeUsername(seed).slice(0, 40);
  if (base.length < 2) base = 'user';
  const existing = await lookupUsername(base);
  if (!existing) return base;
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base}_${suffix}`.slice(0, 58);
}

export async function registerUserWithEmailPassword(params: {
  name: string;
  username: string;
  email: string;
  phone: string;
  password: string;
  role: UserRole;
  headline?: string;
  companyName?: string;
}): Promise<UserProfile> {
  const usernameKey = normalizeUsername(params.username);
  if (!isValidUsernameFormat(params.username) || usernameKey !== params.username.trim().toLowerCase()) {
    throw new Error('INVALID_USERNAME_FORMAT');
  }

  const existing = await lookupUsername(usernameKey);
  if (existing) {
    throw new Error('USERNAME_TAKEN');
  }

  const cleanEmail = sanitizeString(params.email, 200).toLowerCase();
  const cleanName = sanitizeString(params.name, 100);
  const cleanPhone = sanitizeString(params.phone, 40);
  const cleanHeadline = sanitizeString(params.headline || '', 160);
  const cleanCompany = sanitizeString(params.companyName || '', 120);

  const cred = await signUpWithEmailPassword(cleanEmail, params.password);
  const uid = cred.user.uid;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid), {
      uid,
      name: cleanName,
      username: usernameKey,
      email: cleanEmail,
      phone: cleanPhone,
      role: params.role,
      status: 'active' as UserStatus,
      headline: cleanHeadline,
      companyName: cleanCompany,
      skills: [],
      verifiedSkills: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'usernames', usernameKey), {
      username: usernameKey,
      authEmail: cleanEmail,
      uid,
      isAdmin: false,
    });
    if (params.role === 'job_seeker') {
      batch.set(doc(db, 'talent_profiles', uid), {
        uid,
        name: cleanName,
        username: usernameKey,
        role: 'job_seeker',
        headline: cleanHeadline,
        skills: [],
        verifiedSkills: [],
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'public_certificates', usernameKey), {
        username: usernameKey,
        uid,
        name: cleanName,
        headline: cleanHeadline,
        skills: [],
        verifiedSkills: [],
        skillScores: {},
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  const created = await getUserProfile(uid);
  return (
    created || {
      uid,
      name: cleanName,
      username: usernameKey,
      email: cleanEmail,
      phone: cleanPhone,
      role: params.role,
      status: 'active',
      headline: cleanHeadline,
      companyName: cleanCompany,
      skills: [],
      verifiedSkills: [],
    }
  );
}

export async function loginWithUsernameOrEmail(
  identifier: string,
  password: string,
): Promise<void> {
  const trimmed = identifier.trim();
  let emailToUse = trimmed;
  if (!trimmed.includes('@')) {
    const found = await lookupUsername(trimmed);
    if (!found) {
      throw new Error('USER_NOT_FOUND');
    }
    emailToUse = found.authEmail;
  }
  await signInWithEmailPassword(emailToUse, password);
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createUserProfileAndRole(params: {
  uid: string;
  name: string;
  username?: string;
  email: string;
  phone?: string;
  role: UserRole;
  headline?: string;
  companyName?: string;
}): Promise<UserProfile> {
  const uid = sanitizeString(params.uid, 128);
  const name = sanitizeString(params.name || 'User', 100);
  const email = sanitizeString(params.email, 200);
  const phone = sanitizeString(params.phone || '', 40);
  const headline = sanitizeString(params.headline || '', 160);
  const companyName = sanitizeString(params.companyName || '', 120);

  let username = params.username ? normalizeUsername(params.username) : '';
  if (username.length < 2) {
    username = await generateAvailableUsername(email.split('@')[0] || name || uid.slice(0, 8));
  } else {
    const existing = await lookupUsername(username);
    if (existing && existing.uid !== uid) {
      username = await generateAvailableUsername(username);
    }
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'users', uid), {
    uid,
    name,
    username,
    email,
    phone,
    role: params.role,
    status: 'active' as UserStatus,
    headline,
    companyName,
    skills: [],
    verifiedSkills: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'usernames', username), {
    username,
    authEmail: email,
    uid,
    isAdmin: false,
  });

  if (params.role === 'job_seeker') {
    batch.set(doc(db, 'talent_profiles', uid), {
      uid,
      name,
      username,
      role: 'job_seeker',
      headline,
      skills: [],
      verifiedSkills: [],
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'public_certificates', username), {
      username,
      uid,
      name,
      headline,
      skills: [],
      verifiedSkills: [],
      skillScores: {},
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
  }

  const created = await getUserProfile(uid);
  return (
    created || {
      uid,
      name,
      username,
      email,
      phone,
      role: params.role,
      status: 'active',
      headline,
      companyName,
      skills: [],
      verifiedSkills: [],
    }
  );
}

export async function updateUserPhone(uid: string, phone: string): Promise<string> {
  const cleanPhone = sanitizeString(phone, 40);
  try {
    await updateDoc(doc(db, 'users', uid), {
      phone: cleanPhone,
      updatedAt: serverTimestamp(),
    });
    return cleanPhone;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function updateUserProfileDetails(params: {
  uid: string;
  username?: string;
  role: UserRole;
  name: string;
  phone: string;
  headline: string;
  companyName?: string;
  skills: string[];
  verifiedSkills: string[];
}): Promise<{ name: string; phone: string; headline: string; companyName?: string }> {
  const name = sanitizeString(params.name, 100);
  const phone = sanitizeString(params.phone, 40);
  const headline = sanitizeString(params.headline, 160);
  const cleanCompanyName =
    params.companyName !== undefined ? sanitizeString(params.companyName, 120) : undefined;
  const skills = sanitizeSkillList(params.skills, 30);
  const verifiedSkills = sanitizeSkillList(params.verifiedSkills, 30);

  const targetUid = auth.currentUser?.uid;
  if (!targetUid) {
    throw new Error('NOT_AUTHENTICATED');
  }
  if (params.uid && params.uid !== targetUid) {
    throw new Error('Missing or insufficient permissions.');
  }

  try {
    await updateDoc(doc(db, 'users', targetUid), {
      name,
      phone,
      headline,
      ...(cleanCompanyName !== undefined ? { companyName: cleanCompanyName } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUid}`);
  }

  if (params.role === 'job_seeker') {
    try {
      const tasks: Promise<unknown>[] = [
        setDoc(
          doc(db, 'talent_profiles', params.uid),
          {
            uid: params.uid,
            name,
            ...(params.username ? { username: params.username } : {}),
            role: 'job_seeker',
            headline,
            skills,
            verifiedSkills,
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        ),
      ];

      if (params.username) {
        const key = normalizeUsername(params.username);
        if (key.length >= 2) {
          tasks.push(
            (async () => {
              const certSnap = await getDoc(doc(db, 'public_certificates', key));
              const prevScores = certSnap.exists()
                ? ((certSnap.data() as PublicCertificate).skillScores || {})
                : {};
              await setDoc(
                doc(db, 'public_certificates', key),
                {
                  username: key,
                  uid: params.uid,
                  name,
                  headline,
                  skills,
                  verifiedSkills,
                  skillScores: prevScores,
                  updatedAt: serverTimestamp(),
                },
                { merge: true },
              );
            })(),
          );
        }
      }

      await Promise.all(tasks);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `talent_profiles/${params.uid}`);
    }
  }

  return { name, phone, headline, companyName: cleanCompanyName };
}

export async function addUserSkill(params: {
  uid: string;
  username?: string;
  role: UserRole;
  name: string;
  headline?: string;
  skill: string;
  currentSkills: string[];
  currentVerifiedSkills: string[];
}): Promise<{ skills: string[]; verifiedSkills: string[] }> {
  const currentUid = auth.currentUser?.uid;
  if (!currentUid) {
    throw new Error('NOT_AUTHENTICATED');
  }
  const cleanSkill = sanitizeString(params.skill, 60);
  if (!cleanSkill) {
    return { skills: params.currentSkills, verifiedSkills: params.currentVerifiedSkills };
  }
  const cleanName = sanitizeString(params.name, 100);
  const cleanHeadline = sanitizeString(params.headline || '', 160);
  const mergedSkills = sanitizeSkillList([...params.currentSkills, cleanSkill], 30);
  const verifiedSkills = sanitizeSkillList(params.currentVerifiedSkills, 30);

  try {
    await updateDoc(doc(db, 'users', currentUid), {
      skills: arrayUnion(cleanSkill),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${currentUid}`);
  }

  if (params.role === 'job_seeker') {
    try {
      const tasks: Promise<unknown>[] = [
        setDoc(
          doc(db, 'talent_profiles', currentUid),
          {
            uid: currentUid,
            name: cleanName,
            ...(params.username ? { username: params.username } : {}),
            role: 'job_seeker',
            headline: cleanHeadline,
            skills: mergedSkills,
            verifiedSkills,
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        ),
      ];

      if (params.username) {
        const key = normalizeUsername(params.username);
        if (key.length >= 2) {
          tasks.push(
            (async () => {
              const certSnap = await getDoc(doc(db, 'public_certificates', key));
              const prevScores: Record<string, number> = certSnap.exists()
                ? { ...((certSnap.data() as PublicCertificate).skillScores || {}) }
                : {};
              await setDoc(
                doc(db, 'public_certificates', key),
                {
                  username: key,
                  uid: currentUid,
                  name: cleanName,
                  headline: cleanHeadline,
                  skills: mergedSkills,
                  verifiedSkills,
                  skillScores: prevScores,
                  updatedAt: serverTimestamp(),
                },
                { merge: true },
              );
            })(),
          );
        }
      }

      await Promise.all(tasks);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `talent_profiles/${currentUid}`);
    }
  }

  return { skills: mergedSkills, verifiedSkills };
}

export async function removeUserSkill(params: {
  uid: string;
  username?: string;
  role: UserRole;
  name: string;
  headline?: string;
  skillToRemove: string;
  currentSkills: string[];
  currentVerifiedSkills: string[];
}): Promise<{ skills: string[]; verifiedSkills: string[] }> {
  const currentUid = auth.currentUser?.uid;
  if (!currentUid) {
    throw new Error('NOT_AUTHENTICATED');
  }
  const cleanName = sanitizeString(params.name, 100);
  const cleanHeadline = sanitizeString(params.headline || '', 160);
  const nextSkills = sanitizeSkillList(
    params.currentSkills.filter((s) => s !== params.skillToRemove),
    30,
  );
  const verifiedToRemove = params.currentVerifiedSkills.filter(
    (s) => s.toLowerCase() === params.skillToRemove.toLowerCase(),
  );
  const nextVerified = sanitizeSkillList(
    params.currentVerifiedSkills.filter(
      (s) => s.toLowerCase() !== params.skillToRemove.toLowerCase(),
    ),
    30,
  );

  try {
    await updateDoc(doc(db, 'users', currentUid), {
      skills: arrayRemove(params.skillToRemove),
      ...(verifiedToRemove.length > 0 ? { verifiedSkills: arrayRemove(...verifiedToRemove) } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${currentUid}`);
  }

  if (params.role === 'job_seeker') {
    try {
      const tasks: Promise<unknown>[] = [
        setDoc(
          doc(db, 'talent_profiles', currentUid),
          {
            uid: currentUid,
            name: cleanName,
            ...(params.username ? { username: params.username } : {}),
            role: 'job_seeker',
            headline: cleanHeadline,
            skills: nextSkills,
            verifiedSkills: nextVerified,
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        ),
      ];

      if (params.username) {
        const key = normalizeUsername(params.username);
        if (key.length >= 2) {
          tasks.push(
            (async () => {
              const certSnap = await getDoc(doc(db, 'public_certificates', key));
              const prevScores: Record<string, number> = certSnap.exists()
                ? { ...((certSnap.data() as PublicCertificate).skillScores || {}) }
                : {};
              await setDoc(
                doc(db, 'public_certificates', key),
                {
                  username: key,
                  uid: currentUid,
                  name: cleanName,
                  headline: cleanHeadline,
                  skills: nextSkills,
                  verifiedSkills: nextVerified,
                  skillScores: prevScores,
                  updatedAt: serverTimestamp(),
                },
                { merge: true },
              );
            })(),
          );
        }
      }

      await Promise.all(tasks);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `talent_profiles/${currentUid}`);
    }
  }

  return { skills: nextSkills, verifiedSkills: nextVerified };
}

export async function updateUserSkills(params: {
  uid: string;
  username?: string;
  role: UserRole;
  name: string;
  headline?: string;
  skills: string[];
  verifiedSkills: string[];
  skillScoreUpdate?: { skill: string; score: number };
}): Promise<{ skills: string[]; verifiedSkills: string[] }> {
  const currentUid = auth.currentUser?.uid;
  if (!currentUid) {
    throw new Error('NOT_AUTHENTICATED');
  }
  const targetUid = currentUid;
  const skills = sanitizeSkillList(params.skills, 30);
  const verifiedSkills = sanitizeSkillList(params.verifiedSkills, 30);
  const cleanName = sanitizeString(params.name, 100);
  const cleanHeadline = sanitizeString(params.headline || '', 160);

  try {
    await updateDoc(doc(db, 'users', targetUid), {
      skills,
      verifiedSkills,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUid}`);
  }

  if (params.role === 'job_seeker') {
    try {
      const tasks: Promise<unknown>[] = [
        setDoc(
          doc(db, 'talent_profiles', targetUid),
          {
            uid: targetUid,
            name: cleanName,
            ...(params.username ? { username: params.username } : {}),
            role: 'job_seeker',
            headline: cleanHeadline,
            skills,
            verifiedSkills,
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        ),
      ];

      if (params.username) {
        const key = normalizeUsername(params.username);
        if (key.length >= 2) {
          tasks.push(
            (async () => {
              const certSnap = await getDoc(doc(db, 'public_certificates', key));
              const prevScores: Record<string, number> = certSnap.exists()
                ? { ...((certSnap.data() as PublicCertificate).skillScores || {}) }
                : {};
              if (params.skillScoreUpdate) {
                const existingScore = prevScores[params.skillScoreUpdate.skill] || 0;
                prevScores[params.skillScoreUpdate.skill] = Math.max(
                  existingScore,
                  Math.round(params.skillScoreUpdate.score),
                );
              }
              await setDoc(
                doc(db, 'public_certificates', key),
                {
                  username: key,
                  uid: targetUid,
                  name: cleanName,
                  headline: cleanHeadline,
                  skills,
                  verifiedSkills,
                  skillScores: prevScores,
                  updatedAt: serverTimestamp(),
                },
                { merge: true },
              );
            })(),
          );
        }
      }

      await Promise.all(tasks);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `talent_profiles/${targetUid}`);
    }
  }

  return { skills, verifiedSkills };
}

export async function fetchPublicCertificate(
  username: string,
): Promise<{ certificate: PublicCertificate; portfolios: PortfolioItem[] } | null> {
  const key = normalizeUsername(username);
  if (key.length < 2) return null;
  try {
    const snap = await getDoc(doc(db, 'public_certificates', key));
    if (!snap.exists()) return null;
    const certificate = snap.data() as PublicCertificate;
    const pfSnap = await getDocs(
      query(
        collection(db, 'portfolios'),
        where('ownerId', '==', certificate.uid),
        where('isPublic', '==', true),
        limit(50),
      ),
    );
    const portfolios = pfSnap.docs
      .map((d) => d.data() as PortfolioItem)
      .filter((p) => p.isPublic)
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
    return { certificate, portfolios };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `public_certificates/${key}`);
  }
}

// --- Admin & Platform Settings ---
export async function checkAdminInitialized(): Promise<boolean> {
  const path = 'settings/admin_lock';
  try {
    const snap = await getDoc(doc(db, 'settings', 'admin_lock'));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function bootstrapAdminAccount(
  username: string,
  password: string,
): Promise<AdminAccount> {
  const usernameKey = normalizeUsername(username);
  if (!isValidUsernameFormat(username) || usernameKey !== username.trim().toLowerCase()) {
    throw new Error('INVALID_USERNAME_FORMAT');
  }

  const initialized = await checkAdminInitialized();
  if (initialized) {
    throw new Error('ADMIN_ALREADY_INITIALIZED');
  }

  const existingName = await lookupUsername(usernameKey);
  if (existingName) {
    throw new Error('USERNAME_TAKEN');
  }

  const authEmail = `${usernameKey}@skillproof.local`;
  const cred = await signUpWithEmailPassword(authEmail, password);
  const uid = cred.user.uid;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'admins', uid), {
      uid,
      username: usernameKey,
      authEmail,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'settings', 'admin_lock'), {
      adminUid: uid,
      initialized: true,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'usernames', usernameKey), {
      username: usernameKey,
      authEmail,
      uid,
      isAdmin: true,
    });
    await batch.commit();

    // Seed initial platform payment settings after admin doc exists
    await setDoc(doc(db, 'settings', 'platform'), {
      platformFeePercent: 10,
      jaibNumber: '774907728',
      floosakNumber: '',
      oneCashNumber: '',
      kuraimiNumber: '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `admins/${uid}`);
  }

  return {
    uid,
    username: usernameKey,
    authEmail,
  };
}

export async function adminSignIn(username: string, password: string): Promise<AdminAccount> {
  const found = await lookupUsername(username);
  if (!found || !found.isAdmin) {
    throw new Error('ADMIN_NOT_FOUND');
  }
  const cred = await signInWithEmailPassword(found.authEmail, password);
  const adminAcc = await getAdminAccount(cred.user.uid);
  if (!adminAcc) {
    throw new Error('ADMIN_NOT_FOUND');
  }
  return adminAcc;
}

export async function getAdminAccount(uid: string): Promise<AdminAccount | null> {
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    if (!snap.exists()) return null;
    return snap.data() as AdminAccount;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateAdminCredentials(params: {
  currentAdmin: AdminAccount;
  oldPassword: string;
  newUsername: string;
  newPassword?: string;
}): Promise<AdminAccount> {
  const newUsernameKey = normalizeUsername(params.newUsername);
  if (!isValidUsernameFormat(params.newUsername) || newUsernameKey !== params.newUsername.trim().toLowerCase()) {
    throw new Error('INVALID_USERNAME_FORMAT');
  }

  if (newUsernameKey !== params.currentAdmin.username) {
    const taken = await lookupUsername(newUsernameKey);
    if (taken && taken.uid !== params.currentAdmin.uid) {
      throw new Error('USERNAME_TAKEN');
    }
  }

  const targetPassword =
    params.newPassword && params.newPassword.length >= 6
      ? params.newPassword
      : params.oldPassword;

  await updateCurrentAccountPassword(
    params.currentAdmin.authEmail,
    params.oldPassword,
    targetPassword,
  );

  if (newUsernameKey !== params.currentAdmin.username) {
    try {
      const uid = params.currentAdmin.uid;
      const batch = writeBatch(db);
      batch.update(doc(db, 'admins', uid), {
        username: newUsernameKey,
        authEmail: params.currentAdmin.authEmail,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'usernames', newUsernameKey), {
        username: newUsernameKey,
        authEmail: params.currentAdmin.authEmail,
        uid,
        isAdmin: true,
      });
      batch.delete(doc(db, 'usernames', params.currentAdmin.username));
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `admins/${params.currentAdmin.uid}`);
    }
  }

  return {
    ...params.currentAdmin,
    username: newUsernameKey,
  };
}

export async function fetchPlatformSettings(): Promise<PlatformSettings> {
  const path = 'settings/platform';
  try {
    const snap = await getDoc(doc(db, 'settings', 'platform'));
    if (!snap.exists()) return DEFAULT_PLATFORM_SETTINGS;
    const data = snap.data() as PlatformSettings;
    return {
      ...DEFAULT_PLATFORM_SETTINGS,
      ...data,
      jaibNumber:
        data.jaibNumber && data.jaibNumber.trim()
          ? data.jaibNumber
          : DEFAULT_PLATFORM_SETTINGS.jaibNumber,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function savePlatformSettings(
  settings: Omit<PlatformSettings, 'updatedAt'>,
): Promise<PlatformSettings> {
  const payload = {
    platformFeePercent: Math.max(0, Math.min(100, Number(settings.platformFeePercent) || 0)),
    jaibNumber: sanitizeString(settings.jaibNumber || '', 80),
    floosakNumber: sanitizeString(settings.floosakNumber || '', 80),
    oneCashNumber: sanitizeString(settings.oneCashNumber || '', 80),
    kuraimiNumber: sanitizeString(settings.kuraimiNumber || '', 80),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'settings', 'platform'), payload);
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/platform');
  }
}

// --- Admin Data Operations ---
export async function fetchAllUsersAdmin(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    return snap.docs
      .map((d) => d.data() as UserProfile)
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateUserStatusAdmin(uid: string, status: UserStatus): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function fetchAllJobsAdmin(): Promise<JobPosting[]> {
  const path = 'jobs';
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    return snap.docs
      .map((d) => d.data() as JobPosting)
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllPortfoliosAdmin(): Promise<PortfolioItem[]> {
  const path = 'portfolios';
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    return snap.docs
      .map((d) => d.data() as PortfolioItem)
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllWorkRequestsAdmin(): Promise<WorkRequest[]> {
  const path = 'workRequests';
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    return snap.docs
      .map((d) => d.data() as WorkRequest)
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function reviewWorkRequestPaymentAdmin(params: {
  requestId: string;
  approved: boolean;
  rejectionReason?: string;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'workRequests', params.requestId), {
      status: params.approved ? 'completed' : 'payment_rejected',
      rejectionReason: params.approved
        ? ''
        : sanitizeString(params.rejectionReason || '', 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workRequests/${params.requestId}`);
  }
}

// --- Receipt Image Upload (Compressed Firestore storage for Vercel/serverless reliability) ---
export const FIRESTORE_RECEIPT_PREFIX = 'firestore-receipt://';

async function compressReceiptToJpegDataUrl(file: File): Promise<string> {
  const isJpgOrPng =
    file.type === 'image/png' ||
    file.type === 'image/jpeg' ||
    /\.(png|jpe?g)$/i.test(file.name);
  if (!isJpgOrPng) {
    throw new Error('يُسمح فقط برفع صور بصيغة JPG أو PNG لسند الحوالة.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('تعذر معالجة صورة سند الحوالة.'));
    el.src = rawDataUrl;
  });

  const maxDim = 1000;
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (width > maxDim || height > maxDim) {
    const scale = maxDim / Math.max(width, height);
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('تعذر ضغط صورة السند في المتصفح.');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const qualities = [0.75, 0.6, 0.45, 0.35];
  for (const q of qualities) {
    const out = canvas.toDataURL('image/jpeg', q);
    if (out.length <= 440000) {
      return out;
    }
  }

  // Final resize pass if image is still very dense
  const smallCanvas = document.createElement('canvas');
  smallCanvas.width = Math.max(1, Math.round(width * 0.65));
  smallCanvas.height = Math.max(1, Math.round(height * 0.65));
  const smallCtx = smallCanvas.getContext('2d');
  if (!smallCtx) {
    throw new Error('حجم صورة السند كبير جداً. يرجى اختيار صورة أوضح وأصغر حجماً.');
  }
  smallCtx.fillStyle = '#FFFFFF';
  smallCtx.fillRect(0, 0, smallCanvas.width, smallCanvas.height);
  smallCtx.drawImage(img, 0, 0, smallCanvas.width, smallCanvas.height);
  const compact = smallCanvas.toDataURL('image/jpeg', 0.55);
  if (compact.length > 440000) {
    throw new Error('حجم صورة السند كبير جداً بعد الضغط. يرجى اختيار لقطة شاشة أصغر.');
  }
  return compact;
}

export async function uploadReceiptImage(file: File, requestId?: string): Promise<string> {
  const uid = auth.currentUser?.uid;
  const compressedDataUrl = await compressReceiptToJpegDataUrl(file);

  if (uid && requestId) {
    const receiptId = makeSafeId('rcpt');
    const path = `receipts/${receiptId}`;
    try {
      await setDoc(doc(db, 'receipts', receiptId), {
        id: receiptId,
        requestId: sanitizeString(requestId, 128),
        ownerId: sanitizeString(uid, 128),
        mimeType: 'image/jpeg',
        dataUrl: compressedDataUrl,
        createdAt: serverTimestamp(),
      });
      return `${FIRESTORE_RECEIPT_PREFIX}${receiptId}`;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  // Fallback to server route when no requestId/uid context is passed
  const res = await fetch('/api/uploads/receipt', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dataUrl: compressedDataUrl }),
  });

  const rawText = await res.text();
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('لم يصل رد من خدمة رفع السند. يرجى إعادة المحاولة.');
  }

  let json: { url?: string; error?: string };
  try {
    json = JSON.parse(trimmed) as { url?: string; error?: string };
  } catch {
    throw new Error('استلم التطبيق رداً غير صالح من خدمة رفع السند. يرجى إعادة المحاولة.');
  }

  if (!res.ok || !json.url) {
    throw new Error(json.error || 'Receipt upload failed.');
  }
  return String(json.url);
}

export async function fetchReceiptDataUrl(receiptUrl: string): Promise<string> {
  if (!receiptUrl.startsWith(FIRESTORE_RECEIPT_PREFIX)) {
    return receiptUrl;
  }
  const receiptId = receiptUrl.slice(FIRESTORE_RECEIPT_PREFIX.length).trim();
  if (!receiptId) {
    throw new Error('رابط السند غير صالح.');
  }
  const path = `receipts/${receiptId}`;
  try {
    const snap = await getDoc(doc(db, 'receipts', receiptId));
    if (!snap.exists()) {
      throw new Error('لم يتم العثور على صورة السند في قاعدة البيانات.');
    }
    const data = snap.data() as { dataUrl?: string };
    if (!data.dataUrl) {
      throw new Error('بيانات صورة السند غير مكتملة.');
    }
    return data.dataUrl;
  } catch (error) {
    if (error instanceof Error && error.message.includes('السند')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

// --- Jobs & Matching ---
export async function fetchOpenJobs(): Promise<JobPosting[]> {
  const path = 'jobs';
  try {
    const q = query(collection(db, path), where('status', '==', 'open'), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as JobPosting)
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchEmployerJobs(employerId: string): Promise<JobPosting[]> {
  const path = 'jobs';
  try {
    const q = query(collection(db, path), where('employerId', '==', employerId), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as JobPosting)
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createJobPosting(params: {
  employerId: string;
  employerName: string;
  companyName: string;
  title: string;
  description: string;
  location: string;
  workMode: WorkMode;
  requiredSkills: string[];
}): Promise<JobPosting> {
  const id = makeSafeId('job');
  const payload = {
    id,
    employerId: sanitizeString(params.employerId, 128),
    employerName: sanitizeString(params.employerName || 'Employer', 100),
    companyName: sanitizeString(params.companyName || 'Company', 120),
    title: sanitizeString(params.title, 140),
    description: sanitizeString(params.description, 4000),
    location: sanitizeString(params.location || 'Remote', 120),
    workMode: params.workMode,
    requiredSkills: sanitizeSkillList(params.requiredSkills, 25),
    status: 'open' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'jobs', id), payload);
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `jobs/${id}`);
  }
}

export async function toggleJobStatus(jobId: string, nextStatus: 'open' | 'closed'): Promise<void> {
  try {
    await updateDoc(doc(db, 'jobs', jobId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `jobs/${jobId}`);
  }
}

export async function deleteJobPosting(jobId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'jobs', jobId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `jobs/${jobId}`);
  }
}

export async function fetchJobSeekersTalentPool(): Promise<TalentProfile[]> {
  const path = 'talent_profiles';
  try {
    const q = query(collection(db, path), where('role', '==', 'job_seeker'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as TalentProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitJobApplication(params: {
  job: JobPosting;
  applicant: UserProfile;
  matchScore: number;
  matchExplanation: string;
}): Promise<JobApplication> {
  const appId = `${params.job.id}_${params.applicant.uid}`
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 128);
  const payload = {
    id: appId,
    jobId: sanitizeString(params.job.id, 128),
    jobTitle: sanitizeString(params.job.title, 140),
    employerId: sanitizeString(params.job.employerId, 128),
    applicantId: sanitizeString(params.applicant.uid, 128),
    applicantName: sanitizeString(params.applicant.name, 100),
    verifiedSkills: sanitizeSkillList(params.applicant.verifiedSkills, 30),
    allSkills: sanitizeSkillList(params.applicant.skills, 30),
    matchScore: Math.max(0, Math.min(100, Math.round(params.matchScore))),
    matchExplanation: sanitizeString(params.matchExplanation || '', 1200),
    status: 'pending' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'applications', appId), payload);
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `applications/${appId}`);
  }
}

export async function fetchApplicantApplications(applicantId: string): Promise<JobApplication[]> {
  const path = 'applications';
  try {
    const q = query(collection(db, path), where('applicantId', '==', applicantId), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as JobApplication)
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchEmployerApplications(employerId: string): Promise<JobApplication[]> {
  const path = 'applications';
  try {
    const q = query(collection(db, path), where('employerId', '==', employerId), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as JobApplication)
      .sort((a, b) => b.matchScore - a.matchScore);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateApplicationStatus(
  applicationId: string,
  status: ApplicationStatus,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'applications', applicationId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `applications/${applicationId}`);
  }
}

export async function saveAssessmentResult(params: {
  userId: string;
  skill: string;
  score: number;
  correctCount: number;
  totalQuestions: number;
  passed: boolean;
}): Promise<AssessmentResult> {
  const id = makeSafeId('asmt');
  const payload = {
    id,
    userId: sanitizeString(params.userId, 128),
    skill: sanitizeString(params.skill, 80),
    score: Math.max(0, Math.min(100, Math.round(params.score))),
    correctCount: Math.max(0, Math.min(5, Math.round(params.correctCount))),
    totalQuestions: 5,
    passed: Boolean(params.passed),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'assessments', id), payload);
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `assessments/${id}`);
  }
}

export async function fetchUserAssessments(userId: string): Promise<AssessmentResult[]> {
  const path = 'assessments';
  try {
    const q = query(collection(db, path), where('userId', '==', userId), limit(30));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as AssessmentResult)
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// --- Portfolio Showcase Operations ---
export async function fetchPublicPortfolios(): Promise<PortfolioItem[]> {
  const path = 'portfolios';
  try {
    const q = query(collection(db, path), where('isPublic', '==', true), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as PortfolioItem)
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchMyPortfolios(ownerId: string): Promise<PortfolioItem[]> {
  const path = 'portfolios';
  try {
    const q = query(collection(db, path), where('ownerId', '==', ownerId), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as PortfolioItem)
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createPortfolioItem(params: {
  owner: UserProfile;
  ownerPhone?: string;
  title: string;
  description: string;
  category: string;
  skills: string[];
  previewUrl?: string;
  projectUrl?: string;
}): Promise<PortfolioItem> {
  const id = makeSafeId('pf');
  // Never store the seeker's phone number on publicly readable portfolio documents
  const payload = {
    id,
    ownerId: sanitizeString(params.owner.uid, 128),
    ownerName: sanitizeString(params.owner.name, 100),
    ownerPhone: '',
    title: sanitizeString(params.title, 140),
    description: sanitizeString(params.description, 2500),
    category: sanitizeString(params.category || 'Product & Tech', 60),
    skills: sanitizeSkillList(params.skills, 20),
    verifiedSkills: sanitizeSkillList(params.owner.verifiedSkills, 20),
    previewUrl: sanitizeString(params.previewUrl || '', 500),
    projectUrl: sanitizeString(params.projectUrl || '', 500),
    isPublic: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'portfolios', id), payload);
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `portfolios/${id}`);
  }
}

export async function deletePortfolioItem(portfolioId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'portfolios', portfolioId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `portfolios/${portfolioId}`);
  }
}

// --- Work & Hire Requests Operations ---
export async function createWorkRequest(params: {
  portfolio: PortfolioItem;
  employer: UserProfile;
  companyName: string;
  employerPhone: string;
  offeredPrice: number;
  requestType: WorkRequestType;
  message: string;
}): Promise<WorkRequest> {
  const id = makeSafeId('wreq');
  const payload = {
    id,
    portfolioId: sanitizeString(params.portfolio.id, 128),
    portfolioTitle: sanitizeString(params.portfolio.title, 140),
    seekerId: sanitizeString(params.portfolio.ownerId, 128),
    seekerName: sanitizeString(params.portfolio.ownerName, 100),
    // Phone stays hidden until Seeker submits payment & Admin confirms
    seekerPhone: '',
    employerId: sanitizeString(params.employer.uid, 128),
    employerName: sanitizeString(params.employer.name, 100),
    companyName: sanitizeString(
      params.companyName || params.employer.companyName || params.employer.name,
      120,
    ),
    employerPhone: sanitizeString(params.employerPhone, 40),
    requestType: params.requestType,
    offeredPrice: Math.max(0, Math.min(100000000, Number(params.offeredPrice) || 0)),
    message: sanitizeString(params.message, 1500),
    status: 'pending' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'workRequests', id), payload);
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workRequests/${id}`);
  }
}

export async function fetchSeekerWorkRequests(seekerId: string): Promise<WorkRequest[]> {
  const path = 'workRequests';
  try {
    const q = query(collection(db, path), where('seekerId', '==', seekerId), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as WorkRequest)
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchEmployerWorkRequests(employerId: string): Promise<WorkRequest[]> {
  const path = 'workRequests';
  try {
    const q = query(collection(db, path), where('employerId', '==', employerId), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as WorkRequest)
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function declineWorkRequest(requestId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'workRequests', requestId), {
      status: 'declined',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workRequests/${requestId}`);
  }
}

export async function submitWorkRequestPayment(params: {
  requestId: string;
  platformFeePercent: number;
  platformFeeAmount: number;
  selectedWallet: YemeniWalletKey;
  receiptUrl: string;
  seekerPhone?: string;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'workRequests', params.requestId), {
      status: 'awaiting_payment_confirmation',
      platformFeePercent: params.platformFeePercent,
      platformFeeAmount: params.platformFeeAmount,
      selectedWallet: params.selectedWallet,
      receiptUrl: sanitizeString(params.receiptUrl, 500),
      ...(params.seekerPhone ? { seekerPhone: sanitizeString(params.seekerPhone, 40) } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workRequests/${params.requestId}`);
  }
}

// --- Employer Ratings ---
export async function submitEmployerRating(params: {
  request: WorkRequest;
  seeker: UserProfile;
  rating: number;
  comment: string;
}): Promise<EmployerRating> {
  const id = `rating_${params.request.id}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  const cleanRating = Math.max(1, Math.min(5, Math.round(params.rating)));
  const cleanComment = sanitizeString(params.comment, 600);
  const payload = {
    id,
    requestId: sanitizeString(params.request.id, 128),
    employerId: sanitizeString(params.request.employerId, 128),
    companyName: sanitizeString(params.request.companyName, 120),
    seekerId: sanitizeString(params.seeker.uid, 128),
    seekerName: sanitizeString(params.seeker.name, 100),
    rating: cleanRating,
    comment: cleanComment,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'employerRatings', id), payload);
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `employerRatings/${id}`);
  }
}

export async function fetchAllEmployerRatings(): Promise<EmployerRating[]> {
  const path = 'employerRatings';
  try {
    const snap = await getDocs(
      query(collection(db, path), where('rating', '>=', 1), limit(200)),
    );
    return snap.docs
      .map((d) => d.data() as EmployerRating)
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface EmployerRatingSummary {
  average: number;
  count: number;
}

export function buildEmployerRatingMap(
  ratings: EmployerRating[],
): Record<string, EmployerRatingSummary> {
  const sums: Record<string, { total: number; count: number }> = {};
  for (const r of ratings) {
    if (!sums[r.employerId]) {
      sums[r.employerId] = { total: 0, count: 0 };
    }
    sums[r.employerId].total += Number(r.rating) || 0;
    sums[r.employerId].count += 1;
  }
  const map: Record<string, EmployerRatingSummary> = {};
  for (const [empId, val] of Object.entries(sums)) {
    map[empId] = {
      average: Number((val.total / val.count).toFixed(1)),
      count: val.count,
    };
  }
  return map;
}

// --- Admin Demo Data Management (isDemo: true) ---
const DEMO_COLLECTIONS = [
  'users',
  'usernames',
  'talent_profiles',
  'public_certificates',
  'assessments',
  'jobs',
  'applications',
  'portfolios',
  'workRequests',
  'employerRatings',
] as const;

export interface DemoDataSummary {
  total: number;
  users: number;
  jobs: number;
  portfolios: number;
  requests: number;
  assessments: number;
  other: number;
}

export async function countDemoRecordsAdmin(): Promise<DemoDataSummary> {
  const entries = await Promise.all(
    DEMO_COLLECTIONS.map(async (col) => {
      const snap = await getDocs(query(collection(db, col), where('isDemo', '==', true), limit(200)));
      return [col, snap.size] as const;
    }),
  );
  const counts: Record<string, number> = Object.fromEntries(entries);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return {
    total,
    users: counts.users || 0,
    jobs: counts.jobs || 0,
    portfolios: counts.portfolios || 0,
    requests: counts.workRequests || 0,
    assessments: counts.assessments || 0,
    other:
      (counts.applications || 0) +
      (counts.employerRatings || 0) +
      (counts.talent_profiles || 0) +
      (counts.public_certificates || 0) +
      (counts.usernames || 0),
  };
}

export async function clearDemoDataAdmin(): Promise<number> {
  const snaps = await Promise.all(
    DEMO_COLLECTIONS.map((col) =>
      getDocs(query(collection(db, col), where('isDemo', '==', true), limit(200))),
    ),
  );
  const refs = snaps.flatMap((snap) => snap.docs.map((d) => d.ref));
  const CHUNK_SIZE = 400;
  for (let i = 0; i < refs.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    refs.slice(i, i + CHUNK_SIZE).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
  return refs.length;
}

export async function generateDemoDataAdmin(): Promise<void> {
  const batch = writeBatch(db);

  const seekers = [
    {
      uid: 'demo_seeker_1',
      name: 'سارة الحداد',
      username: 'demo_sara',
      email: 'demo_sara@example.com',
      phone: '771234501',
      headline: 'مطورة واجهات React و TypeScript وتجربة المستخدم',
      skills: ['React', 'TypeScript', 'Tailwind CSS'],
      verifiedSkills: ['React', 'TypeScript'],
      skillScores: { React: 95, TypeScript: 88 },
    },
    {
      uid: 'demo_seeker_2',
      name: 'عمر اليافعي',
      username: 'demo_omar',
      email: 'demo_omar@example.com',
      phone: '731234502',
      headline: 'مصمم منتجات رقمية UI/UX و Figma',
      skills: ['UI/UX Design', 'Figma', 'Prototyping'],
      verifiedSkills: ['UI/UX Design', 'Figma'],
      skillScores: { 'UI/UX Design': 92, Figma: 90 },
    },
    {
      uid: 'demo_seeker_3',
      name: 'ريم الشرعبي',
      username: 'demo_reem',
      email: 'demo_reem@example.com',
      phone: '711234503',
      headline: 'مهندسة بيانات وبناء واجهات برمجة Python و SQL',
      skills: ['Python', 'SQL', 'FastAPI'],
      verifiedSkills: ['Python'],
      skillScores: { Python: 85 },
    },
  ];

  const employers = [
    {
      uid: 'demo_employer_1',
      name: 'م. طارق المنصور',
      username: 'demo_rawafed',
      email: 'demo_rawafed@example.com',
      phone: '777100201',
      companyName: 'شركة روافد التقنية',
    },
    {
      uid: 'demo_employer_2',
      name: 'نورة باوزير',
      username: 'demo_ofoq',
      email: 'demo_ofoq@example.com',
      phone: '701100202',
      companyName: 'استوديو أفق الرقمي',
    },
  ];

  for (const s of seekers) {
    batch.set(doc(db, 'users', s.uid), {
      uid: s.uid,
      name: s.name,
      username: s.username,
      email: s.email,
      phone: s.phone,
      role: 'job_seeker',
      status: 'active',
      headline: s.headline,
      companyName: '',
      skills: s.skills,
      verifiedSkills: s.verifiedSkills,
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'usernames', s.username), {
      username: s.username,
      authEmail: s.email,
      uid: s.uid,
      isAdmin: false,
      isDemo: true,
    });
    batch.set(doc(db, 'talent_profiles', s.uid), {
      uid: s.uid,
      name: s.name,
      username: s.username,
      role: 'job_seeker',
      headline: s.headline,
      skills: s.skills,
      verifiedSkills: s.verifiedSkills,
      isDemo: true,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'public_certificates', s.username), {
      username: s.username,
      uid: s.uid,
      name: s.name,
      headline: s.headline,
      skills: s.skills,
      verifiedSkills: s.verifiedSkills,
      skillScores: s.skillScores,
      isDemo: true,
      updatedAt: serverTimestamp(),
    });
  }

  for (const e of employers) {
    batch.set(doc(db, 'users', e.uid), {
      uid: e.uid,
      name: e.name,
      username: e.username,
      email: e.email,
      phone: e.phone,
      role: 'employer',
      status: 'active',
      headline: '',
      companyName: e.companyName,
      skills: [],
      verifiedSkills: [],
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'usernames', e.username), {
      username: e.username,
      authEmail: e.email,
      uid: e.uid,
      isAdmin: false,
      isDemo: true,
    });
  }

  // 5 Verified Skill Assessments
  const demoAssessments = [
    { id: 'demo_asmt_1', userId: 'demo_seeker_1', skill: 'React', score: 95, correctCount: 5 },
    { id: 'demo_asmt_2', userId: 'demo_seeker_1', skill: 'TypeScript', score: 88, correctCount: 4 },
    { id: 'demo_asmt_3', userId: 'demo_seeker_2', skill: 'UI/UX Design', score: 92, correctCount: 5 },
    { id: 'demo_asmt_4', userId: 'demo_seeker_2', skill: 'Figma', score: 90, correctCount: 4 },
    { id: 'demo_asmt_5', userId: 'demo_seeker_3', skill: 'Python', score: 85, correctCount: 4 },
  ];
  for (const a of demoAssessments) {
    batch.set(doc(db, 'assessments', a.id), {
      id: a.id,
      userId: a.userId,
      skill: a.skill,
      score: a.score,
      correctCount: a.correctCount,
      totalQuestions: 5,
      passed: true,
      isDemo: true,
      createdAt: serverTimestamp(),
    });
  }

  // 3 Jobs
  const demoJobs = [
    {
      id: 'demo_job_1',
      employerId: 'demo_employer_1',
      employerName: 'م. طارق المنصور',
      companyName: 'شركة روافد التقنية',
      title: 'مطور واجهات أمامية React & TypeScript',
      description:
        'نبحث عن مطور واجهات متمكن في بناء لوحات التحكم والتطبيقات التفاعلية باستخدام React و TypeScript و Tailwind CSS مع تكامل واجهات API.',
      location: 'صنعاء / عن بُعد',
      workMode: 'remote',
      requiredSkills: ['React', 'TypeScript', 'Tailwind CSS'],
    },
    {
      id: 'demo_job_2',
      employerId: 'demo_employer_2',
      employerName: 'نورة باوزير',
      companyName: 'استوديو أفق الرقمي',
      title: 'مصمم واجهات وتجربة مستخدم UI/UX',
      description:
        'تصميم نماذج تفاعلية وتجارب مستخدم عالية الوضوح لتطبيقات التجارة والخدمات باستخدام Figma وأنظمة التصميم الحديثة.',
      location: 'عدن / هجين',
      workMode: 'hybrid',
      requiredSkills: ['UI/UX Design', 'Figma', 'Prototyping'],
    },
    {
      id: 'demo_job_3',
      employerId: 'demo_employer_1',
      employerName: 'م. طارق المنصور',
      companyName: 'شركة روافد التقنية',
      title: 'مطور خدمات خلفية وبيانات Python',
      description:
        'تطوير خدمات API سريعة وإدارة قواعد البيانات والتحليلات باستخدام Python و SQL مع الالتزام بأفضل معايير الأمان.',
      location: 'عن بُعد',
      workMode: 'remote',
      requiredSkills: ['Python', 'SQL', 'FastAPI'],
    },
  ];
  for (const j of demoJobs) {
    batch.set(doc(db, 'jobs', j.id), {
      ...j,
      status: 'open',
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 4 Portfolio Works (with local preview images, zero phone exposure on public cards)
  const demoPortfolios = [
    {
      id: 'demo_pf_1',
      ownerId: 'demo_seeker_1',
      ownerName: 'سارة الحداد',
      ownerPhone: '',
      title: 'منصة تحليلات مبيعات المتاجر المحلية',
      description:
        'لوحة تحكم تفاعلية فورية لمتابعة الطلبات والمبيعات والمخزون باللغة العربية مع تقارير قابلة للتصدير.',
      category: 'تطوير الويب',
      skills: ['React', 'TypeScript', 'Tailwind CSS'],
      verifiedSkills: ['React', 'TypeScript'],
      previewUrl: '/demo/demo-pf-1.svg',
      projectUrl: 'https://example.com/analytics-demo',
    },
    {
      id: 'demo_pf_2',
      ownerId: 'demo_seeker_1',
      ownerName: 'سارة الحداد',
      ownerPhone: '',
      title: 'نظام حجز العيادات والمواعيد الذكي',
      description:
        'تطبيق ويب سريع لتنظيم مواعيد المرضى والتنبيهات الآلية عبر الجوال بتصميم متجاوب بالكامل.',
      category: 'تطوير الويب',
      skills: ['React', 'TypeScript'],
      verifiedSkills: ['React', 'TypeScript'],
      previewUrl: '/demo/demo-pf-2.svg',
      projectUrl: 'https://example.com/clinic-demo',
    },
    {
      id: 'demo_pf_3',
      ownerId: 'demo_seeker_2',
      ownerName: 'عمر اليافعي',
      ownerPhone: '',
      title: 'تصميم تطبيق محفظة ومدفوعات رقمية',
      description:
        'هوية واجهات متكاملة ونموذج تفاعلي في Figma لتطبيق تحويلات ومدفوعات إلكترونية سلسة باللغة العربية.',
      category: 'تصميم UI/UX',
      skills: ['UI/UX Design', 'Figma', 'Prototyping'],
      verifiedSkills: ['UI/UX Design', 'Figma'],
      previewUrl: '/demo/demo-pf-3.svg',
      projectUrl: 'https://example.com/wallet-ui-demo',
    },
    {
      id: 'demo_pf_4',
      ownerId: 'demo_seeker_3',
      ownerName: 'ريم الشرعبي',
      ownerPhone: '',
      title: 'واجهة برمجة أتمتة التقارير المالية',
      description:
        'خدمة خلفية مبنية بـ Python و SQL لمعالجة الفواتير ومطابقة التحويلات وإصدار تقارير يومية دقيقة.',
      category: 'تحليل البيانات والبرمجة',
      skills: ['Python', 'SQL', 'FastAPI'],
      verifiedSkills: ['Python'],
      previewUrl: '/demo/demo-pf-4.svg',
      projectUrl: 'https://example.com/finance-api-demo',
    },
  ];
  for (const pf of demoPortfolios) {
    batch.set(doc(db, 'portfolios', pf.id), {
      ...pf,
      isPublic: true,
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 2 Work Requests with varied statuses (completed + pending) & sample transfer receipt
  const demoWorkRequests = [
    {
      id: 'demo_req_1',
      portfolioId: 'demo_pf_1',
      portfolioTitle: 'منصة تحليلات مبيعات المتاجر المحلية',
      seekerId: 'demo_seeker_1',
      seekerName: 'سارة الحداد',
      seekerPhone: '771234501',
      employerId: 'demo_employer_1',
      employerName: 'م. طارق المنصور',
      companyName: 'شركة روافد التقنية',
      employerPhone: '777100201',
      requestType: 'commission_work',
      offeredPrice: 85000,
      message: 'نرغب في تطوير نسخة مخصصة من لوحة تحليلات المبيعات لفروعنا في صنعاء وعدن.',
      platformFeePercent: 10,
      platformFeeAmount: 8500,
      selectedWallet: 'jaib',
      receiptUrl: '/demo/demo-receipt.svg',
      status: 'completed',
    },
    {
      id: 'demo_req_2',
      portfolioId: 'demo_pf_3',
      portfolioTitle: 'تصميم تطبيق محفظة ومدفوعات رقمية',
      seekerId: 'demo_seeker_2',
      seekerName: 'عمر اليافعي',
      seekerPhone: '',
      employerId: 'demo_employer_2',
      employerName: 'نورة باوزير',
      companyName: 'استوديو أفق الرقمي',
      employerPhone: '701100202',
      requestType: 'hire_seeker',
      offeredPrice: 60000,
      message: 'تعاون لتصميم واجهات تطبيق خدمات لوجستية جديد خلال 3 أسابيع.',
      status: 'pending',
    },
  ];
  for (const req of demoWorkRequests) {
    batch.set(doc(db, 'workRequests', req.id), {
      ...req,
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 2 Employer Ratings for both demo employers
  batch.set(doc(db, 'employerRatings', 'demo_rating_1'), {
    id: 'demo_rating_1',
    requestId: 'demo_req_1',
    employerId: 'demo_employer_1',
    companyName: 'شركة روافد التقنية',
    seekerId: 'demo_seeker_1',
    seekerName: 'سارة الحداد',
    rating: 5,
    comment: 'تعامل احترافي ووضوح تام في المتطلبات وسرعة في الإنجاز.',
    isDemo: true,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'employerRatings', 'demo_rating_2'), {
    id: 'demo_rating_2',
    requestId: 'demo_req_2',
    employerId: 'demo_employer_2',
    companyName: 'استوديو أفق الرقمي',
    seekerId: 'demo_seeker_2',
    seekerName: 'عمر اليافعي',
    rating: 4,
    comment: 'تواصل مرن وميزانية مناسبة مع مرونة في الجدول الزمني.',
    isDemo: true,
    createdAt: serverTimestamp(),
  });

  await batch.commit();
}

// --- Visitor Contact Messages ---
export async function submitContactMessage(params: {
  name: string;
  contact: string;
  message: string;
}): Promise<ContactMessage> {
  const id = makeSafeId('msg');
  const payload = {
    id,
    name: sanitizeString(params.name, 100),
    contact: sanitizeString(params.contact, 200),
    message: sanitizeString(params.message, 2000),
    isRead: false,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'messages', id), payload);
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `messages/${id}`);
  }
}

export async function fetchAllMessagesAdmin(): Promise<ContactMessage[]> {
  const path = 'messages';
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    return snap.docs
      .map((d) => d.data() as ContactMessage)
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function markMessageReadAdmin(messageId: string, isRead: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'messages', messageId), {
      isRead: Boolean(isRead),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `messages/${messageId}`);
  }
}

export async function deleteMessageAdmin(messageId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'messages', messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `messages/${messageId}`);
  }
}

// Keep auth reference used so imports remain cleanly utilized
export function getCurrentAuthUid(): string | null {
  return auth.currentUser?.uid || null;
}
