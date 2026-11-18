'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Shield, BookOpen, Award, Building2, User, LogOut, Menu, X, CheckCircle, ChevronDown } from 'lucide-react';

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

export const Navbar: React.FC<NavbarProps> = ({ currentUser }) => {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  };

  const roles = Array.isArray(currentUser?.roles) ? currentUser.roles : [];
  const isLearner = roles.includes('LEARNER');
  const isFacilitator = roles.includes('FACILITATOR') || roles.includes('SUPER_ADMIN');
  const isAdmin = roles.some((r) =>
    ['SUPER_ADMIN', 'PROGRAMME_DIRECTOR', 'OPERATIONS_MANAGER', 'LMS_ADMIN', 'PROGRAMME_MANAGER', 'FINANCE_OFFICER'].includes(r)
  );

  return (
    <header className="sticky top-0 z-50 glass-nav">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-20">
          
          {/* Brand Logo — transparent + blend into light nav */}
          <Link href="/" className="flex items-center group shrink-0 bg-transparent isolation-auto">
            <img
              src="/sadi-logo.png"
              alt="Southern Africa Development Institute"
              className="h-[2rem] sm:h-[2.62rem] md:h-[3.04rem] w-auto max-w-[min(55vw,221px)] object-contain object-left bg-transparent border-0 shadow-none outline-none mix-blend-multiply transition-opacity group-hover:opacity-90"
            />
          </Link>

          {/* Desktop Main Navigation */}
          <nav className="hidden md:flex items-center space-x-1">
            <Link
              href="/"
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                pathname === '/' ? 'text-udemy-purple bg-udemy-gray border border-udemy-grayBorder' : 'text-slate-700 hover:text-udemy-purple hover:bg-udemy-gray'
              }`}
            >
              Home
            </Link>
            <Link
              href="/courses"
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                pathname === '/courses' ? 'text-udemy-purple bg-udemy-gray border border-udemy-grayBorder' : 'text-slate-700 hover:text-udemy-purple hover:bg-udemy-gray'
              }`}
            >
              Course Catalogue
            </Link>
            <Link
              href="/certifications"
              className={`px-3 py-2 rounded-lg text-sm font-medium flex items-center space-x-1.5 transition-colors ${
                pathname.startsWith('/certifications') ? 'text-udemy-purple bg-udemy-gray border border-udemy-grayBorder' : 'text-slate-700 hover:text-udemy-purple hover:bg-udemy-gray'
              }`}
            >
              <Award className="w-4 h-4 text-brand-sage" />
              <span>Certifications</span>
            </Link>
            <Link
              href="/request-custom"
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                pathname === '/request-custom' ? 'text-udemy-purple bg-udemy-gray border border-udemy-grayBorder' : 'text-slate-700 hover:text-udemy-purple hover:bg-udemy-gray'
              }`}
            >
              In-House & Custom
            </Link>
            <Link
              href="/verify"
              className={`px-3 py-2 rounded-lg text-sm font-medium flex items-center space-x-1.5 transition-colors ${
                pathname.startsWith('/verify') ? 'text-udemy-purple bg-udemy-gray border border-udemy-grayBorder' : 'text-slate-700 hover:text-udemy-purple hover:bg-udemy-gray'
              }`}
            >
              <CheckCircle className="w-4 h-4 text-emerald-500" />
              <span>Verify Certificate</span>
            </Link>
          </nav>

          {/* User Auth Controls & Portals */}
          <div className="hidden md:flex items-center space-x-3">
            {currentUser ? (
              <div className="relative">
                <button
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center space-x-3 px-3 py-2 rounded-xl bg-white border border-udemy-grayBorder hover:border-udemy-purple/40 transition-colors shadow-sm hover:shadow"
                >
                  <div className="w-8 h-8 rounded-full bg-brand-sage/40 border border-brand-sage text-brand-navy flex items-center justify-center font-bold text-sm">
                    {currentUser.firstName?.[0] || 'U'}
                    {currentUser.lastName?.[0] || ''}
                  </div>
                  <div className="text-left">
                    <p className="text-xs font-semibold text-udemy-black">
                      {currentUser.firstName} {currentUser.lastName}
                    </p>
                    <p className="text-[10px] text-udemy-purple font-mono">
                      {(roles[0] || 'LEARNER').replace(/_/g, ' ')}
                    </p>
                  </div>
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                </button>

                {/* Dropdown Menu */}
                {userDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-64 glass-panel rounded-2xl shadow-2xl py-2 z-50 border border-udemy-grayBorder bg-white">
                    <div className="px-4 py-2 border-b border-udemy-grayBorder">
                      <p className="text-xs text-slate-500">Signed in as</p>
                      <p className="text-xs font-semibold text-udemy-black truncate">{currentUser.email}</p>
                    </div>

                    <div className="py-1">
                      <Link
                        href="/learner/dashboard"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center space-x-2.5 px-4 py-2 text-xs text-slate-800 hover:bg-slate-700/50 hover:text-udemy-purple"
                      >
                        <BookOpen className="w-4 h-4" />
                        <span>Learner Dashboard</span>
                      </Link>

                      {isFacilitator && (
                        <Link
                          href="/facilitator/dashboard"
                          onClick={() => setUserDropdownOpen(false)}
                          className="flex items-center space-x-2.5 px-4 py-2 text-xs text-slate-800 hover:bg-slate-700/50 hover:text-udemy-purple"
                        >
                          <User className="w-4 h-4" />
                          <span>Facilitator Portal</span>
                        </Link>
                      )}

                      {isAdmin && (
                        <Link
                          href="/admin/dashboard"
                          onClick={() => setUserDropdownOpen(false)}
                          className="flex items-center space-x-2.5 px-4 py-2 text-xs text-slate-800 hover:bg-slate-700/50 hover:text-udemy-purple"
                        >
                          <Shield className="w-4 h-4 text-udemy-purple" />
                          <span className="font-semibold text-udemy-purple">Admin Operations Hub</span>
                        </Link>
                      )}

                      <Link
                        href="/learner/certificates"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center space-x-2.5 px-4 py-2 text-xs text-slate-800 hover:bg-slate-700/50 hover:text-udemy-purple"
                      >
                        <Award className="w-4 h-4" />
                        <span>My Certificates</span>
                      </Link>
                    </div>

                    <div className="pt-1 border-t border-udemy-grayBorder">
                      <button
                        onClick={handleLogout}
                        className="w-full flex items-center space-x-2.5 px-4 py-2 text-xs text-rose-400 hover:bg-rose-500/10"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center space-x-3">
                <Link
                  href="/login"
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:text-udemy-purple transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  href="/login?register=true"
                  className="gold-button px-5 py-2.5 rounded-xl text-sm font-semibold shadow-lg shadow-amber-500/10 hover:scale-[1.02] transition-transform"
                >
                  Register Account
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Menu Toggle Button */}
          <div className="md:hidden flex items-center">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-slate-600 hover:text-white hover:bg-slate-800"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-udemy-grayBorder px-4 pt-2 pb-6 space-y-3 shadow-md">
          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-slate-700 hover:text-udemy-purple"
          >
            Home
          </Link>
          <Link
            href="/courses"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-slate-700 hover:text-udemy-purple"
          >
            Course Catalogue
          </Link>
          <Link
            href="/certifications"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-slate-700 hover:text-udemy-purple font-medium"
          >
            Certifications (AAPM / GAFM)
          </Link>
          <Link
            href="/request-custom"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-slate-700 hover:text-udemy-purple"
          >
            In-House & Custom Requests
          </Link>
          <Link
            href="/verify"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-emerald-600 font-medium"
          >
            Verify Certificate
          </Link>

          {currentUser ? (
            <div className="pt-4 border-t border-udemy-grayBorder space-y-2">
              <p className="text-xs text-slate-500">Signed in as {currentUser.email}</p>
              <Link href="/learner/dashboard" onClick={() => setMobileMenuOpen(false)} className="block text-sm text-udemy-black font-medium hover:text-udemy-purple">
                Learner Dashboard
              </Link>
              {isAdmin && (
                <Link href="/admin/dashboard" onClick={() => setMobileMenuOpen(false)} className="block text-sm text-udemy-purple font-bold">
                  Admin Hub
                </Link>
              )}
              <button onClick={handleLogout} className="block text-sm text-rose-500 pt-2 font-medium">
                Sign Out
              </button>
            </div>
          ) : (
            <div className="pt-4 border-t border-udemy-grayBorder flex flex-col space-y-2">
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full text-center py-2.5 rounded-xl text-udemy-black border border-udemy-grayBorder bg-udemy-gray hover:bg-slate-100 font-medium"
              >
                Sign In
              </Link>
              <Link
                href="/login?register=true"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full text-center gold-button py-2.5 rounded-xl font-semibold"
              >
                Register Account
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
