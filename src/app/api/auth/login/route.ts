import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyPassword, setAuthCookie, logAuditEvent } from '@/lib/auth';
import { isRetiredPassword } from '@/lib/retired-passwords';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const { email, password } = await request.json();

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }

    const cleanEmail = email.trim().toLowerCase();

    let user;
    try {
      user = await prisma.user.findUnique({
        where: { email: cleanEmail },
        include: {
          userRoles: { include: { role: true } },
          organisationUsers: { include: { organisation: true } },
        },
      });
    } catch (dbErr: any) {
      console.error('Prisma query error during login:', dbErr);
      return NextResponse.json({ error: 'Sign-in is temporarily unavailable. Please try again.' }, { status: 503 });
    }

    if (!user || !user.isActive) {
      return NextResponse.json({ error: 'Invalid credentials or inactive account' }, { status: 401 });
    }

    if (!user.passwordHash) {
      return NextResponse.json({ error: 'Password not configured for this account' }, { status: 401 });
    }

    let isValid = false;
    try {
      isValid = await verifyPassword(password, user.passwordHash);
    } catch (pwdErr: any) {
      console.error('Password verification error:', pwdErr);
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    if (isValid && isRetiredPassword(password)) {
      await logAuditEvent(cleanEmail, 'FAILED_LOGIN', 'USER', 'Blocked sign-in with a published password', user.id);
      return NextResponse.json(
        { error: 'This password was made public and no longer works. Ask your administrator for a new one.' },
        { status: 403 }
      );
    }

    if (!isValid) {
      await logAuditEvent(cleanEmail, 'FAILED_LOGIN', 'USER', 'Invalid password attempt', user.id);
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    const roles = (user.userRoles || [])
      .map((ur: any) => ur?.role?.code)
      .filter(Boolean) as string[];

    if (roles.length === 0) {
      roles.push('LEARNER');
    }

    const orgId = user.organisationUsers?.[0]?.organisationId || null;

    const payload = {
      userId: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      roles,
      organisationId: orgId,
    };

    await setAuthCookie(payload);
    await logAuditEvent(user.email, 'USER_LOGIN', 'USER', `Successful login for ${user.firstName} ${user.lastName}`, user.id);

    return NextResponse.json({
      success: true,
      roles,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        roles,
        organisationId: orgId,
      },
    });
  } catch (error: any) {
    console.error('Login error:', error);
    return NextResponse.json(
      { error: 'Sign-in failed. Please try again.' },
      { status: 500 }
    );
  }
}
