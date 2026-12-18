export type Language = 'ar' | 'en';

export type ThemeMode = 'light' | 'dark';

export type UserRole = 'job_seeker' | 'employer';

export type UserStatus = 'active' | 'banned';

export type WorkMode = 'remote' | 'hybrid' | 'onsite';

export type ApplicationStatus =
  | 'pending'
  | 'shortlisted'
  | 'interviewing'
  | 'accepted'
  | 'rejected';

export type WorkRequestType = 'commission_work' | 'hire_seeker';

export type WorkRequestStatus =
  | 'pending'
  | 'awaiting_payment_confirmation'
  | 'completed'
  | 'declined'
  | 'payment_rejected';

export type YemeniWalletKey = 'jaib' | 'floosak' | 'onecash' | 'kuraimi';

export interface UserProfile {
  uid: string;
  name: string;
  username: string;
  email: string;
  phone: string;
  role: UserRole;
  status: UserStatus;
  headline?: string;
  companyName?: string;
  skills: string[];
  verifiedSkills: string[];
  isDemo?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UsernameLookup {
  username: string;
  authEmail: string;
  uid: string;
  isAdmin: boolean;
  isDemo?: boolean;
}

export interface AdminAccount {
  uid: string;
  username: string;
  authEmail: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PlatformSettings {
  platformFeePercent: number;
  jaibNumber: string;
  floosakNumber: string;
  oneCashNumber: string;
  kuraimiNumber: string;
  updatedAt?: unknown;
}

export interface TalentProfile {
  uid: string;
  name: string;
  username?: string;
  role: 'job_seeker';
  headline?: string;
  skills: string[];
  verifiedSkills: string[];
  isDemo?: boolean;
  updatedAt?: unknown;
}

export interface PublicCertificate {
  username: string;
  uid: string;
  name: string;
  headline?: string;
  skills: string[];
  verifiedSkills: string[];
  skillScores: Record<string, number>;
  isDemo?: boolean;
  updatedAt?: unknown;
}

export interface JobPosting {
  id: string;
  employerId: string;
  employerName: string;
  companyName: string;
  title: string;
  description: string;
  location: string;
  workMode: WorkMode;
  requiredSkills: string[];
  status: 'open' | 'closed';
  isDemo?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface JobApplication {
  id: string;
  jobId: string;
  jobTitle: string;
  employerId: string;
  applicantId: string;
  applicantName: string;
  verifiedSkills: string[];
  allSkills: string[];
  matchScore: number;
  matchExplanation: string;
  status: ApplicationStatus;
  isDemo?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AssessmentResult {
  id: string;
  userId: string;
  skill: string;
  score: number;
  correctCount: number;
  totalQuestions: number;
  passed: boolean;
  isDemo?: boolean;
  createdAt?: unknown;
}

export interface PortfolioItem {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerPhone: string;
  title: string;
  description: string;
  category: string;
  skills: string[];
  verifiedSkills: string[];
  previewUrl?: string;
  projectUrl?: string;
  isPublic: boolean;
  isDemo?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WorkRequest {
  id: string;
  portfolioId: string;
  portfolioTitle: string;
  seekerId: string;
  seekerName: string;
  seekerPhone: string;
  employerId: string;
  employerName: string;
  companyName: string;
  employerPhone: string;
  requestType: WorkRequestType;
  offeredPrice: number;
  message: string;
  platformFeePercent?: number;
  platformFeeAmount?: number;
  selectedWallet?: YemeniWalletKey;
  receiptUrl?: string;
  rejectionReason?: string;
  status: WorkRequestStatus;
  isDemo?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EmployerRating {
  id: string;
  requestId: string;
  employerId: string;
  companyName: string;
  seekerId: string;
  seekerName: string;
  rating: number;
  comment: string;
  isDemo?: boolean;
  createdAt?: unknown;
}

export interface ContactMessage {
  id: string;
  name: string;
  contact: string;
  message: string;
  isRead: boolean;
  createdAt?: unknown;
}

export interface AssessmentQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface MatchAnalysis {
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  explanation: string;
}

export interface InterviewMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface InterviewEvaluation {
  score: number;
  strengths: string[];
  improvements: string[];
}
