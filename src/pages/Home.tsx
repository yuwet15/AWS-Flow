import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Zap, Settings, Layers, GitBranch, ArrowRight } from 'lucide-react';
import { getComponents, getFlows } from '../api';
import type { AWSComponent, FlowSummary } from '../types';

interface Stats {
  lambdas: number;
  workers: number;
  sqs: number;
  flows: number;
}

export default function Home() {
  const [stats, setStats] = useState<Stats>({ lambdas: 0, workers: 0, sqs: 0, flows: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [components, flows] = await Promise.all([
          getComponents(),
          getFlows(),
        ]);
        const c = components as AWSComponent[];
        const f = flows as FlowSummary[];
        setStats({
          lambdas: c.filter((x) => x.kind === 'lambda').length,
          workers: c.filter((x) => x.kind === 'worker').length,
          sqs: c.filter((x) => x.kind === 'sqs').length,
          flows: f.length,
        });
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, []);

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
          AWS Architecture Flow Mapper
        </h1>
        <p className="mt-2 text-gray-500 dark:text-gray-400">
          Visualize and document your AWS architecture flows.
        </p>
      </div>

      {loading ? (
        <div className="text-gray-400 dark:text-gray-500">Loading...</div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            <StatCard
              label="Lambdas"
              count={stats.lambdas}
              icon={<Zap size={28} className="text-green-600 dark:text-green-400" />}
              bg="bg-green-50 dark:bg-green-950"
              border="border-green-200 dark:border-green-800"
              textColor="text-green-700 dark:text-green-300"
            />
            <StatCard
              label="Workers"
              count={stats.workers}
              icon={<Settings size={28} className="text-orange-600 dark:text-orange-400" />}
              bg="bg-orange-50 dark:bg-orange-950"
              border="border-orange-200 dark:border-orange-800"
              textColor="text-orange-700 dark:text-orange-300"
            />
            <StatCard
              label="SQS Queues"
              count={stats.sqs}
              icon={<Layers size={28} className="text-yellow-600 dark:text-yellow-400" />}
              bg="bg-yellow-50 dark:bg-yellow-950"
              border="border-yellow-200 dark:border-yellow-800"
              textColor="text-yellow-700 dark:text-yellow-300"
            />
            <StatCard
              label="Flows"
              count={stats.flows}
              icon={<GitBranch size={28} className="text-blue-600 dark:text-blue-400" />}
              bg="bg-blue-50 dark:bg-blue-950"
              border="border-blue-200 dark:border-blue-800"
              textColor="text-blue-700 dark:text-blue-300"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <QuickLink
              to="/components"
              title="Manage Components"
              description="Add and configure AWS Lambdas, Workers, and SQS queues."
            />
            <QuickLink
              to="/flows"
              title="Browse Flows"
              description="Create and edit architecture flow diagrams."
            />
          </div>
        </>
      )}
    </div>
  );
}

interface StatCardProps {
  label: string;
  count: number;
  icon: React.ReactNode;
  bg: string;
  border: string;
  textColor: string;
}

function StatCard({ label, count, icon, bg, border, textColor }: StatCardProps) {
  return (
    <div className={`rounded-xl border-2 ${bg} ${border} p-5 flex flex-col gap-2`}>
      {icon}
      <div className={`text-4xl font-bold ${textColor}`}>{count}</div>
      <div className="text-sm text-gray-600 dark:text-gray-400 font-medium">{label}</div>
    </div>
  );
}

interface QuickLinkProps {
  to: string;
  title: string;
  description: string;
}

function QuickLink({ to, title, description }: QuickLinkProps) {
  return (
    <Link
      to={to}
      className="group flex items-center justify-between rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 hover:border-blue-400 dark:hover:border-blue-500 hover:shadow-md transition-all"
    >
      <div>
        <div className="font-semibold text-gray-900 dark:text-gray-100 group-hover:text-blue-600 dark:group-hover:text-blue-400">
          {title}
        </div>
        <div className="text-sm text-gray-500 dark:text-gray-400 mt-1">{description}</div>
      </div>
      <ArrowRight
        size={18}
        className="text-gray-400 group-hover:text-blue-500 transition-colors"
      />
    </Link>
  );
}
