'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Building2,
  ChevronDown,
  CreditCard,
  Home,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Package,
  ShieldCheck,
  UserCircle,
  UserCog,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { authClient } from '@/lib/auth-client';
import { getInitials } from '@/lib/format';
import { AppRole, ROLE_LABELS, dashboardPathForRole } from '@/lib/roles';
import { cn } from '@/lib/utils';
import type { SessionUser } from '@/lib/session';

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

const NAV_BY_ROLE: Record<AppRole, NavItem[]> = {
  ADMIN: [
    { label: 'Overview', href: '/dashboard/admin', icon: LayoutDashboard },
    { label: 'Operators', href: '/dashboard/admin/operators', icon: Users },
    { label: 'Branches', href: '/dashboard/admin/branches', icon: Building2 },
    { label: 'Parcels', href: '/dashboard/admin/parcels', icon: Package },
    { label: 'Payments', href: '/dashboard/admin/payments', icon: CreditCard },
    { label: 'Users', href: '/dashboard/admin/users', icon: UserCog },
  ],
  OPERATOR: [
    { label: 'Overview', href: '/dashboard/operator', icon: LayoutDashboard },
    { label: 'Branch Parcels', href: '/dashboard/operator/parcels', icon: Package },
  ],
  CUSTOMER: [
    { label: 'Overview', href: '/dashboard/customer', icon: LayoutDashboard },
    {
      label: 'Book Parcel',
      href: '/dashboard/customer/book-parcel',
      icon: Package,
    },
    { label: 'My Bookings', href: '/dashboard/customer/parcels', icon: Package },
    { label: 'Payments', href: '/dashboard/customer/payments', icon: CreditCard },
    { label: 'Track Parcel', href: '/dashboard/customer/track', icon: MapPin },
    { label: 'Profile', href: '/dashboard/customer/profile', icon: UserCircle },
  ],
};

interface DashboardShellProps {
  user: SessionUser;
  role: AppRole;
  children: ReactNode;
}

export function DashboardShell({ user, role, children }: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const navItems = NAV_BY_ROLE[role];
  const roleHome = dashboardPathForRole(role);

  const currentItem = navItems.find((item) =>
    item.href === roleHome ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`)
  );

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await authClient.signOut();
      router.replace('/login');
      router.refresh();
    } finally {
      setIsSigningOut(false);
    }
  };

  const navLink = (item: NavItem) => {
    const isActive =
      item.href === roleHome ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
    const Icon = item.icon;

    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setMobileOpen(false)}
        className={cn(
          'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
          isActive
            ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
        )}
        aria-current={isActive ? 'page' : undefined}
      >
        <Icon className={cn('size-4.5', isActive ? 'text-emerald-700' : 'text-slate-400')} aria-hidden="true" />
        {item.label}
      </Link>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        )}
        aria-label="Dashboard navigation"
      >
        <div className="flex items-center justify-between px-5 py-5">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
              <Package className="size-5" aria-hidden="true" />
            </span>
            <span className="flex flex-col leading-tight">
              <span className="text-base font-bold tracking-tight text-slate-900">ParcelPro</span>
              <span className="text-[11px] font-medium text-slate-500">{ROLE_LABELS[role]}</span>
            </span>
          </Link>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="lg:hidden"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          >
            <X className="size-4" aria-hidden="true" />
          </Button>
        </div>

        <nav className="flex flex-1 flex-col gap-1 px-3 py-2" aria-label="Dashboard sections">
          {navItems.map(navLink)}
        </nav>

        <div className="border-t border-slate-200 p-3">
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="flex items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-semibold text-white">
                {getInitials(user.name)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
                <p className="truncate text-xs text-slate-500">{user.email}</p>
              </div>
            </div>
            <Link
              href="/"
              className="mt-3 flex items-center gap-2 rounded-md px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-white hover:text-slate-900"
            >
              <Home className="size-3.5" aria-hidden="true" />
              View public site
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={isSigningOut}
              className="mt-1 flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-60"
            >
              <LogOut className="size-3.5" aria-hidden="true" />
              {isSigningOut ? 'Signing out...' : 'Sign out'}
            </button>
          </div>
        </div>
      </aside>

      <div className="lg:pl-72">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="lg:hidden"
                aria-label="Open navigation"
                aria-expanded={mobileOpen}
                onClick={() => setMobileOpen(true)}
              >
                <Menu className="size-4" aria-hidden="true" />
              </Button>
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  {ROLE_LABELS[role]} dashboard
                </p>
                <h1 className="truncate text-sm font-semibold text-slate-900 sm:text-base">
                  {currentItem?.label ?? 'Dashboard'}
                </h1>
              </div>
            </div>

            <details className="group relative">
              <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-3 text-sm hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                <span className="flex size-7 items-center justify-center rounded-full bg-slate-900 text-[10px] font-semibold text-white">
                  {getInitials(user.name)}
                </span>
                <span className="hidden max-w-32 truncate font-medium text-slate-800 sm:block">{user.name}</span>
                <ChevronDown
                  className="size-3.5 text-slate-400 transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>

              <div className="absolute right-0 z-40 mt-2 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
                <div className="border-b border-slate-100 px-4 py-3">
                  <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
                  <p className="truncate text-xs text-slate-500">{user.email}</p>
                  <div className="mt-2 flex items-center gap-1.5">
                    <Badge variant="secondary" className="text-[10px]">
                      {ROLE_LABELS[role]}
                    </Badge>
                    {user.branchId ? (
                      <Badge variant="outline" className="text-[10px]">
                        Branch scoped
                      </Badge>
                    ) : null}
                  </div>
                </div>
                <div className="p-1.5">
                  <Link
                    href={roleHome}
                    className="flex items-center gap-2 rounded-md px-2.5 py-2 text-sm text-slate-700 hover:bg-slate-100"
                  >
                    <LayoutDashboard className="size-4 text-slate-400" aria-hidden="true" />
                    Dashboard
                  </Link>
                  {role === 'CUSTOMER' ? (
                    <Link
                      href="/dashboard/customer/profile"
                      className="flex items-center gap-2 rounded-md px-2.5 py-2 text-sm text-slate-700 hover:bg-slate-100"
                    >
                      <UserCircle className="size-4 text-slate-400" aria-hidden="true" />
                      Profile
                    </Link>
                  ) : (
                    <Link
                      href="/"
                      className="flex items-center gap-2 rounded-md px-2.5 py-2 text-sm text-slate-700 hover:bg-slate-100"
                    >
                      <Home className="size-4 text-slate-400" aria-hidden="true" />
                      Public site
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={handleSignOut}
                    disabled={isSigningOut}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm text-rose-600 hover:bg-rose-50 disabled:opacity-60"
                  >
                    <LogOut className="size-4" aria-hidden="true" />
                    {isSigningOut ? 'Signing out...' : 'Sign out'}
                  </button>
                </div>
                <div className="flex items-center gap-2 border-t border-slate-100 px-4 py-2.5 text-[11px] text-slate-500">
                  <ShieldCheck className="size-3.5 text-emerald-600" aria-hidden="true" />
                  Role and branch are verified server-side
                </div>
              </div>
            </details>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
