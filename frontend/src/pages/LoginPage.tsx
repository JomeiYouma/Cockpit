import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import { useLogin, useMe } from '@/hooks/useAuth';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { ApiError } from '@/api/client';

export function LoginPage() {
  const navigate = useNavigate();
  const { data, isSuccess } = useMe();
  const loginMutation = useLogin();
  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (isSuccess && data?.user) {
      navigate('/', { replace: true });
    }
  }, [isSuccess, data, navigate]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    try {
      await loginMutation.mutateAsync({ email, motDePasse });
      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
      } else {
        setFormError('Erreur inconnue lors de la connexion');
      }
    }
  };

  return (
    <div className="flex h-screen items-center justify-center bg-page p-6">
      <Card className="w-full max-w-md p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="h-10 w-10 rounded-md bg-brand-600" aria-hidden />
          <div>
            <h1 className="text-xl font-semibold text-ink-900">Cockpit</h1>
            <p className="text-sm text-ink-500">Connexion</p>
          </div>
        </div>

        {formError ? (
          <div className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {formError}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <FormField label="Email" htmlFor="email" required>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loginMutation.isPending}
            />
          </FormField>

          <FormField label="Mot de passe" htmlFor="motDePasse" required>
            <Input
              id="motDePasse"
              name="motDePasse"
              type="password"
              autoComplete="current-password"
              required
              value={motDePasse}
              onChange={(e) => setMotDePasse(e.target.value)}
              disabled={loginMutation.isPending}
            />
          </FormField>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="w-full"
            leftIcon={<LogIn className="h-4 w-4" />}
            loading={loginMutation.isPending}
            disabled={loginMutation.isPending}
          >
            Se connecter
          </Button>
        </form>

        <p className="mt-6 text-xs text-ink-400">
          Tes actions sont tracées dans le journal d'audit interne.
        </p>
      </Card>
    </div>
  );
}
