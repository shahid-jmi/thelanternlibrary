import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { KeyRound, LockKeyhole } from 'lucide-react';
import { changePassword } from '@/app/api/auth';
import { getErrorMessage } from '@/app/api/client';
import { useAuth } from '@/app/auth/AuthContext';
import { validateConfirmPassword, validatePassword, validateRequired } from '@/app/lib/validation';
import { useValidatedField } from '@/app/lib/useValidatedField';
import PageFrame from '@/app/components/PageFrame';
import StatusMessage from '@/app/components/StatusMessage';
import { FieldInput } from '@/app/components/FormField';
import { AdminFormHeader, FormActions, FormCard, FormSection } from '@/app/components/FormLayout';
import { Button } from '@/app/components/ui';

export default function AdminChangePasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { mustChangePassword, completePasswordChange } = useAuth();

  const currentPassword = useValidatedField(validateRequired);
  const newPassword = useValidatedField(validatePassword);
  const confirmPassword = useValidatedField(validateConfirmPassword(newPassword.value));
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const errors = [
      currentPassword.validateNow(),
      newPassword.validateNow(),
      confirmPassword.validateNow(),
    ];
    if (errors.some(Boolean)) return;

    setError('');
    setSubmitting(true);
    try {
      const token = await changePassword(currentPassword.value, newPassword.value);
      completePasswordChange(token);
      navigate('/admin/dashboard', { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError) || t('error.generic'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageFrame compact>
      <div className="max-w-3xl">
        <AdminFormHeader icon={KeyRound} tone="ink" title={t('admin.changePassword.title')} />
        {mustChangePassword && (
          <div className="mb-6">
            <StatusMessage>{t('admin.changePassword.forcedNotice')}</StatusMessage>
          </div>
        )}

        <FormCard onSubmit={submit}>
          <FormSection
            single
            icon={LockKeyhole}
            title={t('admin.changePassword.sectionCurrent')}
            description={t('admin.changePassword.sectionCurrentHint')}
          >
            <FieldInput
              id="change-password-current"
              type="password"
              autoComplete="current-password"
              label={t('admin.changePassword.currentPassword')}
              value={currentPassword.value}
              onChange={currentPassword.onChange}
              onBlur={currentPassword.onBlur}
              error={currentPassword.error ? t(currentPassword.error) : undefined}
            />
          </FormSection>
          <FormSection
            single
            icon={KeyRound}
            title={t('admin.changePassword.sectionNew')}
            description={t('admin.changePassword.sectionNewHint')}
          >
            <FieldInput
              id="change-password-new"
              type="password"
              autoComplete="new-password"
              label={t('admin.changePassword.newPassword')}
              value={newPassword.value}
              onChange={newPassword.onChange}
              onBlur={newPassword.onBlur}
              error={newPassword.error ? t(newPassword.error) : undefined}
            />
            <FieldInput
              id="change-password-confirm"
              type="password"
              autoComplete="new-password"
              label={t('admin.changePassword.confirmPassword')}
              value={confirmPassword.value}
              onChange={confirmPassword.onChange}
              onBlur={confirmPassword.onBlur}
              error={confirmPassword.error ? t(confirmPassword.error) : undefined}
            />
          </FormSection>
          <FormActions error={error}>
            <Button variant="ember" loading={submitting}>
              {t('admin.changePassword.submit')}
            </Button>
            {!mustChangePassword && (
              <Button type="button" variant="outline" onClick={() => navigate('/admin/dashboard')}>
                {t('admin.form.cancel')}
              </Button>
            )}
          </FormActions>
        </FormCard>
      </div>
    </PageFrame>
  );
}
