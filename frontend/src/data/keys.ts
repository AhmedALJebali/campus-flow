export const qk = {
  settings: ['settings'] as const,
  owner: ['owner'] as const,
  tasks: {
    all: ['tasks'] as const,
    list: () => ['tasks', 'list'] as const,
    byNumber: (n: number) => ['tasks', 'number', n] as const,
  },
  courses: {
    all: ['courses'] as const,
    list: () => ['courses', 'list'] as const,
    byId: (id: string) => ['courses', 'id', id] as const,
  },
};
