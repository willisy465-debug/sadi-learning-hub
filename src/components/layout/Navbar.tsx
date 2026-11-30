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
  Search,
  Home,
} from 'lucide-react';

interface NavbarProps {
  topics?: { name: string; slug: string; count: number }[];
  currentUser?: {
    userId: string;
    email: string;
    firstName: string;
    lastName: string;
    roles: string[];
    organisationId?: string | null;
  } | null;
}

export function isClassroom(pathname: string) {
  return /^\/learner\/courses\/[^/]+\/learn\/?$/.test(pathname);
}

function navActive(pathname: string, href: string) {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export const Navbar: React.FC<NavbarProps> = ({ currentUser, topics = [] }) => {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [coursesOpen, setCoursesOpen] = useState(false);
  const [search, setSearch] = useState('');
  const userRef = useRef<HTMLDivElement>(null);
  const coursesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (coursesRef.current && !coursesRef.current.contains(e.target as Node)) {
        setCoursesOpen(false);
      }
      if (userRef.current && !userRef.current.contains(e.target as Node)) {
        setUserDropdownOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setCoursesOpen(false);
      setUserDropdownOpen(false);
      setMobileMenuOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setCoursesOpen(false);
    setUserDropdownOpen(false);
  }, [pathname]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = search.trim();
    setMobileMenuOpen(false);
    router.push(q ? `/courses?q=${encodeURIComponent(q)}` : '/courses');
  };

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

  const showTopicBar =
    topics.length > 0 && (pathname === '/' || pathname === '/courses' || pathname.startsWith('/courses/'));

  const navLink = (href: string) =>
    `px-3 py-2 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors ${
      navActive(pathname, href) ? 'text-brand-navy' : 'text-slate-700 hover:text-brand-navy'
    }`;

  const searchForm = (id: string) => (
    <form onSubmit={handleSearch} role="search" className="relative w-full">
      <label htmlFor={id} className="sr-only">
        Search courses
      </label>
      <Search className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        id={id}
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search for a course or skill"
        className="w-full h-11 pl-11 pr-4 rounded-full bg-brand-mist border border-brand-line text-sm text-brand-ink placeholder-slate-500 focus:bg-white focus:border-brand-navy focus:outline-none"
      />
    </form>
  );

  // The classroom has its own slim header.
  if (isClassroom(pathname)) return null;

  return (
    <header className="sticky top-0 z-50 bg-white border-b border-brand-line">
      <div className="max-w-[84rem] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 lg:gap-5 h-[4.5rem]">
          <Link href="/" className="flex items-center shrink-0">
            <img
              src="/sadi-logo-solid.png"
              alt="Southern Africa Development Institute"
              className="sadi-logo h-10 sm:h-11 w-auto max-w-[220px] object-contain object-left"
            />
          </Link>

          <Link
            href="/"
            aria-current={pathname === '/' ? 'page' : undefined}
            className={`inline-flex items-center gap-1.5 min-h-[44px] ${navLink('/')}`}
          >
            <Home className="w-4 h-4" />
            Home
          </Link>

          <div className="relative hidden lg:block lg:-ml-4" ref={coursesRef}>
            <button
              type="button"
              onClick={() => setCoursesOpen((o) => !o)}
              aria-expanded={coursesOpen}
              className={`px-3 py-2 rounded-lg text-sm font-semibold inline-flex items-center gap-1 transition-colors ${
                coursesActive || coursesOpen ? 'text-brand-navy' : 'text-slate-700 hover:text-brand-navy'
              }`}
            >
              Explore
              <ChevronDown className={`w-4 h-4 transition-transform ${coursesOpen ? 'rotate-180' : ''}`} />
            </button>
            {coursesOpen && (
              <div className="absolute left-0 mt-3 w-[36rem] rounded-2xl border border-brand-line bg-white shadow-xl z-50 grid grid-cols-[1.3fr_1fr] overflow-hidden">
                <div className="p-4">
                  <p className="px-3 pb-2 text-sm font-bold text-brand-ink">Topics</p>
                  <div className="max-h-[60vh] overflow-y-auto">
                    {topics.map((t) => (
                      <Link
                        key={t.slug}
                        href={`/courses?category=${t.slug}`}
                        onClick={() => setCoursesOpen(false)}
                        className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm text-slate-700 hover:bg-brand-mist hover:text-brand-navy"
                      >
                        <span>{t.name}</span>
                        <span className="text-xs text-slate-500 tabular-nums">{t.count}</span>
                      </Link>
                    ))}
                    <Link
                      href="/courses"
                      onClick={() => setCoursesOpen(false)}
                      className="block px-3 py-2.5 rounded-lg text-sm font-semibold text-brand-navy hover:bg-brand-mist"
                    >
                      All courses
                    </Link>
                  </div>
                </div>
                <div className="p-4 bg-brand-mist">
                  <p className="px-3 pb-2 text-sm font-bold text-brand-ink">Ways to train</p>
                  {[
                    ['/course-packs', 'Course packs for teams'],
                    ['/request-custom', 'In-house training'],
                    ['/certifications', 'Certifications'],
                  ].map(([href, label]) => (
                    <Link
                      key={href}
                      href={href}
                      className="block px-3 py-2.5 rounded-lg text-sm text-slate-700 hover:bg-white hover:text-brand-navy"
                    >
                      {label}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="hidden md:block flex-1 min-w-0 max-w-2xl">{searchForm('nav-search')}</div>

          <nav className="hidden xl:flex items-center ml-auto">
            <Link href="/course-packs" className={navLink('/course-packs')}>
              For teams
            </Link>
            <Link href="/certifications" className={navLink('/certifications')}>
              Certifications
            </Link>
            <Link href="/about" className={navLink('/about')}>
              About
            </Link>
            <Link href="/verify" className={`${navLink('/verify')} inline-flex items-center gap-1.5`}>
              <CheckCircle className="w-4 h-4 text-brand-sageDeep" />
              Verify
            </Link>
          </nav>

          <div className="hidden md:flex items-center gap-2 ml-auto xl:ml-0 shrink-0">
            {currentUser ? (
              <div className="relative" ref={userRef}>
                <button
                  type="button"
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  aria-expanded={userDropdownOpen}
                  aria-label="Account menu"
                  className="flex items-center gap-1.5 p-1 rounded-full hover:bg-brand-mist transition-colors"
                >
                  <div className="w-9 h-9 rounded-full bg-brand-ink text-white flex items-center justify-center font-semibold text-sm">
                    {currentUser.firstName?.[0] || 'U'}
                    {currentUser.lastName?.[0] || ''}
                  </div>
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                </button>

                {userDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-64 rounded-2xl shadow-xl py-2 z-50 border border-brand-line bg-white">
                    <div className="px-4 py-2 border-b border-brand-line">
                      <p className="text-sm font-bold text-brand-ink truncate">
                        {currentUser.firstName} {currentUser.lastName}
                      </p>
                      <p className="text-xs text-slate-500 truncate">{currentUser.email}</p>
                    </div>
                    <div className="py-1">
                      <Link
                        href="/learner/dashboard"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-brand-surface"
                      >
                        <BookOpen className="w-4 h-4" />
                        My learning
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
                  className="btn-outline"
                >
                  Sign in
                </a>
                <a
                  href="/register"
                  className="btn-primary !py-0 !px-4 !min-h-[40px] !text-sm !font-bold"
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

          {/* Menu button: page links move here below xl */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="xl:hidden ml-auto md:ml-0 w-11 h-11 inline-flex items-center justify-center rounded-lg text-slate-700 hover:bg-brand-mist shrink-0"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {showTopicBar && (
        <nav aria-label="Topics" className="border-t border-brand-line">
          <div className="max-w-[84rem] mx-auto px-4 sm:px-6 lg:px-8 flex gap-6 overflow-x-auto scrollbar-none">
            {topics.map((t) => (
              <Link
                key={t.slug}
                href={`/courses?category=${t.slug}`}
                className="py-3 text-sm text-slate-600 hover:text-brand-navy whitespace-nowrap"
              >
                {t.name}
              </Link>
            ))}
          </div>
        </nav>
      )}

      {mobileMenuOpen && (
        <div className="xl:hidden absolute inset-x-0 top-[4.5rem] max-h-[calc(100vh-4.5rem)] overflow-y-auto bg-white border-y border-brand-line px-4 sm:px-6 pt-4 pb-6 space-y-1 shadow-lg">
          <div className="md:hidden pb-2">{searchForm('nav-search-mobile')}</div>
          <Link href="/" className="block py-2.5 px-2 text-slate-700 hover:text-brand-navy font-medium">
            Home
          </Link>
          <p className="px-2 pt-2 text-sm font-bold text-brand-ink">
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
            <div className="md:hidden pt-4 border-t border-brand-line space-y-2">
              <p className="text-xs text-slate-500 px-2">Signed in as {currentUser.email}</p>
              <Link
                href="/learner/dashboard"
                className="block text-sm text-brand-navy font-medium px-2 py-1"
              >
                My learning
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
            <div className="md:hidden pt-4 border-t border-brand-line flex flex-col gap-2">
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
