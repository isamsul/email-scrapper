import type { Metadata } from 'next';
import { AuthBoundary } from '@/components/layout/auth-boundary';
import { PageHeader } from '@/components/layout/page-header';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDateTime } from '@/lib/format';
import { ProfileForm } from '@/modules/users/components/profile-form';
import { ChangePasswordForm } from '@/modules/users/components/change-password-form';
import { SignOutEverywhere } from '@/modules/users/components/sign-out-everywhere';
import { getMe } from '@/modules/users/users.queries';

export const metadata: Metadata = { title: 'Account' };

export default async function AccountPage() {
  const { data: me } = await getMe();
  return (
    <AuthBoundary>
      <PageHeader title="Account" />
      <div className="grid gap-6 lg:grid-cols-[20rem_1fr]">
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
            <Avatar name={me.name} size="lg" />
            <div>
              <p className="font-semibold">{me.name}</p>
              <p className="text-sm text-muted-foreground">{me.email}</p>
            </div>
            <Badge tone={me.role === 'ADMIN' ? 'primary' : 'neutral'}>
              {me.role === 'ADMIN' ? 'Admin' : 'User'}
            </Badge>
            <p className="text-xs text-muted-foreground">Member since {formatDateTime(me.createdAt)}</p>
          </CardContent>
        </Card>
        <div className="grid gap-6">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Profile</CardTitle>
                <CardDescription>Your name and the email you sign in with.</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <ProfileForm name={me.name} email={me.email} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Password</CardTitle>
                <CardDescription>Changing it signs you out on every device.</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <ChangePasswordForm />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Sessions</CardTitle>
                <CardDescription>
                  Lost a laptop or signed in on a shared computer? End every session.
                </CardDescription>
              </div>
              <SignOutEverywhere />
            </CardHeader>
          </Card>
        </div>
      </div>
    </AuthBoundary>
  );
}
