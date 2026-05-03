// lib/orpc/dashboard-procedures.ts
import { z } from "zod";

import { toNumber } from "../../utils/decimal";
import { authProcedure } from "../init";

// Dashboard stats response type
export interface DashboardStats {
  overview: {
    totalPatients: number;
    totalAppointments: number;
    activeDoctors: number;
    activeStaff: number;
    occupancyRate: number;
    pendingPrescriptionsCount: number;
    lowStockItemsCount: number;
  };
  today: {
    appointments: number;
    appointmentsList: Array<{
      id: string;
      time: string;
      patientName: string;
      doctorName: string;
      status: string;
    }>;
    revenue: number;
    completedAppointments: number;
    cancelledAppointments: number;
  };
  weekly: {
    appointmentsCount: number;
    appointmentsByDay: Array<{
      day: string;
      count: number;
      date: string;
    }>;
    newPatientsCount: number;
    revenue: number;
    topDoctors: Array<{
      id: string;
      name: string;
      appointmentCount: number;
      revenue: number;
    }>;
  };
  monthly: {
    appointmentsCount: number;
    newPatientsCount: number;
    revenue: number;
    revenueTrend: Array<{
      week: number;
      revenue: number;
      appointments: number;
    }>;
    averageWaitTime: number;
    patientSatisfaction: number;
    popularServices: Array<{
      id: string;
      name: string;
      count: number;
      revenue: number;
    }>;
  };
  alerts: Array<{
    id: string;
    type: "warning" | "error" | "info";
    title: string;
    message: string;
    timestamp: string;
    action?: {
      label: string;
      href: string;
    };
  }>;
  recentActivity: Array<{
    id: string;
    type: "appointment" | "patient" | "payment" | "prescription";
    action: "created" | "updated" | "cancelled" | "completed";
    description: string;
    user: string;
    timestamp: string;
  }>;
}

// Base dashboard procedure (extends auth)
export const dashboardProcedure = authProcedure;

// ============================================
// Main Dashboard Stats
// ============================================

