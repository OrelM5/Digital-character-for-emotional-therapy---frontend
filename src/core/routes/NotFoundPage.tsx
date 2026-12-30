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
      className="min-h-screen bg-gradient-to-br from-therapy-soft via-brand-50 to-white flex items-center justify-center p-4"
    >
      <Card padding="lg" className="w-full max-w-md text-center shadow-lg border-gray-100">
        <div className="w-14 h-14 bg-therapy-soft text-therapy-medium rounded-2xl flex items-center justify-center mx-auto mb-4">
          <FileQuestion className="w-7 h-7" />
        </div>
        <p className="text-xs font-semibold text-therapy-medium mb-1">שגיאה 404</p>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">העמוד לא נמצא</h1>
        <p className="text-sm text-gray-600 mb-6">
          הכתובת שביקשת אינה קיימת במערכת או שהועברה למיקום אחר.
        </p>
        <Button as={Link} to={destination} fullWidth icon={<ArrowRight className="w-4 h-4" />}>
          {actionLabel}
        </Button>
      </Card>
    </div>
  );
}
