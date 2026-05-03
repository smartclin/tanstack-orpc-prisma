// src/components/Footer.tsx
import { Link } from "@tanstack/react-router";
import { Baby, Clock, Heart, Mail, MapPin, Phone, Shield, Stethoscope } from "lucide-react";

import { Icons } from "./shared/icons";

export default function Footer() {
  const year = new Date().getFullYear();

  const quickLinks = [
    { label: "Dashboard", href: "/" },
    { label: "Patients", href: "/patients" },
    { label: "Appointments", href: "/appointments" },
    { label: "About Us", href: "/about" }
  ];

  const clinicalLinks = [
    { label: "Immunizations", href: "/immunizations" },
    { label: "Prescriptions", href: "/prescriptions" },
    { label: "Growth Tracking", href: "/growth-tracking" },
    { label: "Medical Records", href: "/medical-records" }
  ];

  const supportLinks = [
    { label: "Help Center", href: "/help" },
    { label: "Privacy Policy", href: "/privacy" },
    { label: "Terms of Service", href: "/terms" },
    { label: "Contact Us", href: "/contact" }
  ];

  return (
    <footer className='mt-auto border-gray-200 border-t bg-white dark:border-gray-800 dark:bg-gray-950'>
      {/* Main Footer */}
      <div className='mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8'>
        <div className='grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4'>
          {/* Brand Section */}
          <div className='space-y-4'>
            <div className='flex items-center gap-2'>
              <div className='flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-purple-500'>
                <Stethoscope className='h-6 w-6 text-white' />
              </div>
              <span className='bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text font-bold text-transparent text-xl'>
                Pediatric Clinic
              </span>
            </div>
            <p className='text-gray-600 text-sm dark:text-gray-400'>
              Comprehensive healthcare management platform for modern pediatric practices, providing exceptional care
              for children.
            </p>
            <div className='flex space-x-4'>
              <a
                aria-label='Twitter'
                className='rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800 dark:hover:text-gray-300'
                href='https://twitter.com'
                rel='noopener noreferrer'
                target='_blank'
              >
                <Icons.twitter className='h-5 w-5' />
              </a>
              <a
                aria-label='GitHub'
                className='rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800 dark:hover:text-gray-300'
                href='https://github.com'
                rel='noopener noreferrer'
                target='_blank'
              >
                <Icons.github className='h-5 w-5' />
              </a>
              <a
                aria-label='Email'
                className='rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800 dark:hover:text-gray-300'
                href='mailto:info@pediatricclinic.com'
              >
                <Mail className='h-5 w-5' />
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className='mb-4 font-semibold text-gray-900 text-sm uppercase tracking-wider dark:text-white'>
              Quick Links
            </h3>
            <ul className='space-y-2'>
              {quickLinks.map(link => (
                <li key={link.href}>
                  <Link
                    className='text-gray-600 text-sm transition-colors hover:text-blue-600 dark:text-gray-400 dark:hover:text-blue-400'
                    to={link.href}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Clinical Services */}
          <div>
            <h3 className='mb-4 font-semibold text-gray-900 text-sm uppercase tracking-wider dark:text-white'>
              Clinical Services
            </h3>
            <ul className='space-y-2'>
              {clinicalLinks.map(link => (
                <li key={link.href}>
                  <Link
                    className='text-gray-600 text-sm transition-colors hover:text-blue-600 dark:text-gray-400 dark:hover:text-blue-400'
                    to={link.href}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Info */}
          <div>
            <h3 className='mb-4 font-semibold text-gray-900 text-sm uppercase tracking-wider dark:text-white'>
              Contact Info
            </h3>
            <ul className='space-y-3'>
              <li className='flex items-start gap-3 text-gray-600 text-sm dark:text-gray-400'>
                <MapPin className='mt-0.5 h-4 w-4 flex-shrink-0' />
                <span>123 Healthcare Ave, Medical District, NY 10001</span>
              </li>
              <li className='flex items-center gap-3 text-gray-600 text-sm dark:text-gray-400'>
                <Phone className='h-4 w-4 flex-shrink-0' />
                <span>(555) 123-4567</span>
              </li>
              <li className='flex items-center gap-3 text-gray-600 text-sm dark:text-gray-400'>
                <Clock className='h-4 w-4 flex-shrink-0' />
                <span>Mon-Fri: 8am - 6pm</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Features Highlight */}
        <div className='mt-12 border-gray-200 border-t pt-8 dark:border-gray-800'>
          <div className='grid grid-cols-2 gap-4 md:grid-cols-4'>
            <div className='flex flex-col items-center text-center'>
              <Baby className='h-8 w-8 text-blue-500' />
              <span className='mt-2 font-medium text-gray-600 text-xs dark:text-gray-400'>Pediatric Focused</span>
            </div>
            <div className='flex flex-col items-center text-center'>
              <Heart className='h-8 w-8 text-red-500' />
              <span className='mt-2 font-medium text-gray-600 text-xs dark:text-gray-400'>Compassionate Care</span>
            </div>
            <div className='flex flex-col items-center text-center'>
              <Shield className='h-8 w-8 text-green-500' />
              <span className='mt-2 font-medium text-gray-600 text-xs dark:text-gray-400'>HIPAA Compliant</span>
            </div>
            <div className='flex flex-col items-center text-center'>
              <Clock className='h-8 w-8 text-purple-500' />
              <span className='mt-2 font-medium text-gray-600 text-xs dark:text-gray-400'>24/7 Access</span>
            </div>
          </div>
        </div>

        {/* Copyright Section */}
        <div className='mt-8 border-gray-200 border-t pt-8 dark:border-gray-800'>
          <div className='flex flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left'>
            <p className='text-gray-500 text-sm dark:text-gray-400'>
              © {year} Pediatric Clinic Management System. All rights reserved.
            </p>
            <div className='flex gap-6'>
              {supportLinks.map(link => (
                <Link
                  className='text-gray-500 text-xs transition-colors hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300'
                  key={link.href}
                  to={link.href}
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </div>
          <p className='mt-4 text-center text-gray-400 text-xs dark:text-gray-500'>
            Built with React, TanStack, and modern web technologies. Providing quality healthcare management.
          </p>
        </div>
      </div>
    </footer>
  );
}
