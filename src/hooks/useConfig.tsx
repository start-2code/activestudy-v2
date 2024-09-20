import { createContext, useContext } from 'react';

import { Config } from '../types';
import useEndpoint from './useEndpoint';

type ConfigContextType = Config | null;

const ConfigContext = createContext<ConfigContextType>({} as Config);

export const ConfigProvider = ({ children }: { children: any }) => {
  const config = useEndpoint<Config>('/api/config', { method: 'POST', callOnInit: true });

  return <ConfigContext.Provider value={config.data}>{children}</ConfigContext.Provider>;
};

export default function useConfig() {
  return useContext(ConfigContext);
}
