// src/routes/index.tsx
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Baby,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Home,
  LogOut,
  Menu,
  Pill,
  Plus,
  Search,
  Settings,
  Stethoscope,
  Syringe,
  TrendingUp,
  User,
  Users
} from "lucide-react";
import { useState } from "react";

import { Avatar, AvatarFallback, AvatarImage } from "#/components/ui/avatar";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "#/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "#/components/ui/dropdown-menu";
import { Input } from "#/components/ui/input";
import { Progress } from "#/components/ui/progress";
import { Separator } from "#/components/ui/separator";
import { Sheet, SheetContent } from "#/components/ui/sheet";
import { TooltipProvider } from "#/components/ui/tooltip";
import { authClient } from "#/lib/auth-client";
import { getSession } from "../lib/auth/functions";

export const Route = createFileRoute("/")({
  beforeLoad: async () => {
    const session = await getSession();

    if (!session) {
      throw redirect({ to: "/auth" });
    }

    return { user: session.user };
  },
  component: DashboardPage
});

// Navigation items
const navItems = [
  { icon: Home, label: "Dashboard", href: "/" as string, active: true },
  { icon: Baby, label: "Patients", href: "/patients" as string },
  { icon: Calendar, label: "Appointments", href: "/appointments" as string },
  { icon: Stethoscope, label: "Medical Records", href: "/records" as string },
  { icon: Syringe, label: "Immunizations", href: "/immunizations" as string },
  { icon: Pill, label: "Prescriptions", href: "/prescriptions" as string },
  { icon: Activity, label: "Growth Tracking", href: "/growth" as string },
  { icon: CreditCard, label: "Billing", href: "/billing" as string },
  { icon: Settings, label: "Settings", href: "/settings" as string }
];

