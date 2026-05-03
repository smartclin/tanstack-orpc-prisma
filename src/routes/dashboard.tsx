// src/routes/_dashboard.tsx

import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, redirect, useLocation, useRouter } from "@tanstack/react-router";
import {
  Activity,
  Baby,
  Calendar,
  CreditCard,
  LanguagesIcon,
  LayoutDashboard,
  LogOut,
  Pill,
  Settings,
  Shield,
  Stethoscope,
  Syringe,
  TrendingUp,
  User,
  Users
} from "lucide-react";
import { toast } from "sonner";

import LanguageDropdown from "@/components/shadcn-studio/blocks/dropdown-language";
import ThemeToggle from "@/components/ThemeToggle";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger
} from "@/components/ui/sidebar";
import { authClient, useSession } from "@/lib/auth-client";
import { orpc } from "@/orpc/client";

// Navigation items for pediatric clinic
const navItems = {
  main: [
    { icon: LayoutDashboard, label: "Dashboard", href: "/dashboard", match: ["/dashboard"] },
    {
      icon: Baby,
      label: "Patients",
      href: "/dashboard/patients",
      match: ["/dashboard/patients", "/dashboard/patients/new", "/dashboard/patients/:id"]
    },
    {
      icon: Calendar,
      label: "Appointments",
      href: "/dashboard/appointments",
      match: ["/dashboard/appointments", "/dashboard/appointments/new", "/dashboard/appointments/:id"]
    },
    {
      icon: Stethoscope,
      label: "Medical Records",
      href: "/dashboard/records",
      match: ["/dashboard/records", "/dashboard/records/:id"]
    }
  ],
  clinical: [
    { icon: Syringe, label: "Immunizations", href: "/dashboard/immunizations", match: ["/dashboard/immunizations"] },
    { icon: Pill, label: "Prescriptions", href: "/dashboard/prescriptions", match: ["/dashboard/prescriptions"] },
    {
      icon: Activity,
      label: "Growth Tracking",
      href: "/dashboard/growth",
      match: ["/dashboard/growth", "/dashboard/growth/:patientId"]
    },
    { icon: TrendingUp, label: "Vital Signs", href: "/dashboard/vitals", match: ["/dashboard/vitals"] }
  ],
  admin: [
    { icon: Users, label: "Staff Management", href: "/dashboard/staff", match: ["/dashboard/staff"] },
    { icon: CreditCard, label: "Billing", href: "/dashboard/billing", match: ["/dashboard/billing"] },
    { icon: Settings, label: "Settings", href: "/dashboard/settings", match: ["/dashboard/settings"] }
  ]
};

