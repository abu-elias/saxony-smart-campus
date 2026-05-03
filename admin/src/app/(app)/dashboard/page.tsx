'use client';

import { useQuery } from '@tanstack/react-query';
import { Card } from '@/components/ui';
import { api, unwrap } from '@/lib/api';
import {
  LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid,
} from 'recharts';

type Dashboard = {
  totals: { students: number; doctors: number; rooms: number; sessionsToday: number };
  attendanceRateToday: number;
  atRiskCount: number;
};

type ChartPoint = { date: string; rate: number };

export default function DashboardPage() {
  const totalsQ = useQuery({
    queryKey: ['analytics', 'dashboard'],
    queryFn: () => unwrap<Dashboard>(api.get('/analytics/dashboard')),
  });
  const chartQ = useQuery({
    queryKey: ['analytics', 'chart'],
    queryFn: () => unwrap<ChartPoint[]>(api.get('/analytics/attendance/chart')),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">Welcome to the Saxony Smart Campus admin console.</p>
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Students" value={totalsQ.data?.totals.students} />
        <Stat label="Doctors" value={totalsQ.data?.totals.doctors} />
        <Stat label="Rooms" value={totalsQ.data?.totals.rooms} />
        <Stat label="Sessions today" value={totalsQ.data?.totals.sessionsToday} />
      </div>
      <Card className="p-6">
        <div className="mb-4">
          <h2 className="text-lg font-semibold">Attendance — last 14 days</h2>
          <p className="text-sm text-muted-foreground">Daily presence rate (%)</p>
        </div>
        <div className="h-72">
          <ResponsiveContainer>
            <LineChart data={chartQ.data ?? []}>
              <CartesianGrid stroke="#eee" strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis domain={[0, 100]} />
              <Tooltip />
              <Line type="monotone" dataKey="rate" stroke="hsl(var(--primary))" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value?: number }) {
  return (
    <Card className="p-5">
      <div className="text-sm text-muted-foreground">{label}</div>
      <div className="mt-1 text-3xl font-semibold">{value ?? '—'}</div>
    </Card>
  );
}
