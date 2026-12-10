export const TRIAL_DURATION_DAYS = 7;

export type TrialStatus = 'active' | 'expired' | 'exempt';

export interface UserTrialState {
  status: TrialStatus;
  startedAt: Date;
  endsAt: Date;
  daysRemaining: number;
  isExpired: boolean;
}

export function computeDefaultTrialWindow(
  fromDate = new Date(),
  roleName: 'admin' | 'user' = 'user'
): {
  trialStartedAt: Date;
  trialEndsAt: Date;
  trialStatus: TrialStatus;
} {
  const trialStartedAt = new Date(fromDate.getTime());
  const trialEndsAt = new Date(fromDate.getTime() + TRIAL_DURATION_DAYS * 24 * 60 * 60 * 1000);
  return {
    trialStartedAt,
    trialEndsAt,
    trialStatus: roleName === 'admin' ? 'exempt' : 'active',
  };
}

export type UserPlanId = 'trial' | 'starter' | 'pro' | 'enterprise';

export function hasActivePaidPlan(
  input: { planId?: string; planExpiresAt?: Date | null },
  now = new Date()
): boolean {
  if (!input.planId || input.planId === 'trial') return false;
  if (!input.planExpiresAt) return true;
  return input.planExpiresAt.getTime() > now.getTime();
}

export function computeUserTrialState(
  input: {
    roleName?: string;
    planId?: string;
    planExpiresAt?: Date | null;
    trialStartedAt: Date;
    trialEndsAt: Date;
    trialStatus: TrialStatus;
  },
  now = new Date()
): UserTrialState {
  if (input.roleName === 'admin' || input.trialStatus === 'exempt' || hasActivePaidPlan(input, now)) {
    return {
      status: 'exempt',
      startedAt: input.trialStartedAt,
      endsAt: input.trialEndsAt,
      daysRemaining: 0,
      isExpired: false,
    };
  }

  const msRemaining = input.trialEndsAt.getTime() - now.getTime();
  const isExpired = input.trialStatus === 'expired' || msRemaining <= 0;
  const daysRemaining = isExpired ? 0 : Math.max(1, Math.ceil(msRemaining / (24 * 60 * 60 * 1000)));

  return {
    status: isExpired ? 'expired' : 'active',
    startedAt: input.trialStartedAt,
    endsAt: input.trialEndsAt,
    daysRemaining,
    isExpired,
  };
}

