import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { KeyRound, Shield, UserRound } from 'lucide-react';
import { ADMIN_ROLES, type AdminRole } from '@/app/api/types';
import { getErrorMessage } from '@/app/api/client';
import { useCreateAdmin } from '@/app/queries/admins';
import { validateConfirmPassword, validateEmail, validatePassword } from '@/app/lib/validation';
import { useValidatedField } from '@/app/lib/useValidatedField';
import PageFrame from '@/app/components/PageFrame';
import { FieldInput, FieldSelect } from '@/app/components/FormField';
import { AdminFormHeader, FormActions, FormCard, FormSection } from '@/app/components/FormLayout';
import { Button } from '@/app/components/ui';

export default function AdminCreateAdminPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const createAdmin = useCreateAdmin();

  const email = useValidatedField(validateEmail);
  const password = useValidatedField(validatePassword);
  const confirmPassword = useValidatedField(validateConfirmPassword(password.value));
  const [role, setRole] = useState<AdminRole>('admin');
  const [error, setError] = useState('');

  const goBack = () => navigate('/admin/admins');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const errors = [email.validateNow(), password.validateNow(), confirmPassword.validateNow()];
    if (errors.some(Boolean)) return;

    setError('');
    try {
      await createAdmin.mutateAsync({ email: email.value, password: password.value, role });
      goBack();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    }
  };

  return (
    <PageFrame compact>
      <div className="max-w-3xl">
        <AdminFormHeader icon={Shield} tone="ink" title={t('admin.admins.addAdmin')} />

        <FormCard onSubmit={submit}>
          <FormSection
            single
            icon={UserRound}
            title={t('admin.admins.sectionAccount')}
            description={t('admin.admins.sectionAccountHint')}
          >
            <FieldInput
              id="new-admin-email"
              type="email"
              autoComplete="email"
              label={t('admin.admins.email')}
              value={email.value}
              onChange={email.onChange}
              onBlur={email.onBlur}
              error={email.error ? t(email.error) : undefined}
            />
            <FieldSelect
              id="new-admin-role"
              label={t('admin.admins.role')}
              value={role}
              onChange={(value) => setRole(value as AdminRole)}
            >
              {ADMIN_ROLES.map((item) => (
                <option key={item} value={item}>
                  {t(`admin.admins.role.${item}`)}
                </option>
              ))}
            </FieldSelect>
          </FormSection>
          <FormSection
            single
            icon={KeyRound}
            title={t('admin.admins.sectionPassword')}
            description={t('admin.admins.sectionPasswordHint')}
          >
            <FieldInput
              id="new-admin-password"
              type="password"
              autoComplete="new-password"
              label={t('admin.admins.password')}
              value={password.value}
              onChange={password.onChange}
              onBlur={password.onBlur}
              error={password.error ? t(password.error) : undefined}
            />
            <FieldInput
              id="new-admin-confirm-password"
              type="password"
              autoComplete="new-password"
              label={t('admin.admins.confirmPassword')}
              value={confirmPassword.value}
              onChange={confirmPassword.onChange}
              onBlur={confirmPassword.onBlur}
              error={confirmPassword.error ? t(confirmPassword.error) : undefined}
            />
          </FormSection>
          <FormActions error={error}>
            <Button variant="ember" loading={createAdmin.isPending}>
              {t('admin.admins.save')}
            </Button>
            <Button type="button" variant="outline" onClick={goBack}>
              {t('admin.admins.cancel')}
            </Button>
          </FormActions>
        </FormCard>
      </div>
    </PageFrame>
  );
}