export const getDashboardStats = dashboardProcedure.handler(async ({ context }): Promise<DashboardStats> => {
  const { db, logger, user } = context;
  const clinicId = context.clinic?.id;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - today.getDay());
  startOfWeek.setHours(0, 0, 0, 0);

  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 6);
  endOfWeek.setHours(23, 59, 59, 999);

  logger.debug("Fetching dashboard stats", {
    clinicId,
    userId: user?.id,
    dateRange: { startOfWeek, endOfWeek, startOfMonth }
  });

  try {
    // Run all queries in parallel with proper error handling
    const [
      // Overview stats
      totalPatients,
      totalAppointments,
      activeDoctors,
      activeStaff,

      // Today's stats
      todayAppointments,
      todayAppointmentsList,
      todayRevenue,
      todayCompletedAppointments,
      todayCancelledAppointments,

      // Weekly stats
      weeklyAppointments,
      weeklyNewPatients,
      weeklyRevenue,
      weeklyAppointmentsByDay,
      weeklyTopDoctors,

      // Monthly stats
      monthlyAppointments,
      monthlyNewPatients,
      monthlyRevenue,
      monthlyRevenueByWeek,
      monthlyPopularServices,
      monthlyAvgWaitTime,

      // Alerts & activity
      pendingPrescriptions,
      dueImmunizations,
      lowStockItems,
      expiringLicenses,
      recentActivity
    ] = await Promise.all([
      // Overview
      db.patient.count({ where: { clinicId, isDeleted: false } }),
      db.appointment.count({ where: { clinicId, isDeleted: false } }),
      db.doctor.count({ where: { clinicId, isDeleted: false } }),
      db.staff.count({ where: { clinicId, deletedAt: null } }),

      // Today's appointments count
      db.appointment.count({
        where: {
          clinicId,
          isDeleted: false,
          appointmentDate: { gte: today, lt: new Date(today.getTime() + 24 * 60 * 60 * 1000) },
          status: { notIn: ["CANCELLED", "COMPLETED", "NO_SHOW"] }
        }
      }),

      // Today's appointments list
      db.appointment.findMany({
        where: {
          clinicId,
          isDeleted: false,
          appointmentDate: { gte: today, lt: new Date(today.getTime() + 24 * 60 * 60 * 1000) },
          status: { notIn: ["CANCELLED", "COMPLETED", "NO_SHOW"] }
        },
        include: {
          patient: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              phone: true,
              user: { select: { name: true } }
            }
          },
          doctor: {
            select: {
              id: true,
              name: true,
              specialty: true,
              user: { select: { name: true } }
            }
          },
          service: { select: { id: true, serviceName: true, price: true } }
        },
        orderBy: { appointmentDate: "asc" },
        take: 20
      }),

      // Today's revenue
      db.payment.aggregate({
        where: {
          clinicId,
          status: "PAID",
          paymentDate: { gte: today, lt: new Date(today.getTime() + 24 * 60 * 60 * 1000) }
        },
        _sum: { amountPaid: true }
      }),

      // Today's completed appointments
      db.appointment.count({
        where: {
          clinicId,
          isDeleted: false,
          appointmentDate: { gte: today, lt: new Date(today.getTime() + 24 * 60 * 60 * 1000) },
          status: "COMPLETED"
        }
      }),

      // Today's cancelled appointments
      db.appointment.count({
        where: {
          clinicId,
          isDeleted: false,
          appointmentDate: { gte: today, lt: new Date(today.getTime() + 24 * 60 * 60 * 1000) },
          status: "CANCELLED"
        }
      }),

      // Weekly appointments count
      db.appointment.count({
        where: {
          clinicId,
          isDeleted: false,
          appointmentDate: { gte: startOfWeek, lte: endOfWeek }
        }
      }),

      // Weekly new patients
      db.patient.count({
        where: {
          clinicId,
          isDeleted: false,
          createdAt: { gte: startOfWeek, lte: endOfWeek }
        }
      }),

      // Weekly revenue
      db.payment.aggregate({
        where: {
          clinicId,
          status: "PAID",
          paymentDate: { gte: startOfWeek, lte: endOfWeek }
        },
        _sum: { amountPaid: true }
      }),

      // Weekly appointments by day
      db.$queryRaw`
          SELECT
            EXTRACT(DOW FROM appointment_date) as day_of_week,
            DATE(appointment_date) as date,
            COUNT(*) as count
          FROM appointment
          WHERE clinic_id = ${clinicId}
            AND is_deleted = false
            AND appointment_date BETWEEN ${startOfWeek} AND ${endOfWeek}
          GROUP BY DATE(appointment_date), EXTRACT(DOW FROM appointment_date)
          ORDER BY appointment_date ASC
        `,

      // Weekly top doctors
      db.doctor.findMany({
        where: { clinicId, isDeleted: false },
        include: {
          appointments: {
            where: {
              appointmentDate: { gte: startOfWeek, lte: endOfWeek },
              status: "COMPLETED"
            },
            include: {
              bills: {
                where: { status: "PAID" },
                select: { totalAmount: true }
              }
            }
          }
        },
        take: 5,
        orderBy: { appointments: { _count: "desc" } }
      }),

      // Monthly appointments count
      db.appointment.count({
        where: {
          clinicId,
          isDeleted: false,
          createdAt: { gte: startOfMonth }
        }
      }),

      // Monthly new patients
      db.patient.count({
        where: {
          clinicId,
          isDeleted: false,
          createdAt: { gte: startOfMonth }
        }
      }),

      // Monthly revenue
      db.payment.aggregate({
        where: {
          clinicId,
          status: "PAID",
          paymentDate: { gte: startOfMonth }
        },
        _sum: { amountPaid: true }
      }),

      // Monthly revenue by week
      db.$queryRaw`
          SELECT
            WEEK(payment_date) as week,
            SUM(amount_paid) as revenue,
            COUNT(*) as payment_count
          FROM payment
          WHERE clinic_id = ${clinicId}
            AND status = 'PAID'
            AND payment_date >= ${startOfMonth}
          GROUP BY WEEK(payment_date)
          ORDER BY week ASC
        `,

      // Monthly popular services
      db.service.findMany({
        where: { clinicId, isDeleted: false },
        include: {
          appointments: {
            where: {
              createdAt: { gte: startOfMonth },
              status: "COMPLETED"
            },
            include: {
              bills: {
                where: { status: "PAID" },
                select: { totalAmount: true }
              }
            }
          }
        },
        take: 5,
        orderBy: { appointments: { _count: "desc" } }
      }),

      // Average wait time (in minutes) - using appointment data
      db.$queryRaw`
          SELECT AVG(EXTRACT(EPOCH FROM (actual_start_time - appointment_date)) / 60) as avg_wait_time
          FROM appointment
          WHERE clinic_id = ${clinicId}
            AND status = 'COMPLETED'
            AND actual_start_time IS NOT NULL
            AND created_at >= ${startOfMonth}
        `,

      // Alerts
      db.prescription.count({
        where: {
          clinicId,
          status: "active",
          endDate: { lt: new Date() }
        }
      }),

      db.immunization.count({
        where: {
          clinicId,
          status: "PENDING",
          isOverDue: true
        }
      }),

      db.prescribedItem.count({
        where: {
          clinicId,
          quantity: { lte: db.prescribedItem.fields.updatedAt }
        }
      }),

      db.clinic.count({
        where: {
          id: clinicId,
          expiresAt: { lt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) }
        }
      }),

      // Recent activity
      db.auditLog.findMany({
        where: {
          clinicId,
          createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
        },
        include: {
          user: { select: { id: true, name: true, email: true } }
        },
        orderBy: { createdAt: "desc" },
        take: 20
      })
    ]);

    // Process data into structured format
    const occupancyRate =
      totalAppointments > 0 && activeDoctors > 0
        ? Math.min(100, Math.round((todayAppointments / (activeDoctors * 8)) * 100))
        : 0;

    // Format today's appointments
    const formattedTodayAppointments = todayAppointmentsList.map(apt => ({
      id: apt.id,
      time: apt.appointmentDate.toLocaleTimeString(),
      patientName: apt.patient?.user?.name || `${apt.patient?.firstName} ${apt.patient?.lastName}` || "Unknown",
      doctorName: apt.doctor?.user?.name || apt.doctor?.name || "Unknown",
      status: apt.status || "SCHEDULED"
    }));

    // Process weekly appointments by day
    const weeklyAppointmentsByDayFormatted = (
      weeklyAppointmentsByDay as Array<{ day_of_week: number; count: number; date: string }>
    ).map(item => ({
      day: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][item.day_of_week],
      count: Number(item.count),
      date: item.date
    }));

    // Process weekly top doctors
    const formattedTopDoctors = weeklyTopDoctors.map(doctor => ({
      id: doctor.id,
      name: doctor.name,
      appointmentCount: doctor.appointments.length,
      revenue: doctor.appointments.reduce((sum, apt) => sum + (toNumber(apt.bills?.totalAmount) || 0), 0)
    }));

    // Process monthly revenue trend
    const revenueTrend = (monthlyRevenueByWeek as Array<{ week: number; revenue: number; payment_count: number }>).map(
      item => ({
        week: Number(item.week),
        revenue: Number(item.revenue),
        appointments: Number(item.payment_count)
      })
    );

    // Process monthly popular services
    const formattedPopularServices = monthlyPopularServices.map(service => ({
      id: service.id,
      name: service.serviceName,
      count: service.appointments.length,
      revenue: service.appointments.reduce((sum, apt) => sum + (toNumber(apt.bills?.totalAmount) || 0), 0)
    }));

    // Create alerts
    const alerts = [];

    if (pendingPrescriptions > 0) {
      alerts.push({
        id: "pending-prescriptions",
        type: "warning" as const,
        title: "Expiring Prescriptions",
        message: `${pendingPrescriptions} prescriptions are about to expire or have already expired.`,
        timestamp: new Date().toISOString(),
        action: {
          label: "Review Prescriptions",
          href: "/prescriptions/pending"
        }
      });
    }

    if (dueImmunizations > 0) {
      alerts.push({
        id: "due-immunizations",
        type: "error" as const,
        title: "Overdue Immunizations",
        message: `${dueImmunizations} immunizations are overdue.`,
        timestamp: new Date().toISOString(),
        action: {
          label: "View Immunizations",
          href: "/immunizations/due"
        }
      });
    }

    if (lowStockItems > 0) {
      alerts.push({
        id: "low-stock",
        type: "warning" as const,
        title: "Low Stock Alert",
        message: `${lowStockItems} inventory items are below reorder point.`,
        timestamp: new Date().toISOString(),
        action: {
          label: "Review Inventory",
          href: "/inventory/low-stock"
        }
      });
    }

    if (expiringLicenses > 0) {
      alerts.push({
        id: "expiring-licenses",
        type: "info" as const,
        title: "License Expiring Soon",
        message: `${expiringLicenses} clinic licenses will expire within 30 days.`,
        timestamp: new Date().toISOString(),
        action: {
          label: "Manage Licenses",
          href: "/settings/licenses"
        }
      });
    }

    // Process recent activity
    const formattedRecentActivity = recentActivity.map(activity => ({
      id: activity.id,
      type: mapActionToType(activity.action),
      action: mapActionToActivity(activity.action),
      description: activity.details || `${activity.action} operation performed`,
      user: activity.user?.name || "System",
      timestamp: activity.createdAt.toISOString()
    }));

    logger.info("Dashboard stats fetched successfully", {
      clinicId,
      totalPatients,
      todayAppointments,
      monthlyRevenue: monthlyRevenue._sum.amountPaid || 0
    });

    return {
      overview: {
        totalPatients,
        totalAppointments,
        activeDoctors,
        activeStaff,
        occupancyRate,
        // Add these helper fields to make frontend access cleaner
        pendingPrescriptionsCount: pendingPrescriptions,
        lowStockItemsCount: lowStockItems
      },
      today: {
        appointments: todayAppointments,
        appointmentsList: formattedTodayAppointments,
        revenue: toNumber(todayRevenue._sum.amountPaid) || 0,
        completedAppointments: todayCompletedAppointments,
        cancelledAppointments: todayCancelledAppointments
      },
      weekly: {
        appointmentsCount: weeklyAppointments,
        appointmentsByDay: weeklyAppointmentsByDayFormatted,
        newPatientsCount: weeklyNewPatients,
        revenue: toNumber(weeklyRevenue._sum.amountPaid) || 0,
        topDoctors: formattedTopDoctors
      },
      monthly: {
        appointmentsCount: monthlyAppointments,
        newPatientsCount: monthlyNewPatients,
        revenue: toNumber(monthlyRevenue._sum.amountPaid) || 0,
        revenueTrend,
        averageWaitTime: Math.round((monthlyAvgWaitTime as Array<{ avg_wait_time: number }>)[0]?.avg_wait_time || 0),
        patientSatisfaction: calculatePatientSatisfaction(), // Implement based on your survey data
        popularServices: formattedPopularServices
      },
      alerts,
      recentActivity: formattedRecentActivity
    };
  } catch (error) {
    logger.error("Failed to fetch dashboard stats", { error });
    throw error;
  }
});

