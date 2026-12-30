import { Link } from 'react-router-dom';
import { FileQuestion, ArrowRight } from 'lucide-react';
import { useAuthStore } from '@/core/store/useAuthStore';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

export function NotFoundPage() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const destination = isAuthenticated ? '/patients' : '/login';
  const actionLabel = isAuthenticated ? 'חזרה לרשימת המטופלים' : 'חזרה למסך ההתחברות';

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-canvas flex items-center justify-center p-4"
    >
      <Card padding="lg" className="w-full max-w-md space-y-5 shadow-elevated">
        <div className="flex items-center gap-3">
          <FileQuestion className="w-6 h-6 text-therapy-ink shrink-0" aria-hidden="true" />
          <h1 className="text-2xl font-semibold text-ink">404 · העמוד לא נמצא</h1>
        </div>
        <p className="text-sm text-ink-muted leading-relaxed">
          הכתובת שביקשת אינה קיימת במערכת או שהועברה למיקום אחר.
        </p>
        <Button as={Link} to={destination} size="lg" fullWidth icon={<ArrowRight className="w-4 h-4" />}>
          {actionLabel}
        </Button>
      </Card>
    </div>
  );
}
