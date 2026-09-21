import { createContext, useContext } from 'react';

import { Role } from '../types';
import useEndpoint from './useEndpoint';

interface RoleContextType {
  role: Role;
  isLoading?: boolean;
}

const RoleContext = createContext<RoleContextType>({
  role: 'student',
});

export const RoleProvider = ({ children }: { children: any }) => {
  const { data, isLoading } = useEndpoint<{ data: { role: Role } }>('/api/me', { callOnInit: true });
  const value = { role: data?.data?.role || 'student', isLoading };

  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
};

export default function useRole() {
  return useContext(RoleContext);
}
