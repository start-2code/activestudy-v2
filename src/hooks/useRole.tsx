import { createContext, useContext, useMemo } from 'react';
import useLocalStorageState from 'use-local-storage-state';

export type Role = 'teacher' | 'student';

interface RoleContextType {
  role?: Role;
  setRole?: (value: any) => void;
}

const RoleContext = createContext<RoleContextType>({});

export const RoleProvider = ({ children }: { children: any }) => {
  const [role, setRole] = useLocalStorageState<Role>('role', {
    defaultValue: 'teacher',
  });

  const value = useMemo(() => {
    return {
      role,
      setRole,
    };
  }, [role, setRole]);

  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
};

export default function useRole() {
  return useContext(RoleContext);
}
