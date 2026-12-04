'use client'

import { useUser, SignInButton, SignUpButton, UserButton } from '@clerk/nextjs'
import { Menu, X, Search } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, useCallback, useEffect } from 'react'
import { LoadingIcon } from '@/components/icons'
import NotificationCenter from '@/components/notifications/NotificationCenter'
import { SwsPicker } from '@/features/sws/client/SwsPicker'
import useMounted from '@/hooks/useMounted'
import analytics from '@/lib/analytics'
import { hasRolePermission } from '@/utils/permissions'
import { Role } from '@orm'
import { navbarItems } from './data'
import MobileSearchOverlay from './MobileSearchOverlay'
import NavbarExpandableSearch from './NavbarExpandableSearch'

function AuthLoadingIndicator() {
  return (
    <div className="flex items-center justify-center w-8 h-8">
      <LoadingIcon />
    </div>
  )
}

function Navbar() {
  const { user, isLoaded } = useUser()
  const mounted = useMounted()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const pathname = usePathname()
  const authReady = mounted && isLoaded

  // Handle scroll effect for navbar
  useEffect(() => {
    function handleScroll() {
      setScrolled(window.scrollY > 20)
    }

    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  // Get a user role with proper type casting
  const userRole = user?.publicMetadata?.role as Role | null

  const getNavItemClass = useCallback(
    (path: string) => {
      const isActive = pathname === path || (path !== '/' && pathname.startsWith(`${path}/`))
      return `relative px-4 py-2.5 rounded-xl font-semibold text-sm transition-all duration-300 ease-out group overflow-hidden ${
        isActive
          ? 'text-primary-foreground bg-primary shadow-lg'
          : 'text-foreground hover:text-primary hover:bg-muted/80'
      }`
    },
    [pathname],
  )

  const handleMenuItemClick = useCallback(
    (item: { href: string; label: string }) => {
      analytics.navigation.menuItemClicked({
        menuItem: item.label,
        section: 'main_navigation',
        page: pathname,
      })
    },
    [pathname],
  )

  const getMobileNavItemClass = useCallback(
    (path: string) => {
      const isActive = pathname === path || (path !== '/' && pathname.startsWith(`${path}/`))
      return `block px-4 py-3 rounded-xl font-semibold text-base transition-all duration-300 ${
        isActive
          ? 'text-primary-foreground bg-primary shadow-lg'
          : 'text-foreground hover:text-primary hover:bg-muted'
      }`
    },
    [pathname],
  )

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ease-out ${
        scrolled
          ? 'bg-card/95 backdrop-blur-xl border-b border-border/50 shadow-2xl'
          : 'bg-card/80 backdrop-blur-lg border-b border-transparent'
      }`}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-18 items-center justify-between">
          {/* Logo Section */}
          <div className="flex items-center space-x-4">
            <Link href="/" className="flex items-center space-x-3 group">
              <div className="relative">
                <Image src="/brand/recompready-mark.svg" alt="" width={40} height={40} priority />
                <div className="absolute inset-0 rounded-xl bg-primary/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300 blur-sm" />
              </div>
              <div className="hidden lg:block">
                <span className="text-2xl font-black tracking-tight text-foreground">
                  RecompReady
                </span>
                <p className="font-medium text-xs text-muted-foreground -mt-1">
                  Know before you recompile
                </p>
              </div>
            </Link>
          </div>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-4">
            <div className="flex items-center space-x-1 bg-muted/50 rounded-2xl p-1.5 backdrop-blur-sm">
              {navbarItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={getNavItemClass(item.href)}
                  onClick={() => handleMenuItemClick(item)}
                >
                  <span className="relative z-10">{item.label}</span>
                </Link>
              ))}
              <NavbarExpandableSearch />
            </div>
          </div>

          {/* Right Section */}
          <div className="hidden md:flex items-center space-x-4">
            <SwsPicker />
            {authReady && user && <NotificationCenter />}

            {!authReady ? (
              <AuthLoadingIndicator />
            ) : (
              <>
                {user ? (
                  <div className="flex items-center space-x-3">
                    {hasRolePermission(userRole, Role.DEVELOPER) && (
                      <Link
                        href="/admin"
                        className="px-4 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm rounded-xl transition-all duration-300 shadow-lg hover:scale-105"
                      >
                        Admin
                      </Link>
                    )}

                    <Link href="/feed" className={getNavItemClass('/feed')}>
                      Feed
                    </Link>

                    <Link href="/profile" className={getNavItemClass('/profile')}>
                      Profile
                    </Link>

                    <div className="relative mt-2">
                      <UserButton
                        appearance={{
                          elements: {
                            avatarBox:
                              'h-9 w-9 ring-2 ring-ring/20 hover:ring-ring/40 transition-all duration-300',
                            userButtonPopoverCard:
                              'shadow-2xl border-0 bg-card/95 backdrop-blur-xl',
                          },
                        }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center space-x-3">
                    <SignInButton>
                      <button className="px-5 py-2.5 text-foreground hover:text-primary font-semibold text-sm rounded-xl transition-all duration-300 hover:bg-muted">
                        Sign In
                      </button>
                    </SignInButton>
                    <SignUpButton>
                      <button className="px-5 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm rounded-xl transition-all duration-300 shadow-lg hover:scale-105">
                        Sign Up
                      </button>
                    </SignUpButton>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Mobile menu button */}
          <div className="md:hidden flex items-center space-x-3">
            <SwsPicker />
            {authReady && user && <NotificationCenter />}
            <button
              onClick={() => setMobileSearchOpen(true)}
              className="inline-flex items-center justify-center p-2.5 rounded-xl text-muted-foreground hover:text-primary hover:bg-muted focus:outline-none focus:ring-2 focus:ring-inset focus:ring-ring transition-all duration-300"
              aria-label="Search games"
            >
              <Search className="w-5 h-5" />
            </button>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="inline-flex items-center justify-center p-2.5 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted focus:outline-none focus:ring-2 focus:ring-inset focus:ring-ring transition-all duration-300"
            >
              <span className="sr-only">Open main menu</span>
              <div className="relative w-6 h-6">
                <Menu
                  className={`absolute inset-0 w-6 h-6 transition-all duration-300 ${
                    mobileMenuOpen ? 'opacity-0 rotate-180' : 'opacity-100 rotate-0'
                  }`}
                />
                <X
                  className={`absolute inset-0 w-6 h-6 transition-all duration-300 ${
                    mobileMenuOpen ? 'opacity-100 rotate-0' : 'opacity-0 -rotate-180'
                  }`}
                />
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      <div
        className={`md:hidden overflow-hidden transition-all duration-500 ease-out ${
          mobileMenuOpen
            ? 'max-h-screen opacity-100 bg-card/95 backdrop-blur-xl border-t border-border/50'
            : 'max-h-0 opacity-0'
        }`}
      >
        <div className="px-4 pt-4 pb-6 space-y-2">
          {navbarItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={getMobileNavItemClass(item.href)}
              onClick={() => {
                handleMenuItemClick(item)
                setMobileMenuOpen(false)
              }}
            >
              {item.label}
            </Link>
          ))}

          {!authReady ? (
            <div className="px-4 py-3 text-muted-foreground">Loading...</div>
          ) : (
            <>
              {user ? (
                <div className="space-y-2 pt-4 border-t border-border">
                  <Link
                    href="/feed"
                    className={getMobileNavItemClass('/feed')}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Feed
                  </Link>
                  <Link
                    href="/profile"
                    className={getMobileNavItemClass('/profile')}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Profile
                  </Link>
                  {hasRolePermission(userRole, Role.AUTHOR) && (
                    <Link
                      href="/listings/new"
                      className="block px-4 py-3 rounded-xl font-semibold text-base bg-ok text-primary-foreground shadow-lg"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      Create Listing
                    </Link>
                  )}
                  {hasRolePermission(userRole, Role.DEVELOPER) && (
                    <Link
                      href="/admin"
                      className="block px-4 py-3 rounded-xl font-semibold text-base bg-primary text-primary-foreground shadow-lg"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      Admin
                    </Link>
                  )}
                  <div className="px-4 py-3">
                    <UserButton appearance={{ elements: { avatarBox: 'h-10 w-10' } }} />
                  </div>
                </div>
              ) : (
                <div className="space-y-2 pt-4 border-t border-border">
                  <SignInButton>
                    <button
                      className="w-full text-left px-4 py-3 rounded-xl font-semibold text-base text-foreground hover:text-primary hover:bg-muted transition-all duration-300"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      Sign In
                    </button>
                  </SignInButton>
                  <SignUpButton>
                    <button
                      className="w-full text-left px-4 py-3 rounded-xl font-semibold text-base bg-primary text-primary-foreground shadow-lg"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      Sign Up
                    </button>
                  </SignUpButton>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <MobileSearchOverlay isOpen={mobileSearchOpen} onClose={() => setMobileSearchOpen(false)} />
    </nav>
  )
}

export default Navbar
