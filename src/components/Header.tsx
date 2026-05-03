// src/components/Header.tsx
import { Link, useRouter } from "@tanstack/react-router";
import {
  Activity,
  Baby,
  Bell,
  Calendar,
  ChevronDown,
  CreditCard,
  FileText,
  Home,
  Menu,
  Pill,
  Search,
  Settings,
  Stethoscope,
  Syringe,
  Users,
  X
} from "lucide-react";
import { useEffect, useState } from "react";

import BetterAuthHeader from "../integrations/better-auth/header-user";
import ThemeToggle from "./ThemeToggle";
import { Button } from "./ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "./ui/dropdown-menu";
import { Input } from "./ui/input";
import { Sheet, SheetContent } from "./ui/sheet";

export default function Header() {
  const router = useRouter();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const navLinks = [
    { href: "/", label: "Dashboard", icon: Home },
    { href: "/patients", label: "Patients", icon: Baby },
    { href: "/appointments", label: "Appointments", icon: Calendar },
    { href: "/medical-records", label: "Records", icon: FileText }
  ];

  const demoLinks = [
    { href: "/demo/neon", label: "Neon Database" },
    { href: "/demo/prisma", label: "Prisma ORM" },
    { href: "/demo/orpc-todo", label: "oRPC Todo" },
    { href: "/demo/better-auth", label: "Authentication" },
    { href: "/demo/sentry/testing", label: "Sentry Monitoring" },
    { href: "/demo/tanstack-query", label: "TanStack Query" },
    { href: "/demo/form/simple", label: "Simple Form" },
    { href: "/demo/form/address", label: "Address Form" }
  ];

  const clinicalLinks = [
    { href: "/immunizations", label: "Immunizations", icon: Syringe },
    { href: "/prescriptions", label: "Prescriptions", icon: Pill },
    { href: "/growth-tracking", label: "Growth Tracking", icon: Activity },
    { href: "/billing", label: "Billing", icon: CreditCard },
    { href: "/staff", label: "Staff", icon: Users },
    { href: "/settings", label: "Settings", icon: Settings }
  ];

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-300 ${
        isScrolled
          ? "bg-white/95 shadow-lg backdrop-blur-md dark:bg-gray-950/95"
          : "bg-white/80 backdrop-blur-sm dark:bg-gray-950/80"
      } border-gray-200 border-b dark:border-gray-800`}
    >
      <nav className='mx-auto max-w-7xl px-4 sm:px-6 lg:px-8'>
        <div className='flex h-16 items-center justify-between'>
          {/* Logo Section */}
          <div className='flex items-center gap-2'>
            <Link
              className='group flex items-center gap-2'
              to='/'
            >
              <div className='flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-purple-500 shadow-md transition-transform group-hover:scale-105'>
                <Stethoscope className='h-5 w-5 text-white' />
              </div>
              <span className='bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text font-bold text-lg text-transparent dark:from-blue-400 dark:to-purple-400'>
                Pediatric Clinic
              </span>
            </Link>
          </div>

          {/* Desktop Navigation */}
          <div className='hidden md:flex md:items-center md:gap-1'>
            {navLinks.map(link => (
              <Link
                activeProps={{
                  className: "bg-gradient-to-r from-blue-500 to-purple-500 text-white shadow-md"
                }}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 font-medium text-sm transition-all duration-200 ${
                  router.state.location.pathname === link.href
                    ? "bg-gradient-to-r from-blue-500 to-purple-500 text-white shadow-md"
                    : "text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
                }`}
                key={link.href}
                to={link.href}
              >
                <link.icon className='h-4 w-4' />
                {link.label}
              </Link>
            ))}

            {/* Clinical Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className='flex items-center gap-1 rounded-lg px-3 py-2 font-medium text-gray-700 text-sm transition-all duration-200 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800'
                  type='button'
                >
                  <Activity className='h-4 w-4' />
                  Clinical
                  <ChevronDown className='h-3 w-3' />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align='center'
                className='w-56'
              >
                <DropdownMenuLabel>Clinical Management</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {clinicalLinks.map(link => (
                  <DropdownMenuItem
                    asChild
                    key={link.href}
                  >
                    <Link
                      className='flex items-center gap-2'
                      to={link.href}
                    >
                      <link.icon className='h-4 w-4' />
                      {link.label}
                    </Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Demos Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className='flex items-center gap-1 rounded-lg px-3 py-2 font-medium text-gray-700 text-sm transition-all duration-200 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800'
                  type='button'
                >
                  Demos
                  <ChevronDown className='h-3 w-3' />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align='center'
                className='w-64'
              >
                <DropdownMenuLabel>Technology Demos</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {demoLinks.map(link => (
                  <DropdownMenuItem
                    asChild
                    key={link.href}
                  >
                    <Link to={link.href}>{link.label}</Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <Link
              activeProps={{
                className: "bg-gradient-to-r from-blue-500 to-purple-500 text-white shadow-md"
              }}
              className='rounded-lg px-3 py-2 font-medium text-gray-700 text-sm transition-all duration-200 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800'
              to='/about'
            >
              About
            </Link>
          </div>

          {/* Right Section */}
          <div className='flex items-center gap-2'>
            {/* Search - Desktop */}
            <div className='relative hidden lg:block'>
              <Search className='absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-400' />
              <Input
                className='h-9 w-64 rounded-lg border-gray-200 bg-gray-50 pl-9 focus:bg-white dark:border-gray-700 dark:bg-gray-800 dark:focus:bg-gray-900'
                placeholder='Search patients...'
              />
            </div>

            {/* Notifications */}
            <Button
              className='relative'
              size='icon'
              variant='ghost'
            >
              <Bell className='h-5 w-5' />
              <span className='absolute top-1 right-1 h-2 w-2 rounded-full bg-red-500' />
            </Button>

            <ThemeToggle />
            <BetterAuthHeader />

            {/* Mobile Menu Button */}
            <Button
              className='md:hidden'
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              size='icon'
              variant='ghost'
            >
              {mobileMenuOpen ? <X className='h-5 w-5' /> : <Menu className='h-5 w-5' />}
            </Button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className='block pb-3 lg:hidden'>
          <div className='relative'>
            <Search className='absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-400' />
            <Input
              className='h-10 w-full rounded-lg border-gray-200 bg-gray-50 pl-9 focus:bg-white dark:border-gray-700 dark:bg-gray-800'
              placeholder='Search patients...'
            />
          </div>
        </div>
      </nav>

      {/* Mobile Menu Sheet */}
      <Sheet
        onOpenChange={setMobileMenuOpen}
        open={mobileMenuOpen}
      >
        <SheetContent
          className='w-[300px] p-0'
          side='right'
        >
          <div className='flex h-full flex-col'>
            <div className='border-gray-200 border-b p-4 dark:border-gray-800'>
              <div className='flex items-center gap-2'>
                <div className='flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-purple-500'>
                  <Stethoscope className='h-5 w-5 text-white' />
                </div>
                <span className='bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text font-bold text-lg text-transparent'>
                  Pediatric Clinic
                </span>
              </div>
            </div>
            <div className='flex-1 overflow-y-auto p-4'>
              <div className='space-y-1'>
                <p className='mb-2 font-semibold text-gray-500 text-xs uppercase tracking-wider'>Main</p>
                {navLinks.map(link => (
                  <Link
                    className='flex items-center gap-3 rounded-lg px-3 py-2 font-medium text-sm transition-colors hover:bg-gray-100 dark:hover:bg-gray-800'
                    key={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    to={link.href}
                  >
                    <link.icon className='h-4 w-4' />
                    {link.label}
                  </Link>
                ))}
              </div>

              <div className='mt-4 space-y-1'>
                <p className='mb-2 font-semibold text-gray-500 text-xs uppercase tracking-wider'>Clinical</p>
                {clinicalLinks.map(link => (
                  <Link
                    className='flex items-center gap-3 rounded-lg px-3 py-2 font-medium text-sm transition-colors hover:bg-gray-100 dark:hover:bg-gray-800'
                    key={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    to={link.href}
                  >
                    <link.icon className='h-4 w-4' />
                    {link.label}
                  </Link>
                ))}
              </div>

              <div className='mt-4 space-y-1'>
                <p className='mb-2 font-semibold text-gray-500 text-xs uppercase tracking-wider'>Demos</p>
                {demoLinks.map(link => (
                  <Link
                    className='flex items-center gap-3 rounded-lg px-3 py-2 font-medium text-sm transition-colors hover:bg-gray-100 dark:hover:bg-gray-800'
                    key={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    to={link.href}
                  >
                    {link.label}
                  </Link>
                ))}
                <Link
                  className='flex items-center gap-3 rounded-lg px-3 py-2 font-medium text-sm transition-colors hover:bg-gray-100 dark:hover:bg-gray-800'
                  onClick={() => setMobileMenuOpen(false)}
                  to='/about'
                >
                  About
                </Link>
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </header>
  );
}
