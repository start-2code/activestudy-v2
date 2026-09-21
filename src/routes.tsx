import LandingPage from './components/pages/LandingPage';
import HomePage from './components/pages/HomePage';
import TemplatePage from './components/pages/TemplatePage';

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
    element: <LandingPage isSignedIn />,
  },
  {
    title: 'Dashboard',
    path: '/dashboard',
    element: <HomePage />,
  },
  {
    title: 'Activity',
    path: '/uploads/:id',
    element: <TemplatePage />,
  },
  {
    path: '*',
  },
];

export default routes;