// ============================================
// Helper Functions
// ============================================

function mapActionToType(action: string): "appointment" | "patient" | "payment" | "prescription" {
  const lowerAction = action.toLowerCase();
  if (lowerAction.includes("appointment")) return "appointment";
  if (lowerAction.includes("patient")) return "patient";
  if (lowerAction.includes("payment")) return "payment";
  if (lowerAction.includes("prescription")) return "prescription";
  return "appointment";
}

function mapActionToActivity(action: string): "created" | "updated" | "cancelled" | "completed" {
  const lowerAction = action.toLowerCase();
  if (lowerAction.includes("create")) return "created";
  if (lowerAction.includes("update")) return "updated";
  if (lowerAction.includes("cancel")) return "cancelled";
  if (lowerAction.includes("complete")) return "completed";
  return "updated";
}

function calculatePatientSatisfaction(): number {
  // Implement based on your survey/review data
  // For now, return a default or calculate from database
  return 4.5;
}

// ============================================
// Specialized Dashboard Procedures
// ============================================

export const getRecentAppointments = dashboardProcedure
  .input(
    z.object({
      limit: z.number().int().min(1).max(50).default(10),
      status: z.enum(["SCHEDULED", "COMPLETED", "CANCELLED", "NO_SHOW"]).optional()
    })
  )
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const clinicId = context.clinic?.id;

    logger.debug("Fetching recent appointments", { limit: input.limit, status: input.status });

    const appointments = await db.appointment.findMany({
      where: {
        clinicId,
        isDeleted: false,
        ...(input.status && { status: input.status })
      },
      include: {
        patient: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            phone: true,
            user: { select: { name: true } }
          }
        },
        doctor: {
          select: {
            id: true,
            name: true,
            specialty: true,
            user: { select: { name: true } }
          }
        },
        service: { select: { id: true, serviceName: true, price: true } },
        bills: { where: { status: "PAID" }, select: { totalAmount: true } }
      },
      orderBy: { appointmentDate: "desc" },
      take: input.limit
    });

    return JSON.parse(JSON.stringify(appointments)) as typeof appointments;
  });

