import { createContext, useContext, useMemo, useState } from 'react';

interface PageNameContextType {
  pageName: string;
  setPageName: (value: string) => void;
}

const PageNameContext = createContext<PageNameContextType>({
  pageName: '',
  setPageName: () => {},
});

export const PageNameProvider = ({ children }: { children: any }) => {
  const [pageName, setPageName] = useState<string>('');

  const value = useMemo(() => {
    return {
      pageName,
      setPageName,
    };
  }, [pageName, setPageName]);

  return <PageNameContext.Provider value={value}>{children}</PageNameContext.Provider>;
};

export default function usePageName() {
  return useContext(PageNameContext);
}
