'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Shield,
  BookOpen,
  Award,
  User,
  LogOut,
  Menu,
  X,
  CheckCircle,
  ChevronDown,
} from 'lucide-react';

interface NavbarProps {
  currentUser?: {
    userId: string;
    email: string;
    firstName: string;
    lastName: string;
    roles: string[];
    organisationId?: string | null;
  } | null;
}

function navActive(pathname: string, href: string) {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export const Navbar: React.FC<NavbarProps> = ({ currentUser }) => {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [coursesOpen, setCoursesOpen] = useState(false);
  const coursesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (coursesRef.current && !coursesRef.current.contains(e.target as Node)) {
        setCoursesOpen(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setCoursesOpen(false);
    setUserDropdownOpen(false);
  }, [pathname]);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  };

  const roles = Array.isArray(currentUser?.roles) ? currentUser.roles : [];
  const isFacilitator = roles.includes('FACILITATOR') || roles.includes('SUPER_ADMIN');
  const isAdmin = roles.some((r) =>
    [
      'SUPER_ADMIN',
      'PROGRAMME_DIRECTOR',
      'OPERATIONS_MANAGER',
      'LMS_ADMIN',
      'PROGRAMME_MANAGER',
      'FINANCE_OFFICER',
    ].includes(r)
  );

  const coursesActive = ['/courses', '/course-packs', '/request-custom', '/certifications'].some(
    (p) => navActive(pathname, p)
  );

  return (
    <header className="sticky top-0 z-50 glass-nav">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-[4.25rem]">
          <Link href="/" className="flex items-center shrink-0">
            <img
              src="/sadi-logo-solid.png"
              alt="Southern Africa Development Institute"
              className="sadi-logo h-10 sm:h-11 w-auto max-w-[220px] object-contain object-left"
            />
          </Link>

          {/* Desktop — lg and up */}
          <nav className="hidden md:flex items-center gap-1">
            <Link
              href="/"
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                navActive(pathname, '/')
                  ? 'text-brand-navy bg-brand-surface'
                  : 'text-slate-700 hover:text-brand-navy hover:bg-brand-surface'
              }`}
            >
              Home
            </Link>
            <div className="relative" ref={coursesRef}>
              <button
                type="button"
                onClick={() => setCoursesOpen((o) => !o)}
                className={`px-3 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-1 transition-colors ${
                  coursesActive
                    ? 'text-brand-navy bg-brand-surface'
                    : 'text-slate-700 hover:text-brand-navy hover:bg-brand-surface'
                }`}
              >
                Courses
                <ChevronDown className={`w-4 h-4 transition-transform ${coursesOpen ? 'rotate-180' : ''}`} />
              </button>
              {coursesOpen && (
                <div className="absolute left-0 mt-2 w-56 rounded-xl border border-brand-line bg-white shadow-lg py-2 z-50">
                  <Link
                    href="/courses"
                    className="block px-4 py-2.5 text-sm text-slate-700 hover:bg-brand-surface hover:text-brand-navy"
                  >
                    Catalogue
                  </Link>
                  <Link
                    href="/course-packs"
                    className="block px-4 py-2.5 text-sm text-slate-700 hover:bg-brand-surface hover:text-brand-navy"
                  >
                    Course Packs
                  </Link>
                  <Link
                    href="/request-custom"
                    className="block px-4 py-2.5 text-sm text-slate-700 hover:bg-brand-surface hover:text-brand-navy"
                  >
                    In-House Training
                  </Link>
                  <Link
                    href="/certifications"
                    className="block px-4 py-2.5 text-sm text-slate-700 hover:bg-brand-surface hover:text-brand-navy"
                  >
                    Certifications
                  </Link>
                </div>
              )}
            </div>

            <Link
              href="/about"
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                navActive(pathname, '/about')
                  ? 'text-brand-navy bg-brand-surface'
                  : 'text-slate-700 hover:text-brand-navy hover:bg-brand-surface'
              }`}
            >
              About Us
            </Link>
            <Link
              href="/verify"
              className={`px-3 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-1.5 transition-colors ${
                navActive(pathname, '/verify')
                  ? 'text-brand-navy bg-brand-surface'
                  : 'text-slate-700 hover:text-brand-navy hover:bg-brand-surface'
              }`}
            >
              <CheckCircle className="w-4 h-4 text-brand-sageDeep" />
              Verify
            </Link>
          </nav>

          <div className="hidden md:flex items-center gap-2">
            {currentUser ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white border border-brand-line hover:border-brand-navy/30 transition-colors"
                >
                  <div className="w-8 h-8 rounded-full bg-brand-sage/40 border border-brand-sage text-brand-navy flex items-center justify-center font-semibold text-sm">
                    {currentUser.firstName?.[0] || 'U'}
                    {currentUser.lastName?.[0] || ''}
                  </div>
                  <div className="text-left">
                    <p className="text-xs font-semibold text-brand-navy">
                      {currentUser.firstName} {currentUser.lastName}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {(roles[0] || 'LEARNER').replace(/_/g, ' ')}
                    </p>
                  </div>
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                </button>

                {userDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-64 rounded-2xl shadow-xl py-2 z-50 border border-brand-line bg-white">
                    <div className="px-4 py-2 border-b border-brand-line">
                      <p className="text-xs text-slate-500">Signed in as</p>
                      <p className="text-xs font-semibold text-brand-navy truncate">{currentUser.email}</p>
                    </div>
                    <div className="py-1">
                      <Link
                        href="/learner/dashboard"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-brand-surface"
                      >
                        <BookOpen className="w-4 h-4" />
                        Learner Dashboard
                      </Link>
                      {isFacilitator && (
                        <Link
                          href="/facilitator/dashboard"
                          onClick={() => setUserDropdownOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-brand-surface"
                        >
                          <User className="w-4 h-4" />
                          Facilitator Portal
                        </Link>
                      )}
                      {isAdmin && (
                        <Link
                          href="/admin/dashboard"
                          onClick={() => setUserDropdownOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-sm font-semibold text-brand-navy hover:bg-brand-surface"
                        >
                          <Shield className="w-4 h-4" />
                          Admin Hub
                        </Link>
                      )}
                      <Link
                        href="/learner/certificates"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-brand-surface"
                      >
                        <Award className="w-4 h-4" />
                        My Certificates
                      </Link>
                    </div>
                    <div className="pt-1 border-t border-brand-line">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-rose-500 hover:bg-rose-50"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <a
                  href="/login"
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:text-brand-navy transition-colors"
                >
                  Sign in
                </a>
                <a
                  href="/register"
                  className="btn-primary !py-2.5 !px-5 text-sm"
                  onClick={(e) => {
                    e.preventDefault();
                    window.location.assign('/register');
                  }}
                >
                  Register
                </a>
              </div>
            )}
          </div>

          {/* Hamburger below lg */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-brand-surface"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-brand-line px-4 pt-2 pb-6 space-y-1 shadow-md">
          <Link href="/" className="block py-2.5 px-2 text-slate-700 hover:text-brand-navy font-medium">
            Home
          </Link>
          <p className="px-2 pt-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Courses
          </p>
          <Link href="/courses" className="block py-2.5 px-2 text-slate-700 hover:text-brand-navy">
            Catalogue
          </Link>
          <Link href="/course-packs" className="block py-2.5 px-2 text-slate-700 hover:text-brand-navy">
            Course Packs
          </Link>
          <Link href="/request-custom" className="block py-2.5 px-2 text-slate-700 hover:text-brand-navy">
            In-House Training
          </Link>
          <Link href="/certifications" className="block py-2.5 px-2 text-slate-700 hover:text-brand-navy">
            Certifications
          </Link>
          <Link href="/about" className="block py-2.5 px-2 text-slate-700 hover:text-brand-navy">
            About Us
          </Link>
          <Link href="/verify" className="block py-2.5 px-2 text-slate-700 hover:text-brand-navy">
            Verify
          </Link>

          {currentUser ? (
            <div className="pt-4 border-t border-brand-line space-y-2">
              <p className="text-xs text-slate-500 px-2">Signed in as {currentUser.email}</p>
              <Link
                href="/learner/dashboard"
                className="block text-sm text-brand-navy font-medium px-2 py-1"
              >
                Learner Dashboard
              </Link>
              {isAdmin && (
                <Link href="/admin/dashboard" className="block text-sm font-semibold text-brand-navy px-2 py-1">
                  Admin Hub
                </Link>
              )}
              <button type="button" onClick={handleLogout} className="block text-sm text-rose-500 px-2 pt-2 font-medium">
                Sign Out
              </button>
            </div>
          ) : (
            <div className="pt-4 border-t border-brand-line flex flex-col gap-2">
              <a
                href="/login"
                className="w-full text-center py-2.5 rounded-[10px] text-brand-navy border border-brand-line font-medium"
              >
                Sign in
              </a>
              <a
                href="/register"
                className="btn-primary w-full text-center"
                onClick={(e) => {
                  e.preventDefault();
                  window.location.assign('/register');
                }}
              >
                Register
              </a>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
