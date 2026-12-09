import { useInDetails } from '@/hooks/useInDetails';
import { Details } from '@/pages/Details';
import { Home } from '@/pages/Home';

export const App = () => {
  const details = useInDetails();

  return (
    <>
      <Home hidden={details} />
      {details && <Details />}
    </>
  );
};
