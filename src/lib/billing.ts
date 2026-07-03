export interface PlanLimits {
  name: 'free' | 'pro' | 'team';
  fitScoresLimit: number;
  checklistsLimit: number;
  hasWhatsAppDigest: boolean;
  hasPriorityAlerts: boolean;
}

export const PLAN_CONFIGS: Record<string, PlanLimits> = {
  free: {
    name: 'free',
    fitScoresLimit: 10,
    checklistsLimit: 2,
    hasWhatsAppDigest: false,
    hasPriorityAlerts: false,
  },
  pro: {
    name: 'pro',
    fitScoresLimit: 1000000, // Effectively Unlimited
    checklistsLimit: 25,
    hasWhatsAppDigest: true,
    hasPriorityAlerts: true,
  },
  team: {
    name: 'team',
    fitScoresLimit: 1000000, // Effectively Unlimited
    checklistsLimit: 100,
    hasWhatsAppDigest: true,
    hasPriorityAlerts: true,
  },
};

/**
 * Resolves the active subscription plan for a given user.
 * Automatically handles cancellations and grace periods.
 */
export async function getUserPlan(userId: string, supabase: any): Promise<any> {
  const { data: sub, error } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    console.error('Error fetching subscription in getUserPlan:', error);
  }

  const now = new Date();

  // If no subscription exists in database, return the default Free tier
  if (!sub) {
    return {
      plan: 'free',
      status: 'active',
      current_period_end: null,
      seats: 1,
    };
  }

  // Grace status is active until the current_period_end (5 days from suspension)
  if (sub.status === 'grace') {
    const periodEnd = sub.current_period_end ? new Date(sub.current_period_end) : null;
    if (periodEnd && now > periodEnd) {
      // Dynamic fallback if cron hasn't demoted them yet
      return {
        plan: 'free',
        status: 'active',
        current_period_end: null,
        seats: 1,
      };
    }
    return sub;
  }

  // Cancelled subscriptions can access features until their current period ends
  if (sub.status === 'cancelled') {
    const periodEnd = sub.current_period_end ? new Date(sub.current_period_end) : null;
    if (periodEnd && now > periodEnd) {
      return {
        plan: 'free',
        status: 'active',
        current_period_end: null,
        seats: 1,
      };
    }
    return sub;
  }

  // Halted subscriptions (directly suspended with no grace period or grace expired)
  if (sub.status === 'halted') {
    return {
      plan: 'free',
      status: 'active',
      current_period_end: null,
      seats: 1,
    };
  }

  return sub;
}

/**
 * Check if the user is allowed to perform an action based on their usage
 */
export async function isActionAllowed(
  userId: string,
  action: 'fit-score' | 'checklist',
  currentUsed: number,
  supabase: any
): Promise<{ allowed: boolean; plan: string; limit: number }> {
  const sub = await getUserPlan(userId, supabase);
  const planName = sub.plan || 'free';
  const config = PLAN_CONFIGS[planName] || PLAN_CONFIGS.free;

  const limit = action === 'fit-score' ? config.fitScoresLimit : config.checklistsLimit;
  const allowed = currentUsed < limit;

  return { allowed, plan: planName, limit };
}
