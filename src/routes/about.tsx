// src/routes/about.tsx
import { createFileRoute } from "@tanstack/react-router";
import { Award, Baby, Clock, Heart, Shield, Users } from "lucide-react";

import { Card, CardDescription, CardHeader, CardTitle } from "#/components/ui/card";

export const Route = createFileRoute("/about")({
  component: AboutPage
});

function AboutPage() {
  const features = [
    {
      icon: Baby,
      title: "Pediatric Focused",
      description: "Specialized tools designed specifically for pediatric care and child health monitoring."
    },
    {
      icon: Heart,
      title: "Compassionate Care",
      description: "Putting patients first with personalized attention and family-centered approach."
    },
    {
      icon: Shield,
      title: "Secure & Compliant",
      description: "HIPAA-compliant data protection with enterprise-grade security measures."
    },
    {
      icon: Clock,
      title: "24/7 Access",
      description: "Access patient records and schedule appointments anytime, anywhere."
    },
    {
      icon: Award,
      title: "Expert Team",
      description: "Led by experienced pediatric specialists and healthcare professionals."
    },
    {
      icon: Users,
      title: "Family Portal",
      description: "Engage families in their child's healthcare journey with easy access to records."
    }
  ];

  return (
    <div className='min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950'>
      {/* Hero Section */}
      <div className='relative overflow-hidden'>
        <div className='absolute inset-0 bg-gradient-to-br from-blue-500/10 to-purple-500/10' />
        <div className='relative mx-auto max-w-7xl px-6 py-24 text-center'>
          <Baby className='mx-auto h-16 w-16 text-blue-500' />
          <h1 className='mt-6 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text font-bold text-5xl text-transparent'>
            Pediatric Clinic Management
          </h1>
          <p className='mx-auto mt-4 max-w-2xl text-gray-600 text-xl dark:text-gray-400'>
            Comprehensive healthcare management platform for modern pediatric practices
          </p>
        </div>
      </div>

      {/* Mission Section */}
      <div className='mx-auto max-w-7xl px-6 py-16'>
        <div className='rounded-2xl bg-gradient-to-r from-blue-500 to-purple-500 p-8 text-center text-white'>
          <h2 className='font-bold text-3xl'>Our Mission</h2>
          <p className='mx-auto mt-4 max-w-3xl text-blue-100 text-lg'>
            To empower pediatric healthcare providers with cutting-edge technology that streamlines operations, enhances
            patient care, and improves health outcomes for children everywhere.
          </p>
        </div>
      </div>

      {/* Features Grid */}
      <div className='mx-auto max-w-7xl px-6 py-16'>
        <h2 className='mb-12 text-center font-bold text-3xl text-gray-900 dark:text-white'>Why Choose Our Platform?</h2>
        <div className='grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3'>
          {features.map(feature => (
            <Card
              className='border-none shadow-lg transition-transform hover:scale-105'
              key={feature.title}
            >
              <CardHeader>
                <div className='mb-4 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-purple-500'>
                  <feature.icon className='h-6 w-6 text-white' />
                </div>
                <CardTitle>{feature.title}</CardTitle>
                <CardDescription>{feature.description}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </div>

      {/* Stats Section */}
      <div className='bg-gradient-to-br from-blue-600 to-purple-600 py-16'>
        <div className='mx-auto max-w-7xl px-6'>
          <div className='grid grid-cols-1 gap-8 text-center text-white md:grid-cols-4'>
            <div>
              <div className='font-bold text-4xl'>5,000+</div>
              <div className='mt-2 text-blue-100'>Patients Served</div>
            </div>
            <div>
              <div className='font-bold text-4xl'>50+</div>
              <div className='mt-2 text-blue-100'>Clinic Partners</div>
            </div>
            <div>
              <div className='font-bold text-4xl'>98%</div>
              <div className='mt-2 text-blue-100'>Satisfaction Rate</div>
            </div>
            <div>
              <div className='font-bold text-4xl'>24/7</div>
              <div className='mt-2 text-blue-100'>Support Available</div>
            </div>
          </div>
        </div>
      </div>

      {/* Tech Stack */}
      <div className='mx-auto max-w-7xl px-6 py-16 text-center'>
        <h2 className='mb-8 font-bold text-3xl text-gray-900 dark:text-white'>Powered By Modern Technology</h2>
        <div className='flex flex-wrap justify-center gap-4'>
          {["React", "TanStack", "TypeScript", "Prisma", "PostgreSQL", "Tailwind CSS", "oRPC", "Better Auth"].map(
            tech => (
              <span
                className='rounded-full bg-gray-100 px-4 py-2 text-gray-700 text-sm dark:bg-gray-800 dark:text-gray-300'
                key={tech}
              >
                {tech}
              </span>
            )
          )}
        </div>
      </div>
    </div>
  );
}
