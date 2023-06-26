import { useEffect } from 'react';

import usePageName from '../../hooks/usePageName';

export default function ErrorPage() {
  const { setPageName } = usePageName();

  useEffect(() => {
    setPageName('404 Page Not Found');
  }, []);

  return <div>404 Page Not Found</div>;
}
