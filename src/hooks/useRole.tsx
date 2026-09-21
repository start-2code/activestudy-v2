import { createContext, useContext, useEffect, useMemo, useState } from 'react';

import { Role } from '../types';
import useEndpoint from './useEndpoint';

interface RoleContextType {
  role: Role;
  accountRole: Role;
  isStudentPreview: boolean;
  setStudentPreview: (enabled: boolean) => void;
  isLoading?: boolean;
}

const RoleContext = createContext<RoleContextType>({
  role: 'student',
  accountRole: 'student',
  isStudentPreview: false,
  setStudentPreview: () => {},
});

export const RoleProvider = ({ children }: { children: any }) => {
  const { data, isLoading } = useEndpoint<{ data: { role: Role } }>('/api/me', { callOnInit: true });
  const accountRole = data?.data?.role || 'student';
  const [isStudentPreview, setStudentPreview] = useState(false);

  useEffect(() => {
    if (accountRole !== 'teacher') {
      setStudentPreview(false);
    }
  }, [accountRole]);

  const value = useMemo(
    () => ({
      role: accountRole === 'teacher' && isStudentPreview ? ('student' as Role) : accountRole,
      accountRole,
      isStudentPreview: accountRole === 'teacher' && isStudentPreview,
      setStudentPreview,
      isLoading,
    }),
    [accountRole, isLoading, isStudentPreview]
  );

  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
};

export default function useRole() {
  return useContext(RoleContext);
}
