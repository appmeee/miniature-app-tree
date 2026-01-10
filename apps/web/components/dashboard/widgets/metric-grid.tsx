import { motion } from 'framer-motion'
import { CuteArrowUpIcon, CuteArrowDownIcon, CuteMinusIcon } from '@/components/icons/cute-icons'

export interface MetricData {
    metrics: {
        label: string;
        value: string | number;
        change?: number; // Percent change
        trend?: 'up' | 'down' | 'neutral';
        color?: string; // hex or tailwind class hint
    }[];
}

export function MetricGrid({ data }: { data: MetricData }) {
    return (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {data.metrics.map((metric, index) => (
                <motion.div
                    key={index}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: index * 0.1 }}
                    className="bg-gray-900/50 border border-gray-800 rounded-xl p-5"
                >
                    <div className="text-sm text-gray-400 font-medium mb-1">{metric.label}</div>
                    <div className="text-3xl font-bold text-white mb-2">{metric.value}</div>

                    {metric.change !== undefined && (
                        <div className="flex items-center gap-1 text-xs">
                            {metric.trend === 'up' && <CuteArrowUpIcon className="h-3 w-3 text-emerald-500" />}
                            {metric.trend === 'down' && <CuteArrowDownIcon className="h-3 w-3 text-red-500" />}
                            {metric.trend === 'neutral' && <CuteMinusIcon className="h-3 w-3 text-gray-500" />}

                            <span className={
                                metric.trend === 'up' ? 'text-emerald-500' :
                                    metric.trend === 'down' ? 'text-red-500' : 'text-gray-500'
                            }>
                                {Math.abs(metric.change)}%
                            </span>
                            <span className="text-gray-600 ml-1">vs last week</span>
                        </div>
                    )}
                </motion.div>
            ))}
        </div>
    )
}
