import HomePage from './components/pages/HomePage';

export interface Route {
  title?: string;
  icon?: any;
  path: string;
  element?: any;
  errorElement?: any;
}

const routes: Route[] = [
  {
    title: 'Home',
    path: '/',
    element: <HomePage />,
  },
  {
    path: '*',
  },
];

export default routes;