export const getRevenueOverview = dashboardProcedure
  .input(
    z.object({
      startDate: z.coerce.date(),
      endDate: z.coerce.date(),
      groupBy: z.enum(["day", "week", "month"]).default("day")
    })
  )
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const clinicId = context.clinic?.id;
    const { startDate, endDate, groupBy } = input;

    logger.debug("Fetching revenue overview", { startDate, endDate, groupBy });

    let groupByClause: string;
    switch (groupBy) {
      case "day":
        groupByClause = "DATE(payment_date)";
        break;
      case "week":
        groupByClause = "WEEK(payment_date)";
        break;
      case "month":
        groupByClause = "MONTH(payment_date)";
        break;
    }

    const revenue = await db.$queryRaw`
      SELECT
        ${groupByClause} as period,
        SUM(amount_paid) as total,
        COUNT(*) as count,
        AVG(amount_paid) as average
      FROM payment
      WHERE clinic_id = ${clinicId}
        AND status = 'PAID'
        AND payment_date BETWEEN ${startDate} AND ${endDate}
      GROUP BY period
      ORDER BY period ASC
    `;

    const totalRevenue = await db.payment.aggregate({
      where: {
        clinicId,
        status: "PAID",
        paymentDate: { gte: startDate, lte: endDate }
      },
      _sum: { amountPaid: true },
      _count: true
    });

    return {
      revenue: JSON.parse(JSON.stringify(revenue)),
      summary: {
        total: totalRevenue._sum.amountPaid || 0,
        transactionCount: totalRevenue._count,
        averageTransaction:
          totalRevenue._count > 0 ? toNumber(totalRevenue._sum.amountPaid || 0) / totalRevenue._count : 0
      }
    };
  });

