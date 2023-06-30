import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';

interface PageNameContextType {
  pagePrefix: string;
  setPagePrefix: (value: string) => void;
  pageName: string;
  setPageName: (value: string) => void;
  isPageNameEditable: boolean;
  setIsPageNameEditable: (value: boolean) => void;
}

const PageNameContext = createContext<PageNameContextType>({
  pagePrefix: '',
  setPagePrefix: () => {},
  pageName: '',
  setPageName: () => {},
  isPageNameEditable: false,
  setIsPageNameEditable: () => {},
});

export const PageNameProvider = ({ children }: { children: any }) => {
  let location = useLocation();

  const [pagePrefix, setPagePrefix] = useState<string>('');
  const [pageName, setPageName] = useState<string>('');
  const [isPageNameEditable, setIsPageNameEditable] = useState<boolean>(false);

  const value = useMemo(() => {
    return {
      pagePrefix,
      setPagePrefix,
      pageName,
      setPageName,
      isPageNameEditable,
      setIsPageNameEditable,
    };
  }, [isPageNameEditable, pageName, pagePrefix]);

  useEffect(() => {
    const isUploadsPage = /\/uploads\//.test(location.pathname);

    if (!isUploadsPage) {
      setPagePrefix('');
      setPageName('');
    }

    setIsPageNameEditable(isUploadsPage);
  }, [location]);

  return <PageNameContext.Provider value={value}>{children}</PageNameContext.Provider>;
};

export default function usePageName() {
  return useContext(PageNameContext);
}
