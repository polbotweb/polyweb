import { describe, it, expect, vi, beforeEach } from 'vitest';

const getSessionMock = vi.fn();
const getFullOrganizationMock = vi.fn();
const listInvitationsMock = vi.fn();
const dbRowsMock = vi.fn();

vi.mock('@/lib/auth', () => ({
  auth: {
    api: {
      getSession: (...args: unknown[]) => getSessionMock(...args),
      getFullOrganization: (...args: unknown[]) => getFullOrganizationMock(...args),
      listInvitations: (...args: unknown[]) => listInvitationsMock(...args),
    },
  },
}));

vi.mock('@database/drizzle', () => ({
  getDrizzle: () => ({
    select: () => ({
      from: () => ({
        where: () => dbRowsMock(),
      }),
    }),
  }),
}));

import { fetchOrgInvitations } from '@/lib/auth-data';

describe('fetchOrgInvitations (supervision Super-Admin)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('bascule sur Drizzle pour un administrateur global supervisant une organisation dont il n est pas membre', async () => {
    getSessionMock.mockResolvedValue({ user: { id: 'admin-1', role: 'admin' } });
    getFullOrganizationMock.mockRejectedValue(new Error('User is not a member of the organization'));
    const expiresAt = new Date('2026-12-31T00:00:00.000Z');
    dbRowsMock.mockResolvedValue([
      {
        id: 'inv-1',
        organizationId: 'org-1',
        email: 'invite@annecy.example',
        role: null,
        status: 'pending',
        expiresAt,
        inviterId: 'owner-1',
      },
    ]);

    const result = await fetchOrgInvitations(new Headers(), 'org-1');

    expect(listInvitationsMock).not.toHaveBeenCalled();
    expect(result).toEqual([
      {
        id: 'inv-1',
        organizationId: 'org-1',
        email: 'invite@annecy.example',
        role: 'member',
        status: 'pending',
        expiresAt,
        inviterId: 'owner-1',
      },
    ]);
  });

  it('refuse toujours un utilisateur non-admin hors organisation', async () => {
    getSessionMock.mockResolvedValue({ user: { id: 'user-1', role: 'user' } });
    getFullOrganizationMock.mockRejectedValue(new Error('User is not a member of the organization'));

    await expect(fetchOrgInvitations(new Headers(), 'org-1')).rejects.toThrow('Organization not found');
  });
});
