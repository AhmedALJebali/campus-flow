import { useEffect, useState, type FormEvent } from 'react';
import { PageHeader } from '@/components/layout/AppShell';
import { Field, RadioCard, TextArea, TextInput } from '@/components/ui/form';
import { Avatar, Button, ErrorState, Skeleton } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { useOwner, useUpdateProfile } from '@/data/members';
import { useTheme } from '@/app/theme';
import { fieldErrors } from '@/lib/formErrors';

export default function SettingsPage() {
  return (
    <div className="min-h-full bg-page-alt">
      <PageHeader title="Profile & Settings" className="lg:h-[116px]" />
      <div className="flex flex-col gap-8 px-4 py-8 sm:px-8">
        <ProfileSection />
        <PreferencesSection />
      </div>
    </div>
  );
}

function ProfileSection() {
  const { owner, isLoading, error } = useOwner();
  const update = useUpdateProfile();
  const toast = useToast();
  const [form, setForm] = useState({ full_name: '', job_title: '', bio: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (owner) setForm({ full_name: owner.fullName, job_title: owner.jobTitle, bio: owner.bio ?? '' });
  }, [owner]);

  const dirty =
    !!owner && (form.full_name !== owner.fullName || form.job_title !== owner.jobTitle || form.bio !== (owner.bio ?? ''));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!owner) return;
    setErrors({});
    try {
      await update.mutateAsync({
        memberId: owner.id,
        input: { full_name: form.full_name, job_title: form.job_title, bio: form.bio.trim() || null },
      });
      toast.notify('Profile updated');
    } catch (err) {
      const r = fieldErrors(err);
      setErrors(r.fields);
      if (r.general) toast.error(err);
    }
  };

  return (
    <section aria-labelledby="profile-title" className="rounded-card bg-surface p-5 sm:p-8">
      <h2 id="profile-title" className="text-lg font-semibold text-ink-strong">
        Profile
      </h2>
      {isLoading ? (
        <Skeleton className="mt-6 h-72 max-w-[400px]" />
      ) : error || !owner ? (
        <ErrorState error={error ?? new Error('The profile could not be loaded.')} className="mt-6" />
      ) : (
        <form onSubmit={submit} className="mt-6 flex max-w-[400px] flex-col gap-5" noValidate>
          <div className="flex items-center gap-4">
            <Avatar src={owner.avatarUrl} name={owner.fullName} size={64} />
            <div>
              <p className="text-base font-semibold text-ink-strong">{owner.fullName}</p>
              <p className="text-sm text-ink-muted">@{owner.username}</p>
              {owner.email && <p className="text-sm text-ink-muted">{owner.email}</p>}
            </div>
          </div>
          <Field label="Name" error={errors.full_name}>
            {(p) => (
              <TextInput
                {...p}
                value={form.full_name}
                maxLength={80}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              />
            )}
          </Field>
          <Field label="Job title" error={errors.job_title}>
            {(p) => (
              <TextInput
                {...p}
                value={form.job_title}
                maxLength={80}
                onChange={(e) => setForm({ ...form, job_title: e.target.value })}
              />
            )}
          </Field>
          <Field label="Bio" error={errors.bio} hint={`${form.bio.length}/500`}>
            {(p) => (
              <TextArea {...p} value={form.bio} maxLength={500} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
            )}
          </Field>
          <div className="flex items-center gap-4">
            <Button type="submit" loading={update.isPending} disabled={!dirty} className="w-[216px]">
              Save Changes
            </Button>
            {dirty && <span className="text-xs text-ink-muted">Unsaved changes</span>}
          </div>
        </form>
      )}
    </section>
  );
}

function PreferencesSection() {
  const { theme, setTheme } = useTheme();
  return (
    <section aria-labelledby="prefs-title" className="rounded-card bg-surface p-5 sm:p-8">
      <h2 id="prefs-title" className="text-lg font-semibold text-ink-strong">
        Preferences
      </h2>
      <fieldset className="mt-6">
        <legend className="mb-4 text-sm font-semibold tracking-[-0.02em] text-ink-strong">Theme</legend>
        <div className="flex flex-col gap-4 sm:flex-row sm:gap-8">
          <RadioCard name="theme" value="light" label="Light" checked={theme === 'light'} onChange={() => setTheme('light')} />
          <RadioCard name="theme" value="dark" label="Dark" checked={theme === 'dark'} onChange={() => setTheme('dark')} />
        </div>
      </fieldset>
    </section>
  );
}
