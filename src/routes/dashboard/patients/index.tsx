// src/routes/patients/index.tsx

import { createFileRoute, Link } from "@tanstack/react-router";
import { Edit, Eye, MoreVertical, Plus, Search, Trash2 } from "lucide-react";
import { useState } from "react";

import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card, CardContent } from "#/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "#/components/ui/dropdown-menu";
import { Input } from "#/components/ui/input";

export const Route = createFileRoute("/patients/")({
  component: PatientsPage
});

function PatientsPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFilter, setSelectedFilter] = useState("all");

  // Example data - replace with actual API call
  const patients = [
    {
      id: 1,
      name: "Emma Johnson",
      age: 2,
      parent: "Sarah Johnson",
      phone: "(555) 123-4567",
      lastVisit: "2024-12-10",
      status: "active",
      gender: "Female"
    },
    {
      id: 2,
      name: "Noah Smith",
      age: 0.5,
      parent: "Michael Smith",
      phone: "(555) 234-5678",
      lastVisit: "2024-12-08",
      status: "active",
      gender: "Male"
    },
    {
      id: 3,
      name: "Olivia Brown",
      age: 4,
      parent: "Emily Brown",
      phone: "(555) 345-6789",
      lastVisit: "2024-12-05",
      status: "active",
      gender: "Female"
    },
    {
      id: 4,
      name: "Liam Davis",
      age: 1,
      parent: "David Davis",
      phone: "(555) 456-7890",
      lastVisit: "2024-12-03",
      status: "followup",
      gender: "Male"
    },
    {
      id: 5,
      name: "Sophia Martinez",
      age: 3,
      parent: "Maria Martinez",
      phone: "(555) 567-8901",
      lastVisit: "2024-12-01",
      status: "active",
      gender: "Female"
    }
  ];

  const filteredPatients = patients.filter(patient => {
    const matchesSearch =
      patient.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      patient.parent.toLowerCase().includes(searchQuery.toLowerCase());
    if (selectedFilter === "all") return matchesSearch;
    return matchesSearch && patient.status === selectedFilter;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <Badge className='bg-green-500'>Active</Badge>;
      case "followup":
        return <Badge variant='secondary'>Follow-up</Badge>;
      default:
        return <Badge variant='outline'>{status}</Badge>;
    }
  };

  return (
    <div className='min-h-screen bg-gray-50 p-6 dark:bg-gray-950'>
      <div className='mx-auto max-w-7xl'>
        {/* Header */}
        <div className='mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
          <div>
            <h1 className='font-bold text-3xl text-gray-900 dark:text-white'>Patients</h1>
            <p className='mt-1 text-gray-500'>Manage and view all patient records</p>
          </div>
          <Link to='/patients/new'>
            <Button className='bg-linear-to-r from-blue-500 to-purple-500 text-white'>
              <Plus className='mr-2 h-4 w-4' />
              Add New Patient
            </Button>
          </Link>
        </div>

        {/* Search and Filters */}
        <Card className='mb-6'>
          <CardContent className='p-4'>
            <div className='flex flex-col gap-4 sm:flex-row'>
              <div className='relative flex-1'>
                <Search className='absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-400' />
                <Input
                  className='pl-9'
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder='Search by name or parent...'
                  value={searchQuery}
                />
              </div>
              <div className='flex gap-2'>
                <Button
                  onClick={() => setSelectedFilter("all")}
                  variant={selectedFilter === "all" ? "default" : "outline"}
                >
                  All
                </Button>
                <Button
                  onClick={() => setSelectedFilter("active")}
                  variant={selectedFilter === "active" ? "default" : "outline"}
                >
                  Active
                </Button>
                <Button
                  onClick={() => setSelectedFilter("followup")}
                  variant={selectedFilter === "followup" ? "default" : "outline"}
                >
                  Follow-up
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Patients Table */}
        <Card>
          <CardContent className='p-0'>
            <div className='overflow-x-auto'>
              <table className='w-full text-sm'>
                <thead className='border-b bg-gray-50 dark:bg-gray-900'>
                  <tr>
                    <th className='px-6 py-4 text-left font-medium text-gray-500'>Patient Name</th>
                    <th className='px-6 py-4 text-left font-medium text-gray-500'>Age</th>
                    <th className='px-6 py-4 text-left font-medium text-gray-500'>Parent/Guardian</th>
                    <th className='px-6 py-4 text-left font-medium text-gray-500'>Phone</th>
                    <th className='px-6 py-4 text-left font-medium text-gray-500'>Last Visit</th>
                    <th className='px-6 py-4 text-left font-medium text-gray-500'>Status</th>
                    <th className='px-6 py-4 text-left font-medium text-gray-500'>Actions</th>
                  </tr>
                </thead>
                <tbody className='divide-y'>
                  {filteredPatients.map(patient => (
                    <tr
                      className='hover:bg-gray-50 dark:hover:bg-gray-800'
                      key={patient.id}
                    >
                      <td className='px-6 py-4 font-medium text-gray-900 dark:text-white'>{patient.name}</td>
                      <td className='px-6 py-4 text-gray-600 dark:text-gray-400'>
                        {patient.age >= 1 ? `${patient.age} yrs` : `${Math.round(patient.age * 12)} mos`}
                      </td>
                      <td className='px-6 py-4 text-gray-600 dark:text-gray-400'>{patient.parent}</td>
                      <td className='px-6 py-4 text-gray-600 dark:text-gray-400'>{patient.phone}</td>
                      <td className='px-6 py-4 text-gray-600 dark:text-gray-400'>{patient.lastVisit}</td>
                      <td className='px-6 py-4'>{getStatusBadge(patient.status)}</td>
                      <td className='px-6 py-4'>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              size='icon'
                              variant='ghost'
                            >
                              <MoreVertical className='h-4 w-4' />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align='end'>
                            <DropdownMenuItem>
                              <Eye className='mr-2 h-4 w-4' />
                              View Details
                            </DropdownMenuItem>
                            <DropdownMenuItem>
                              <Edit className='mr-2 h-4 w-4' />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem className='text-red-600'>
                              <Trash2 className='mr-2 h-4 w-4' />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
