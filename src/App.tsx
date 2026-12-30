import { useEffect } from 'react';
import { AppRouter } from '@/core/routes/AppRouter';
import {
  usePreferencesStore,
  applyPreferencesToDocument,
} from '@/core/store/usePreferencesStore';

export default function App() {
  const theme = usePreferencesStore((state) => state.theme);
  const fontSize = usePreferencesStore((state) => state.fontSize);

  useEffect(() => {
    applyPreferencesToDocument(theme, fontSize);
  }, [theme, fontSize]);

  return <AppRouter />;
}