// Stats Card Component
function StatCard({
  title,
  value,
  icon: Icon,
  trend,
  color
}: {
  title: string;
  value: string | number;
  icon: React.ElementType;
  trend?: { value: number; isPositive: boolean };
  color?: string;
}) {
  return (
    <Card className='overflow-hidden border-none bg-linear-to-br from-white to-gray-50 shadow-lg dark:from-gray-900 dark:to-gray-950'>
      <CardContent className='p-6'>
        <div className='flex items-center justify-between'>
          <div>
            <p className='font-medium text-gray-500 text-sm dark:text-gray-400'>{title}</p>
            <p className='mt-2 font-bold text-3xl text-gray-900 dark:text-white'>{value}</p>
            {trend && (
              <div className='mt-2 flex items-center gap-1'>
                <TrendingUp className={`h-3 w-3 ${trend.isPositive ? "text-green-500" : "rotate-180 text-red-500"}`} />
                <span className={`font-medium text-xs ${trend.isPositive ? "text-green-500" : "text-red-500"}`}>
                  {trend.value}%
                </span>
                <span className='text-gray-500 text-xs'>from last month</span>
              </div>
            )}
          </div>
          <div className={`rounded-full p-3 ${color || "bg-linear-to-br from-blue-500 to-blue-600"}`}>
            <Icon className='h-6 w-6 text-white' />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Recent Activity Component
function RecentActivity() {
  const activities = [
    { id: 1, patient: "Emma Thompson", action: "Checked in", time: "5 min ago", type: "checkin" },
    { id: 2, patient: "Noah Williams", action: "Vaccination administered", time: "1 hour ago", type: "vaccination" },
    { id: 3, patient: "Olivia Brown", action: "Prescription filled", time: "2 hours ago", type: "prescription" },
    { id: 4, patient: "Liam Jones", action: "Lab results ready", time: "3 hours ago", type: "lab" }
  ];

  const getIcon = (type: string) => {
    switch (type) {
      case "checkin":
        return <CheckCircle2 className='h-4 w-4 text-green-500' />;
      case "vaccination":
        return <Syringe className='h-4 w-4 text-blue-500' />;
      case "prescription":
        return <Pill className='h-4 w-4 text-purple-500' />;
      default:
        return <Clock className='h-4 w-4 text-gray-500' />;
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent Activity</CardTitle>
        <CardDescription>Latest patient updates and actions</CardDescription>
      </CardHeader>
      <CardContent>
        <div className='space-y-4'>
          {activities.map(activity => (
            <div
              className='flex items-center gap-3'
              key={activity.id}
            >
              <div className='flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800'>
                {getIcon(activity.type)}
              </div>
              <div className='flex-1'>
                <p className='font-medium text-gray-900 text-sm dark:text-white'>{activity.patient}</p>
                <p className='text-gray-500 text-xs'>{activity.action}</p>
              </div>
              <p className='text-gray-400 text-xs'>{activity.time}</p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// Upcoming Appointments Component
function UpcomingAppointments() {
  const appointments = [
    { id: 1, patient: "Sophia Martinez", time: "09:00 AM", doctor: "Dr. Sarah Johnson", type: "Wellness Check" },
    { id: 2, patient: "Jacob Anderson", time: "10:30 AM", doctor: "Dr. Michael Chen", type: "Follow-up" },
    { id: 3, patient: "Isabella Garcia", time: "01:00 PM", doctor: "Dr. Emily Davis", type: "Vaccination" },
    { id: 4, patient: "Ethan Rodriguez", time: "02:30 PM", doctor: "Dr. Sarah Johnson", type: "Consultation" }
  ];

  return (
    <Card>
      <CardHeader className='flex flex-row items-center justify-between'>
        <div>
          <CardTitle>Upcoming Appointments</CardTitle>
          <CardDescription>Today's schedule</CardDescription>
        </div>
        <Button
          size='sm'
          variant='ghost'
        >
          View All
          <ArrowRight className='ml-1 h-4 w-4' />
        </Button>
      </CardHeader>
      <CardContent>
        <div className='space-y-3'>
          {appointments.map(appointment => (
            <div
              className='flex items-center justify-between rounded-lg border p-3'
              key={appointment.id}
            >
              <div>
                <p className='font-medium text-gray-900 dark:text-white'>{appointment.patient}</p>
                <p className='text-gray-500 text-xs'>{appointment.doctor}</p>
                <Badge
                  className='mt-1 text-xs'
                  variant='secondary'
                >
                  {appointment.type}
                </Badge>
              </div>
              <div className='text-right'>
                <p className='font-medium text-gray-900 dark:text-white'>{appointment.time}</p>
                <p className='text-gray-500 text-xs'>Today</p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// Quick Actions Component
function QuickActions() {
  const actions = [
    { icon: Plus, label: "New Patient", href: "/patients/new", color: "bg-blue-500" },
    { icon: Calendar, label: "Schedule", href: "/appointments/new", color: "bg-green-500" },
    { icon: Syringe, label: "Vaccination", href: "/immunizations/new", color: "bg-purple-500" },
    { icon: Stethoscope, label: "Record", href: "/records/new", color: "bg-orange-500" }
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Quick Actions</CardTitle>
        <CardDescription>Frequently used tasks</CardDescription>
      </CardHeader>
      <CardContent>
        <div className='grid grid-cols-2 gap-3'>
          {actions.map(action => (
            <Link
              key={action.label}
              to={action.href as never}
            >
              <Button
                className='h-auto w-full flex-col gap-2 py-4'
                variant='outline'
              >
                <div className={`rounded-full p-2 ${action.color}`}>
                  <action.icon className='h-4 w-4 text-white' />
                </div>
                <span className='text-xs'>{action.label}</span>
              </Button>
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// Immunization Progress Component
function ImmunizationProgress() {
  const vaccines = [
    { name: "MMR", completed: true, dueDate: "Completed" },
    { name: "DTaP", completed: true, dueDate: "Completed" },
    { name: "Polio", completed: false, dueDate: "Due: Dec 15" },
    { name: "Hepatitis B", completed: false, dueDate: "Due: Jan 10" }
  ];

  const completedCount = vaccines.filter(v => v.completed).length;
  const progress = (completedCount / vaccines.length) * 100;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Immunization Schedule</CardTitle>
        <CardDescription>Upcoming vaccinations for today</CardDescription>
      </CardHeader>
      <CardContent className='space-y-4'>
        <div className='space-y-2'>
          <div className='flex justify-between text-sm'>
            <span>Completion Rate</span>
            <span className='font-medium'>{Math.round(progress)}%</span>
          </div>
          <Progress
            className='h-2'
            value={progress}
          />
        </div>
        <div className='space-y-2'>
          {vaccines.map(vaccine => (
            <div
              className='flex items-center justify-between text-sm'
              key={vaccine.name}
            >
              <div className='flex items-center gap-2'>
                {vaccine.completed ? (
                  <CheckCircle2 className='h-4 w-4 text-green-500' />
                ) : (
                  <AlertCircle className='h-4 w-4 text-orange-500' />
                )}
                <span className={vaccine.completed ? "text-gray-400 line-through" : ""}>{vaccine.name}</span>
              </div>
              <span className='text-gray-500 text-xs'>{vaccine.dueDate}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// Header Component with User Menu
function Header({ sidebarOpen, setSidebarOpen }: { sidebarOpen: boolean; setSidebarOpen: (open: boolean) => void }) {
  const { data: session } = authClient.useSession();

  return (
    <header className='sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-white px-4 dark:bg-gray-950'>
      <div className='flex items-center gap-2'>
        <Button
          className='lg:hidden'
          onClick={() => setSidebarOpen(!sidebarOpen)}
          size='icon'
          variant='ghost'
        >
          <Menu className='h-5 w-5' />
        </Button>
        <h1 className='bg-linear-to-r from-blue-600 to-purple-600 bg-clip-text font-bold text-transparent text-xl'>
          Pediatric Clinic
        </h1>
      </div>

      <div className='flex items-center gap-3'>
        <div className='relative hidden md:block'>
          <Search className='absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-400' />
          <Input
            className='w-64 pl-9'
            placeholder='Search...'
          />
        </div>

        <Button
          size='icon'
          variant='ghost'
        >
          <Bell className='h-5 w-5' />
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              className='relative h-8 w-8 rounded-full'
              variant='ghost'
            >
              <Avatar className='h-8 w-8'>
                <AvatarImage src={session?.user?.image || ""} />
                <AvatarFallback className='bg-linear-to-br from-blue-500 to-purple-500 text-white'>
                  {session?.user?.name?.charAt(0) || "U"}
                </AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end'>
            <DropdownMenuLabel>My Account</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem>
              <User className='mr-2 h-4 w-4' />
              Profile
            </DropdownMenuItem>
            <DropdownMenuItem>
              <Settings className='mr-2 h-4 w-4' />
              Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => authClient.signOut()}>
              <LogOut className='mr-2 h-4 w-4' />
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

// Sidebar Navigation Component
function SidebarNav() {
  return (
    <div className='flex h-full flex-col'>
      <div className='flex h-16 items-center px-4'>
        <h2 className='bg-linear-to-r from-blue-600 to-purple-600 bg-clip-text font-bold text-lg text-transparent'>
          Pediatric Clinic
        </h2>
      </div>
      <Separator />
      <nav className='flex-1 space-y-1 p-4'>
        {navItems.map(item => (
          <Link
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
              item.active
                ? "bg-linear-to-r from-blue-500 to-purple-500 text-white"
                : "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
            }`}
            key={item.label}
            to={item.href as never}
          >
            <item.icon className='h-4 w-4' />
            {item.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

// Main Dashboard Component
function DashboardPage() {
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Example data - replace with actual API calls
  const stats = [
    {
      title: "Total Patients",
      value: "1,234",
      icon: Baby,
      trend: { value: 12, isPositive: true },
      color: "bg-linear-to-br from-blue-500 to-blue-600"
    },
    {
      title: "Today's Appointments",
      value: "18",
      icon: Calendar,
      trend: { value: 5, isPositive: true },
      color: "bg-linear-to-br from-green-500 to-green-600"
    },
    {
      title: "Pending Bills",
      value: "$12,345",
      icon: CreditCard,
      trend: { value: 8, isPositive: false },
      color: "bg-linear-to-br from-orange-500 to-orange-600"
    },
    {
      title: "Active Staff",
      value: "24",
      icon: Users,
      trend: { value: 0, isPositive: true },
      color: "bg-linear-to-br from-purple-500 to-purple-600"
    }
  ];

  if (sessionPending) {
    return (
      <div className='flex h-screen items-center justify-center'>
        <div className='h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent' />
      </div>
    );
  }

  if (!session?.user) {
    return (
      <div className='flex min-h-screen flex-col items-center justify-center bg-linear-to-br from-blue-50 to-purple-50 p-4'>
        <div className='text-center'>
          <Baby className='mx-auto h-16 w-16 text-blue-500' />
          <h1 className='mt-4 font-bold text-3xl text-gray-900'>Pediatric Clinic Management</h1>
          <p className='mt-2 text-gray-600'>Please sign in to access the dashboard</p>
          <Button
            className='mt-6 bg-linear-to-r from-blue-500 to-purple-500 text-white'
            onClick={() => (window.location.href = "/demo/better-auth")}
          >
            Sign In
          </Button>
        </div>
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className='flex h-screen bg-gray-50 dark:bg-gray-950'>
        {/* Desktop Sidebar */}
        <div className='hidden w-64 border-r bg-white lg:block dark:bg-gray-950'>
          <SidebarNav />
        </div>

        {/* Mobile Sidebar */}
        <Sheet
          onOpenChange={setSidebarOpen}
          open={sidebarOpen}
        >
          <SheetContent
            className='w-64 p-0'
            side='left'
          >
            <SidebarNav />
          </SheetContent>
        </Sheet>

        {/* Main Content */}
        <div className='flex flex-1 flex-col overflow-hidden'>
          <Header
            setSidebarOpen={setSidebarOpen}
            sidebarOpen={sidebarOpen}
          />

          <main className='flex-1 overflow-y-auto p-6'>
            <div className='mb-8'>
              <h2 className='font-bold text-2xl text-gray-900 dark:text-white'>
                Welcome back, {session.user.name?.split(" ")[0] || "Doctor"}
              </h2>
              <p className='text-gray-500'>Here's what's happening with your clinic today.</p>
            </div>

            {/* Stats Grid */}
            <div className='mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4'>
              {stats.map(stat => (
                <StatCard
                  key={stat.title}
                  {...stat}
                />
              ))}
            </div>

            {/* Main Content Grid */}
            <div className='grid grid-cols-1 gap-6 lg:grid-cols-3'>
              <div className='space-y-6 lg:col-span-2'>
                <UpcomingAppointments />
              </div>
              <div className='space-y-6'>
                <QuickActions />
                <RecentActivity />
                <ImmunizationProgress />
              </div>
            </div>

            {/* Recent Patients Table */}
            <div className='mt-6'>
              <Card>
                <CardHeader className='flex flex-row items-center justify-between'>
                  <div>
                    <CardTitle>Recent Patients</CardTitle>
                    <CardDescription>Latest patient registrations</CardDescription>
                  </div>
                  <Link to={"/patients" as never}>
                    <Button
                      size='sm'
                      variant='outline'
                    >
                      View All
                      <ArrowRight className='ml-1 h-4 w-4' />
                    </Button>
                  </Link>
                </CardHeader>
                <CardContent>
                  <div className='overflow-x-auto'>
                    <table className='w-full text-sm'>
                      <thead className='border-b text-gray-500'>
                        <tr>
                          <th className='pb-3 text-left font-medium'>Patient Name</th>
                          <th className='pb-3 text-left font-medium'>Age</th>
                          <th className='pb-3 text-left font-medium'>Last Visit</th>
                          <th className='pb-3 text-left font-medium'>Status</th>
                        </tr>
                      </thead>
                      <tbody className='divide-y'>
                        {[
                          { name: "Emma Johnson", age: "2 years", lastVisit: "Dec 10, 2024", status: "Active" },
                          { name: "Noah Smith", age: "6 months", lastVisit: "Dec 8, 2024", status: "Active" },
                          { name: "Olivia Brown", age: "4 years", lastVisit: "Dec 5, 2024", status: "Active" },
                          { name: "Liam Davis", age: "1 year", lastVisit: "Dec 3, 2024", status: "Follow-up" }
                        ].map(patient => (
                          <tr
                            className='hover:bg-gray-50 dark:hover:bg-gray-800'
                            key={patient.name}
                          >
                            <td className='py-3 font-medium text-gray-900 dark:text-white'>{patient.name}</td>
                            <td className='py-3 text-gray-600 dark:text-gray-400'>{patient.age}</td>
                            <td className='py-3 text-gray-600 dark:text-gray-400'>{patient.lastVisit}</td>
                            <td className='py-3'>
                              <Badge variant={patient.status === "Active" ? "default" : "secondary"}>
                                {patient.status}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            </div>
          </main>
        </div>
      </div>
    </TooltipProvider>
  );
}
