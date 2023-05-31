import { useCallback, useEffect, useState } from 'react';

interface CallOpts extends Record<string, any> {
  url?: string;
  data?: any;
}

interface Opts extends RequestInit {
  callOnInit?: boolean;
  onFetch?: (data: any) => void;
}

const defaultOpts = {};

export default function useEndpoint<DataType = any>(
  url: string = '',
  { callOnInit = false, onFetch, ...opts }: Opts = defaultOpts
) {
  const [respData, setRespData] = useState<DataType | null>(null);
  const [error, setError] = useState<Error | string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadedAt, setLoadedAt] = useState<null | number>(null);

  const call = useCallback(
    async ({ url: finalUrl = url, data }: CallOpts = defaultOpts) => {
      setIsLoading(true);
      setError(null);

      const finalOpts = {
        ...opts,
        headers: {
          ...(data instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
          ...opts?.headers,
        },
        credentials: 'include' as RequestCredentials,
        ...(data ? { body: data instanceof FormData ? data : JSON.stringify(data) } : {}),
      };

      console.debug(`fetch('${finalUrl}', ${JSON.stringify(finalOpts, null, 2)})`);

      return fetch(finalUrl, finalOpts)
        .then(async (response) => {
          const data = await response.json();

          if (response.ok) {
            return data;
          }

          throw new Error(
            data?.error?.message ||
              data?.error?.toString() ||
              (data ? (typeof data === 'string' ? data : JSON.stringify(data)) : 'Something went wrong')
          );
        })
        .then((data) => {
          setRespData(data);
          setIsLoading(false);
          setLoadedAt(Date.now());

          onFetch && onFetch(data);

          return data;
        })
        .catch((error) => {
          setError(error);
          setIsLoading(false);
          setLoadedAt(Date.now());

          throw error;
        });
    },
    [opts, url]
  );

  const reset = useCallback(() => {
    setRespData(null);
    setError(null);
  }, []);

  useEffect(() => {
    if (callOnInit) {
      call().then();
    }
  }, []);

  return { call, data: respData, error, isLoading, loadedAt, reset };
}