export const getPatientDemographics = dashboardProcedure.handler(async ({ context }) => {
  const { db, logger } = context;
  const clinicId = context.clinic?.id;

  logger.debug("Fetching patient demographics");

  const [ageGroups, genderDistribution, locations] = await Promise.all([
    db.$queryRaw`
        SELECT
          CASE
            WHEN age < 18 THEN '0-17'
            WHEN age BETWEEN 18 AND 30 THEN '18-30'
            WHEN age BETWEEN 31 AND 50 THEN '31-50'
            WHEN age BETWEEN 51 AND 70 THEN '51-70'
            ELSE '70+'
          END as age_group,
          COUNT(*) as count
        FROM patient
        WHERE clinic_id = ${clinicId} AND is_deleted = false AND age IS NOT NULL
        GROUP BY age_group
        ORDER BY MIN(age)
      `,
    db.patient.groupBy({
      by: ["gender"],
      where: { clinicId, isDeleted: false },
      _count: true
    }),
    db.patient.groupBy({
      by: ["address"],
      where: { clinicId, isDeleted: false, address: { not: null } },
      _count: true,
      orderBy: { _count: { address: "desc" } },
      take: 10
    })
  ]);

  return {
    ageGroups: JSON.parse(JSON.stringify(ageGroups)),
    genderDistribution,
    topLocations: locations
  };
});

