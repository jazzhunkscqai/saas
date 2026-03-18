import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export enum UserRole {
  MASTER_ADMIN = 'master_admin',
  SUPER_ADMIN = 'super_admin',
  BRANCH_MANAGER = 'branch_manager',
  COUNSELOR = 'counselor',
  ACCOUNTS = 'accounts',
  LOGISTICS = 'logistics',
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  businessId?: string;
  branchId?: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  limitedAccess: boolean;
  login: (user: User, token: string, limitedAccess?: boolean) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      limitedAccess: false,
      login: (user, token, limitedAccess = false) => set({ user, token, isAuthenticated: true, limitedAccess }),
      logout: () => set({ user: null, token: null, isAuthenticated: false, limitedAccess: false }),
    }),
    {
      name: 'auth-storage',
    }
  )
);
