/** Fields of a user that are safe to expose. Never include passwordHash. */
export const publicUserSelect = { id: true, name: true, email: true, avatarUrl: true } as const;
