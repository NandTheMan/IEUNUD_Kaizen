'use client';

import { Badge } from '@/components/reui/badge';
import {
  Frame,
  FrameDescription,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from '@/components/reui/frame';
import { SessionInitializer } from '@/components/session-initializer';
import { useSession } from '@/components/session-provider';
import { Button } from '@/components/ui/button';
import {
  ArrowRight,
  ClipboardList,
  Factory,
  HardHat,
  Loader2,
  Settings2,
  Truck,
  Warehouse,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

interface BoardWorkstation {
  id: string;
  nama_ws: string;
  tipe: string;
}

const STATIC_ROLES = [
  {
    href: '/ppic',
    title: 'PPIC',
    description: 'Production Planning & Inventory Control',
    icon: ClipboardList,
  },
  {
    href: '/supervisor',
    title: 'Supervisor',
    description: 'Oversee factory floor operations',
    icon: HardHat,
  },
  {
    href: '/warehouse',
    title: 'Warehouse',
    description: 'Manage raw material inventory',
    icon: Warehouse,
  },
  {
    href: '/shipping',
    title: 'Shipping',
    description: 'Handle final product delivery',
    icon: Truck,
  },
];

const DEFAULT_WS_ROLES = [
  { href: '/ws/WS1', title: 'Workstation 1', description: 'Assy Axle', icon: Factory },
  { href: '/ws/WS2', title: 'Workstation 2', description: 'Assy Wheel', icon: Factory },
  { href: '/ws/WS3', title: 'Workstation 3', description: 'Final Assy', icon: Factory },
  { href: '/ws/WS4', title: 'Workstation 4', description: 'Quality Inspection', icon: Factory },
];

export default function HubPage() {
  const { activeSessionId, isLoadingSession, setActiveSessionId } = useSession();
  const [sessionWorkstations, setSessionWorkstations] = useState<BoardWorkstation[] | null>(null);
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

  useEffect(() => {
    if (!activeSessionId) {
      return;
    }

    let cancelled = false;
    async function fetchSessionWorkstations() {
      try {
        const res = await fetch(`${apiUrl}/sessions/${activeSessionId}/kanban-board`, {
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && Array.isArray(data?.workstations)) {
          setSessionWorkstations(data.workstations);
        }
      } catch (err) {
        console.error('Failed to load session workstations:', err);
      }
    }

    fetchSessionWorkstations();
    return () => {
      cancelled = true;
    };
  }, [activeSessionId, apiUrl]);

  const roles = useMemo(() => {
    const activeWorkstations = activeSessionId ? sessionWorkstations : null;
    const wsRoles =
      activeWorkstations !== null
        ? activeWorkstations
            .filter((ws) => ws.tipe !== 'LOGISTICS')
            .map((ws) => ({
              href: `/ws/${ws.id}`,
              title: ws.id,
              description: ws.nama_ws,
              icon: Factory,
            }))
        : DEFAULT_WS_ROLES;

    return [...STATIC_ROLES, ...wsRoles];
  }, [activeSessionId, sessionWorkstations]);

  if (isLoadingSession) {
    return (
      <div className="flex h-screen w-screen items-center justify-center gap-2 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span>Connecting...</span>
      </div>
    );
  }

  if (!activeSessionId) {
    return (
      <div className="flex min-h-screen w-screen flex-col items-center justify-center gap-4 bg-muted/50 p-4">
        <SessionInitializer onSessionStart={setActiveSessionId} />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-screen items-center justify-center bg-muted/50 p-4">
      <Frame className="w-full max-w-4xl">
        <FrameHeader className="flex-row flex-wrap items-center justify-between gap-2">
          <div>
            <FrameTitle>Welcome to the Factory Floor</FrameTitle>
            <FrameDescription>Select your role to continue.</FrameDescription>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline">Active Session: {activeSessionId}</Badge>
            <Button variant="outline" size="sm" asChild>
              <Link href="/setup">
                <Settings2 className="mr-1.5 h-3.5 w-3.5" />
                Setup Konfigurasi
              </Link>
            </Button>
          </div>
        </FrameHeader>
        <FramePanel>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {roles.map((role) => (
              <Link
                key={role.href}
                href={role.href}
                className="group block rounded-lg border border-border bg-card p-4 text-card-foreground transition-all hover:border-primary/40 hover:bg-primary/5 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <role.icon className="h-6 w-6 text-muted-foreground transition-colors group-hover:text-primary" />
                  <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 transition-all group-hover:translate-x-1 group-hover:opacity-100" />
                </div>
                <div className="mt-4">
                  <h3 className="text-base font-semibold">{role.title}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">{role.description}</p>
                </div>
              </Link>
            ))}
          </div>
        </FramePanel>
      </Frame>
    </div>
  );
}
