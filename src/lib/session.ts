import type { Role } from '@/types';

/**
 * The signed-in user's id and role, mirrored here by the AuthProvider so
 * services can scope queries without threading the user through every hook.
 */
export const session: { userId: string | null; role: Role } = { userId: null, role: 'student' };

export function requireUserId(): string {
  if (!session.userId) throw new Error('not_authenticated');
  return session.userId;
}