export const getDoctorPerformance = dashboardProcedure
  .input(
    z.object({
      period: z.enum(["week", "month", "year"]).default("month"),
      doctorId: z.string().optional()
    })
  )
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const clinicId = context.clinic?.id;

    // Safety check for clinic context
    if (!clinicId) {
      throw new Error("Clinic context not found");
    }

    const { period, doctorId } = input;

    const startDate = new Date();
    switch (period) {
      case "week":
        startDate.setDate(startDate.getDate() - 7);
        break;
      case "month":
        startDate.setMonth(startDate.getMonth() - 1);
        break;
      case "year":
        startDate.setFullYear(startDate.getFullYear() - 1);
        break;
    }

    logger.debug("Fetching doctor performance", { period, doctorId, startDate });

    const where = {
      clinicId,
      isDeleted: false,
      ...(doctorId && { id: doctorId })
    };

    // 1. Fetch the data with relations - change from 'reviews' to 'ratings'
    const doctors = await db.doctor.findMany({
      where,
      include: {
        appointments: {
          where: {
            appointmentDate: { gte: startDate }
          },
          include: {
            bills: { where: { status: "PAID" }, select: { totalAmount: true } },
            patient: { select: { id: true } }
          }
        },
        ratings: {
          // Changed from 'reviews' to 'ratings'
          where: { createdAt: { gte: startDate } },
          select: { rating: true }
        }
      }
    });

    // 2. Map the performance - update references
    const performance = doctors.map(doctor => ({
      id: doctor.id,
      name: doctor.name,
      specialization: doctor.specialty,

      totalAppointments: doctor.appointments?.length ?? 0,

      totalRevenue: doctor.appointments?.reduce((sum, apt) => sum + (Number(apt.bills?.totalAmount) || 0), 0) ?? 0,

      averageRating:
        (doctor.ratings?.length ?? 0) > 0 // Changed from 'reviews' to 'ratings'
          ? (doctor.ratings?.reduce((sum, r) => sum + r.rating, 0) ?? 0) / (doctor.ratings?.length || 1)
          : 0,

      reviewCount: doctor.ratings?.length ?? 0, // Changed from 'reviews' to 'ratings'

      uniquePatients: new Set(doctor.appointments?.map(apt => apt.patientId)).size,

      completionRate:
        (doctor.appointments?.length ?? 0) > 0
          ? Math.round(
              ((doctor.appointments?.filter(apt => apt.status === "COMPLETED").length ?? 0) /
                (doctor.appointments?.length || 1)) *
                100
            )
          : 0
    }));

    return JSON.parse(JSON.stringify(performance));
  });
