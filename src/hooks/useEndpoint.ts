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
          const responseText = await response.text();
          let responseData: any = null;

          if (responseText) {
            try {
              responseData = JSON.parse(responseText);
            } catch {
              if (!response.ok) {
                throw new Error(`Request failed (${response.status})`);
              }
              throw new Error('The server returned an invalid response');
            }
          }

          if (response.ok) {
            return responseData;
          }

          throw new Error(
            responseData?.error?.message ||
              responseData?.error?.toString() ||
              (responseData
                ? typeof responseData === 'string'
                  ? responseData
                  : JSON.stringify(responseData)
                : `Request failed (${response.status})`)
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
      call().catch(() => undefined);
    }
  }, []);

  return { call, data: respData, error, isLoading, loadedAt, reset };
}