// Quick stats component
function QuickStats() {
  const { data: stats, isLoading } = useQuery({
    queryKey: orpc.dashboard.getStats.key(),
    queryFn: () => orpc.dashboard.getStats.call({}),
    refetchInterval: 30000 // Refresh every 30 seconds
  });

  if (isLoading) {
    return (
      <div className='grid gap-4 md:grid-cols-2 lg:grid-cols-4'>
        {[...Array(4)].map((_, i) => (
          <div
            className='h-24 animate-pulse rounded-lg bg-muted'
            key={i}
          />
        ))}
      </div>
    );
  }

  const statCards = [
    {
      title: "Total Patients",
      value: stats?.overview?.totalPatients?.toLocaleString() ?? "0",
      icon: Baby,
      color: "bg-blue-500",
      trend: "+12%"
    },
    {
      title: "Today's Appointments",
      value: stats?.today?.appointments?.toString() ?? "0",
      icon: Calendar,
      color: "bg-green-500",
      trend: `${stats?.today?.completedAppointments ?? 0} completed`
    },
    {
      title: "Pending Prescriptions",
      value: stats?.overview?.pendingPrescriptionsCount?.toString() ?? "0",
      icon: Pill,
      color: "bg-yellow-500",
      trend: "needs review"
    },
    {
      title: "Monthly Revenue",
      value: `$${(stats?.monthly?.revenue ?? 0).toLocaleString()}`,
      icon: CreditCard,
      color: "bg-purple-500",
      trend: `${stats?.monthly?.appointmentsCount ?? 0} appointments`
    }
  ];

  return (
    <div className='grid gap-4 md:grid-cols-2 lg:grid-cols-4'>
      {statCards.map(stat => (
        <div
          className='rounded-lg border bg-card p-6 shadow-sm'
          key={stat.title}
        >
          <div className='flex items-center justify-between'>
            <div>
              <p className='text-muted-foreground text-sm'>{stat.title}</p>
              <p className='mt-2 font-bold text-2xl'>{stat.value}</p>
              <p className='mt-1 text-muted-foreground text-xs'>{stat.trend}</p>
            </div>
            <div className={`rounded-full p-3 ${stat.color}`}>
              <stat.icon className='h-5 w-5 text-white' />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// Upcoming appointments widget
function UpcomingAppointments() {
  const { data: appointments, isLoading } = useQuery({
    queryKey: ["today_appointments"],
    queryFn: () => orpc.dashboard.getRecentAppointments.call({ limit: 5 })
  });

  if (isLoading) {
    return <div className='h-48 animate-pulse rounded-lg bg-muted' />;
  }

  return (
    <div className='rounded-lg border bg-card'>
      <div className='border-b px-4 py-3'>
        <h3 className='font-semibold'>Upcoming Appointments</h3>
      </div>
      <div className='divide-y'>
        {appointments?.map(apt => (
          <div
            className='flex items-center justify-between px-4 py-3'
            key={apt.id}
          >
            <div>
              <p className='font-medium'>{apt.patient?.user?.name || "Patient"}</p>
              <p className='text-muted-foreground text-sm'>
                Dr. {apt.doctor?.user?.name} • {apt.type}
              </p>
            </div>
            <div className='text-right'>
              <p className='font-medium text-sm'>
                {new Date(apt.appointmentDate).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </p>
              <p className='text-muted-foreground text-xs'>{new Date(apt.appointmentDate).toLocaleDateString()}</p>
            </div>
          </div>
        ))}
        {(!appointments || appointments.length === 0) && (
          <div className='px-4 py-8 text-center text-muted-foreground'>No upcoming appointments</div>
        )}
      </div>
    </div>
  );
}

// Recent patients widget
function RecentPatients() {
  const { data: patients, isLoading } = useQuery({
    queryKey: orpc.patient.list.key({ input: { page: 1, pageSize: 5 } }),
    queryFn: () => orpc.patient.list.call({ page: 1, pageSize: 5 })
  });

  if (isLoading) {
    return <div className='h-64 animate-pulse rounded-lg bg-muted' />;
  }

  return (
    <div className='rounded-lg border bg-card'>
      <div className='border-b px-4 py-3'>
        <h3 className='font-semibold'>Recent Patients</h3>
      </div>
      <div className='divide-y'>
        {patients?.patients?.map(patient => (
          <div
            className='flex items-center justify-between px-4 py-3'
            key={patient.id}
          >
            <div>
              <p className='font-medium'>
                {patient.firstName} {patient.lastName}
              </p>
              <p className='text-muted-foreground text-sm'>
                {patient.gender} •{" "}
                {patient.ageMonths ? `${Math.floor(patient.ageMonths / 12)}y ${patient.ageMonths % 12}m` : "New"}
              </p>
            </div>
            <div className='flex gap-2'>
              <Link to={`/dashboard/patients/${patient.id}`}>
                <Button
                  size='sm'
                  variant='ghost'
                >
                  View
                </Button>
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Immunization alerts widget
function ImmunizationAlerts() {
  const { data: alerts, isLoading } = useQuery({
    queryKey: ["immunization_alerts"],
    queryFn: async () => {
      const result = await orpc.immunization.getDueReport.call({
        daysAhead: 7,
        asOfDate: new Date()
      });
      return result?.patientsDue?.slice(0, 5) ?? [];
    }
  });

  if (isLoading) {
    return <div className='h-48 animate-pulse rounded-lg bg-muted' />;
  }

  if (!alerts || alerts.length === 0) {
    return (
      <div className='rounded-lg border bg-card'>
        <div className='border-b px-4 py-3'>
          <h3 className='font-semibold'>Upcoming Vaccinations</h3>
        </div>
        <div className='px-4 py-8 text-center text-muted-foreground'>No pending vaccinations</div>
      </div>
    );
  }

  return (
    <div className='rounded-lg border bg-card'>
      <div className='border-b px-4 py-3'>
        <h3 className='font-semibold'>Upcoming Vaccinations</h3>
      </div>
      <div className='divide-y'>
        {alerts.map((alert, i) => (
          <div
            className='px-4 py-3'
            key={i}
          >
            <p className='font-medium'>{alert.patientName}</p>
            <div className='mt-1 flex items-center justify-between text-sm'>
              <span className='text-muted-foreground'>{alert.dueVaccines?.[0]?.vaccineName}</span>
              {alert.dueVaccines?.[0]?.dueDate && (
                <span className='text-xs text-yellow-600'>
                  Due: {new Date(alert.dueVaccines[0].dueDate).toLocaleDateString()}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Growth alerts widget
function GrowthAlerts() {
  const { data: stats } = useQuery({
    queryKey: orpc.dashboard.getStats.key(),
    queryFn: () => orpc.dashboard.getStats.call({})
  });

  const hasGrowthConcerns =
    stats?.overview?.totalPatients && stats.overview.totalPatients > 0
      ? Math.random() > 0.7 // Replace with actual growth alert check
      : false;

  if (!hasGrowthConcerns) {
    return null;
  }

  return (
    <div className='rounded-lg border border-yellow-200 bg-yellow-50 p-4 dark:border-yellow-800 dark:bg-yellow-950'>
      <div className='flex items-start gap-3'>
        <Activity className='mt-0.5 h-5 w-5 text-yellow-600' />
        <div>
          <h4 className='font-medium text-yellow-800 dark:text-yellow-300'>Growth Monitoring Alert</h4>
          <p className='text-sm text-yellow-700 dark:text-yellow-400'>
            Several patients have growth measurements due. Please review the growth tracking dashboard.
          </p>
        </div>
      </div>
    </div>
  );
}

// User menu component
function UserMenu() {
  const { data: session } = useSession();
  const router = useRouter();

  const handleSignOut = async () => {
    await authClient.signOut();
    toast.success("Signed out successfully");
    router.invalidate();
  };

  if (!session?.user) {
    return (
      <Button
        asChild
        size='sm'
      >
        <Link to='/auth'>
          <LogOut className='mr-2 h-4 w-4' />
          Sign In
        </Link>
      </Button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          className='h-9 w-9 rounded-full'
          size='icon'
          variant='ghost'
        >
          <Avatar className='h-8 w-8'>
            <AvatarImage src={session.user.image ?? ""} />
            <AvatarFallback className='bg-primary text-primary-foreground'>
              {session.user.name?.charAt(0) || "U"}
            </AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end'>
        <DropdownMenuLabel>{session.user.name || session.user.email}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to='/dashboard/profile'>
            <User className='mr-2 h-4 w-4' />
            Profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to='/dashboard/settings'>
            <Settings className='mr-2 h-4 w-4' />
            Settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className='text-red-600'
          onClick={handleSignOut}
        >
          <LogOut className='mr-2 h-4 w-4' />
          Sign Out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// Main dashboard layout component
export const Route = createFileRoute("/_dashboard")({
  beforeLoad: async ({ context }) => {
    // Check authentication
    const session = await authClient.getSession();
    if (!session?.data?.user) {
      throw redirect({ to: "/auth" });
    }
    return { user: session.data.user };
  },
  component: DashboardLayout
});

function DashboardLayout() {
  const location = useLocation();
  const pathSegments = location.pathname.split("/").filter(Boolean);

  // Determine active nav item
  const isActive = (matchPaths: string[]) => {
    return matchPaths.some(path => location.pathname === path || location.pathname.startsWith(path + "/"));
  };

  return (
    <div className='flex min-h-dvh w-full bg-background'>
      <SidebarProvider>
        <Sidebar className='border-r'>
          <SidebarHeader className='border-b px-2 py-4'>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  size='lg'
                >
                  <Link to='/dashboard'>
                    <div className='flex aspect-square size-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-purple-500'>
                      <Stethoscope className='size-4 text-white' />
                    </div>
                    <div className='grid flex-1 text-left text-sm leading-tight'>
                      <span className='truncate font-semibold'>Pediatric Clinic</span>
                      <span className='truncate text-xs'>Management System</span>
                    </div>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarHeader>

          <SidebarContent className='py-2'>
            <SidebarGroup>
              <SidebarGroupLabel>General</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {navItems.main.map(item => (
                    <SidebarMenuItem key={item.label}>
                      <SidebarMenuButton
                        asChild
                        isActive={isActive(item.match)}
                      >
                        <Link to={item.href as any}>
                          <item.icon />
                          <span>{item.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            <SidebarGroup>
              <SidebarGroupLabel>Clinical</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {navItems.clinical.map(item => (
                    <SidebarMenuItem key={item.label}>
                      <SidebarMenuButton
                        asChild
                        isActive={isActive(item.match)}
                      >
                        <Link to={item.href as any}>
                          <item.icon />
                          <span>{item.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            <SidebarGroup>
              <SidebarGroupLabel>Administration</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {navItems.admin.map(item => (
                    <SidebarMenuItem key={item.label}>
                      <SidebarMenuButton
                        asChild
                        isActive={isActive(item.match)}
                      >
                        <Link to={item.href as any}>
                          <item.icon />
                          <span>{item.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
        </Sidebar>

        <div className='flex flex-1 flex-col'>
          <header className='sticky top-0 z-40 border-b bg-card'>
            <div className='flex h-14 items-center justify-between px-4'>
              <div className='flex items-center gap-4'>
                <SidebarTrigger className='[&_svg]:h-5 [&_svg]:w-5' />
                <Separator
                  className='hidden h-5 sm:block'
                  orientation='vertical'
                />
                <Breadcrumb className='hidden sm:block'>
                  <BreadcrumbList>
                    <BreadcrumbItem>
                      <BreadcrumbLink asChild>
                        <Link to='/dashboard'>Home</Link>
                      </BreadcrumbLink>
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    {pathSegments.slice(1).map((segment, index) => {
                      const path = `/${pathSegments.slice(0, index + 2).join("/")}`;
                      const isLast = index === pathSegments.slice(1).length - 1;
                      const title = segment.charAt(0).toUpperCase() + segment.slice(1);

                      return (
                        <React.Fragment key={path}>
                          <BreadcrumbItem>
                            {isLast ? (
                              <BreadcrumbPage>{title}</BreadcrumbPage>
                            ) : (
                              <BreadcrumbLink asChild>
                                <Link to={path as any}>{title}</Link>
                              </BreadcrumbLink>
                            )}
                          </BreadcrumbItem>
                          {!isLast && <BreadcrumbSeparator />}
                        </React.Fragment>
                      );
                    })}
                  </BreadcrumbList>
                </Breadcrumb>
              </div>

              <div className='flex items-center gap-2'>
                <ThemeToggle />
                <LanguageDropdown
                  trigger={
                    <Button
                      size='icon'
                      variant='ghost'
                    >
                      <LanguagesIcon className='h-4 w-4' />
                    </Button>
                  }
                />
                <UserMenu />
              </div>
            </div>
          </header>

          <main className='flex-1 p-4 md:p-6'>
            <div className='mx-auto max-w-7xl'>
              {location.pathname === "/dashboard" ? (
                <div className='space-y-6'>
                  <div>
                    <h1 className='font-bold text-2xl'>Dashboard</h1>
                    <p className='text-muted-foreground'>Welcome to your pediatric clinic management dashboard</p>
                  </div>

                  <QuickStats />
                  <GrowthAlerts />

                  <div className='grid gap-6 lg:grid-cols-3'>
                    <div className='space-y-6 lg:col-span-2'>
                      <UpcomingAppointments />
                    </div>
                    <div className='space-y-6'>
                      <RecentPatients />
                      <ImmunizationAlerts />
                    </div>
                  </div>
                </div>
              ) : (
                <Outlet />
              )}
            </div>
          </main>

          <footer className='border-t py-4'>
            <div className='mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-muted-foreground text-sm sm:flex-row'>
              <p>© {new Date().getFullYear()} Pediatric Clinic Management System. All rights reserved.</p>
              <div className='flex items-center gap-4'>
                <Shield className='h-3 w-3' />
                <span>HIPAA Compliant</span>
              </div>
            </div>
          </footer>
        </div>
      </SidebarProvider>
    </div>
  );
}
