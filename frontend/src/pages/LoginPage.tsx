import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import { startGoogleLogin } from '@/api/auth';
import { useMe } from '@/hooks/useAuth';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

export function LoginPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { data, isSuccess } = useMe();
  const [error] = useState(() => searchParams.get('error'));

  useEffect(() => {
    if (isSuccess && data?.user) {
      navigate('/', { replace: true });
    }
  }, [isSuccess, data, navigate]);

  return (
    <div className="flex h-screen items-center justify-center bg-page p-6">
      <Card className="w-full max-w-md p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="h-10 w-10 rounded-md bg-brand-600" aria-hidden />
          <div>
            <h1 className="text-xl font-semibold text-ink-900">CRM Atelier 21</h1>
            <p className="text-sm text-ink-500">Connexion équipe interne</p>
          </div>
        </div>

        {error ? (
          <div className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <strong>Échec de connexion : </strong>
            {decodeURIComponent(error)}
          </div>
        ) : null}

        <p className="mb-6 text-sm text-ink-600">
          Connecte-toi avec ton compte Google Atelier 21. L'application demandera l'autorisation
          d'envoyer des mails en ton nom — c'est nécessaire pour le module Gmail.
        </p>

        <Button
          variant="primary"
          size="lg"
          className="w-full"
          leftIcon={<LogIn className="h-4 w-4" />}
          onClick={startGoogleLogin}
        >
          Se connecter avec Google
        </Button>

        <p className="mt-6 text-xs text-ink-400">
          En te connectant tu acceptes que tes interactions soient tracées dans l'audit log
          interne du CRM.
        </p>
      </Card>
    </div>
  );
}
