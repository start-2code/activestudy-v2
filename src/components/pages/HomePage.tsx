import { useEffect } from 'react';

export default function HomePage() {
  useEffect(() => {
    fetch('/api/convert-pdf');
  }, []);

  return <div>Home page</div>;
}
