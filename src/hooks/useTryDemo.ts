import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { publicApi } from '@/api';
import { ROUTES } from '@/constants';
import { toast } from '@/hooks/useToast';
import { DEMO_UNAVAILABLE_MESSAGE, saveDemoSession } from '@/lib/demoSession';
import { resetWorkspaceCache } from '@/lib/queryClient';
import { getErrorMessage } from '@/types/api';

export function useTryDemo() {
  const navigate = useNavigate();
  const [startingDemo, setStartingDemo] = useState(false);

  const startDemo = async () => {
    if (startingDemo) return;
    setStartingDemo(true);
    try {
      const session = await publicApi.createDemoSession();
      resetWorkspaceCache();
      saveDemoSession({ token: session.token, expiresAt: session.expiresAt });
      navigate(ROUTES.DASHBOARD);
    } catch (err) {
      toast.error(getErrorMessage(err, DEMO_UNAVAILABLE_MESSAGE));
    } finally {
      setStartingDemo(false);
    }
  };

  return { startDemo, startingDemo };
}
