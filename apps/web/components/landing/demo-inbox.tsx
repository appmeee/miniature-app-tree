'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    CuteSparklesIcon,
    CuteSendIcon,
    CuteEditIcon,
    CuteCheckIcon,
    CuteXIcon,
    CuteStarIcon,
    CuteCalendarIcon,
    CuteBellIcon,
    CuteListChecksIcon,
} from '@/components/icons/cute-icons';
import {
    GmailIcon,
    SlackIcon,
    DiscordIcon,
    IMessageIcon,
    WhatsAppIcon
} from '@/components/icons/channel-icons';
import { Button } from '@/components/ui/button';

// Sample messages with AI drafts
const sampleMessages = [
    {
        id: '1',
        platform: 'slack' as const,
        from: 'Sarah Chen',
        channel: '#design',
        subject: 'Logo feedback needed',
        preview: 'Hey! Can you review the new logo variants I sent over? We need to finalize by EOD.',
        time: '2m ago',
        unread: true,
        priority: 'high',
        aiDraft: "Love variant B! The gradient really pops. Let's go with that one. I'll update the brand guidelines.",
    },
    {
        id: '2',
        platform: 'gmail' as const,
        from: 'AWS Billing',
        channel: '',
        subject: 'Your December Invoice',
        preview: 'Your invoice for December 2024 is now available. Amount due: $847.32.',
        time: '15m ago',
        unread: true,
        priority: 'low',
        aiDraft: "Thanks, I've saved this to our expenses folder and forwarded to accounting.",
    },
    {
        id: '3',
        platform: 'discord' as const,
        from: 'Mike Johnson',
        channel: 'React Community',
        subject: 'Question about hooks',
        preview: 'Anyone know how to properly handle cleanup in useEffect with async calls?',
        time: '1h ago',
        unread: false,
        priority: 'medium',
        aiDraft: "Great question! You'll want to use an AbortController. Here's a pattern I use...",
    },
    {
        id: '4',
        platform: 'imessage' as const,
        from: 'Mom',
        channel: '',
        subject: '',
        preview: 'Are you coming to dinner on Sunday? Dad is making his famous lasagna 🍝',
        time: '3h ago',
        unread: true,
        priority: 'high',
        aiDraft: "Wouldn't miss it! I'll bring dessert. See you at 6?",
    },
    {
        id: '5',
        platform: 'whatsapp' as const,
        from: 'Alex Rivera',
        channel: '',
        subject: '',
        preview: 'Sent you the photos from the offsite. The team looks great! 📸',
        time: '5h ago',
        unread: false,
        priority: 'low',
        aiDraft: "Thanks Alex! These came out amazing. I'll share them in the #general channel.",
    },
];

const platformIcons = {
    slack: SlackIcon,
    gmail: GmailIcon,
    discord: DiscordIcon,
    imessage: IMessageIcon,
    whatsapp: WhatsAppIcon,
};

const platformColors = {
    slack: 'from-[#4A154B]/20 to-[#611F69]/20',
    gmail: 'from-[#EA4335]/20 to-[#FBBC04]/20',
    discord: 'from-[#5865F2]/20 to-[#7289DA]/20',
    imessage: 'from-[#34C759]/20 to-[#30D158]/20',
    whatsapp: 'from-[#25D366]/20 to-[#128C7E]/20',
};

export function DemoInbox() {
    const [selectedMessage, setSelectedMessage] = useState<string | null>(null);
    const [approvedMessages, setApprovedMessages] = useState<Set<string>>(new Set());
    const [readMessages, setReadMessages] = useState<Set<string>>(new Set());
    const [viewMode, setViewMode] = useState<'desktop' | 'web'>('desktop');
    const [showCalendar, setShowCalendar] = useState(false);
    const [selectedChannel, setSelectedChannel] = useState<string>('all');
    const [radarView, setRadarView] = useState<'default' | 'summary' | 'prioritize' | 'extract' | 'smart_reply'>('default');
    const [viewPending, setViewPending] = useState(false);
    const [isPrioritizing, setIsPrioritizing] = useState(false);

    // Filter by channel first
    let displayedMessages = selectedChannel === 'all'
        ? [...sampleMessages]
        : sampleMessages.filter(m => m.platform === selectedChannel);

    // Then filter by pending if active
    if (viewPending) {
        displayedMessages = displayedMessages.filter(m => m.unread && !readMessages.has(m.id));
    }

    const handlePrioritize = () => {
        setIsPrioritizing(true);
        setTimeout(() => {
            setRadarView('prioritize');
            setIsPrioritizing(false);
        }, 800);
    };

    const selected = displayedMessages.find(m => m.id === selectedMessage) || displayedMessages[0] || null;

    const handleSelectMessage = (id: string) => {
        setSelectedMessage(id);
        setReadMessages(prev => new Set([...prev, id]));
    };

    const handleApprove = (id: string) => {
        setApprovedMessages(prev => new Set([...prev, id]));
        // Keep the "Sent!" state visible - user can click elsewhere to dismiss
    };

    return (
        <section className="py-24 px-4 bg-gradient-to-b from-slate-50 via-white to-slate-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 relative overflow-hidden">
            {/* Background Effects */}
            <div className="absolute inset-0 pointer-events-none">
                <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-teal-500/5 rounded-full blur-3xl" />
                <div className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] bg-indigo-500/5 rounded-full blur-[100px]" />
            </div>

            <div className="max-w-6xl mx-auto relative z-10">
                {/* Section Header */}
                <div className="text-center mb-16">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 mb-6 shadow-sm"
                    >
                        <CuteSparklesIcon className="w-4 h-4 text-teal-500" />
                        <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Try it yourself</span>
                    </motion.div>

                    <motion.h2
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ delay: 0.1 }}
                        className="text-4xl md:text-5xl font-bold text-slate-900 dark:text-white mb-4"
                    >
                        See the AI in <span className="text-teal-600 dark:text-teal-400">action</span>
                    </motion.h2>
                    <motion.p
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ delay: 0.2 }}
                        className="text-xl text-slate-600 dark:text-slate-400 max-w-2xl mx-auto mb-8"
                    >
                        Click a message to see how the AI drafts responses in your voice.
                    </motion.p>

                    {/* Desktop/Mobile Toggle */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ delay: 0.25 }}
                        className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800"
                    >
                        <button
                            onClick={() => setViewMode('desktop')}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${viewMode === 'desktop'
                                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
                                }`}
                        >
                            💻 Desktop
                        </button>
                        <button
                            onClick={() => setViewMode('web')}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${viewMode === 'web'
                                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
                                }`}
                        >
                            🌐 Web
                        </button>
                    </motion.div>
                </div>

                {/* Demo Container */}
                <motion.div
                    initial={{ opacity: 0, y: 40 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.3, duration: 0.6 }}
                    className="relative"
                >
                    {/* 3D Perspective Container */}
                    <div className={`relative mx-auto transition-all duration-500 ${viewMode === 'web' ? 'max-w-6xl' : 'max-w-4xl'
                        }`}>
                        {/* Horizontal scroll wrapper for mobile - allows panning on small screens */}
                        <div className="overflow-x-auto pb-4 -mx-4 px-4 scrollbar-hide">
                        {/* Glow Effect */}
                        <div className="absolute -inset-4 bg-gradient-to-r from-teal-500/20 via-cyan-500/20 to-indigo-500/20 rounded-3xl blur-2xl opacity-50" />

                        {/* Main Card - min-width ensures it doesn't shrink on mobile */}
                        <div className={`relative bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden ${
                            viewMode === 'web' ? 'min-w-[900px]' : 'min-w-[600px]'
                        }`}>

                            {/* Desktop Mode: Electron-style with macOS window chrome */}
                            {viewMode === 'desktop' && (
                                <>
                                    {/* macOS Traffic Lights */}
                                    <div className="flex items-center gap-2 px-4 py-3 bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700">
                                        <div className="flex gap-2">
                                            <div className="w-3 h-3 rounded-full bg-[#FF5F57] hover:bg-[#FF5F57]/80 cursor-pointer" />
                                            <div className="w-3 h-3 rounded-full bg-[#FEBC2E] hover:bg-[#FEBC2E]/80 cursor-pointer" />
                                            <div className="w-3 h-3 rounded-full bg-[#28C840] hover:bg-[#28C840]/80 cursor-pointer" />
                                        </div>
                                        <div className="flex-1 text-center">
                                            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">AppMeee</span>
                                        </div>
                                        <div className="w-[52px]" /> {/* Balance the title */}
                                    </div>

                                    {/* Electron App Layout with Sidebar */}
                                    <div className="flex min-h-[420px]">
                                        {/* Sidebar - Electron style */}
                                        <div className="w-16 bg-slate-50 dark:bg-slate-800/50 border-r border-slate-200 dark:border-slate-700 flex flex-col items-center py-4 gap-3">
                                            <div className="w-10 h-10 rounded-xl bg-teal-500/10 flex items-center justify-center text-teal-600">
                                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" /></svg>
                                            </div>
                                            <div className="w-10 h-10 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center text-slate-400 cursor-pointer">
                                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                                            </div>
                                            <div className="w-10 h-10 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center text-slate-400 cursor-pointer">
                                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                                            </div>
                                        </div>

                                        {/* Message List */}
                                        <div className="w-72 border-r border-slate-200 dark:border-slate-800">
                                            {sampleMessages.map((message, index) => {
                                                const Icon = platformIcons[message.platform];
                                                const isSelected = selectedMessage === message.id;
                                                const isApproved = approvedMessages.has(message.id);

                                                return (
                                                    <motion.button
                                                        key={message.id}
                                                        initial={{ opacity: 0, x: -20 }}
                                                        animate={{ opacity: 1, x: 0 }}
                                                        transition={{ delay: index * 0.1 }}
                                                        onClick={() => handleSelectMessage(message.id)}
                                                        className={`w-full text-left p-3 border-b border-slate-100 dark:border-slate-800 transition-all duration-200 group ${isSelected
                                                            ? 'bg-teal-50 dark:bg-teal-900/20'
                                                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                                                            }`}
                                                    >
                                                        <div className="flex items-start gap-3">
                                                            <div className={`p-1.5 rounded-lg bg-gradient-to-br ${platformColors[message.platform]} shrink-0 relative`}>
                                                                <Icon size={16} />
                                                                {message.unread && !readMessages.has(message.id) && !isApproved && (
                                                                    <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-teal-500 rounded-full border-2 border-white dark:border-slate-900" />
                                                                )}
                                                            </div>
                                                            <div className="flex-1 min-w-0">
                                                                <div className="flex items-center justify-between mb-0.5">
                                                                    <span className={`font-medium text-sm ${message.unread && !readMessages.has(message.id) && !isApproved ? 'text-slate-900 dark:text-white font-bold' : 'text-slate-600 dark:text-slate-400'}`}>
                                                                        {message.from}
                                                                    </span>
                                                                    <span className="text-xs text-slate-400 flex items-center gap-1">
                                                                        {isApproved && <CuteCheckIcon className="w-3 h-3 text-green-500" />}
                                                                        {message.time}
                                                                    </span>
                                                                </div>
                                                                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                                                    {message.preview}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </motion.button>
                                                );
                                            })}
                                        </div>

                                        {/* Detail Panel */}
                                        <div className="flex-1 flex flex-col">
                                            <AnimatePresence mode="wait">
                                                {selected ? (
                                                    <motion.div
                                                        key={selected.id}
                                                        initial={{ opacity: 0, x: 20 }}
                                                        animate={{ opacity: 1, x: 0 }}
                                                        exit={{ opacity: 0, x: -20 }}
                                                        className="flex-1 p-5 flex flex-col"
                                                    >
                                                        <div className="flex items-center justify-between mb-4">
                                                            <div className="flex items-center gap-3">
                                                                <div className={`p-2 rounded-xl bg-gradient-to-br ${platformColors[selected.platform]}`}>
                                                                    {(() => { const Icon = platformIcons[selected.platform]; return <Icon size={20} />; })()}
                                                                </div>
                                                                <div>
                                                                    <h3 className="font-semibold text-slate-900 dark:text-white">{selected.from}</h3>
                                                                    <p className="text-xs text-slate-500">{selected.time}</p>
                                                                </div>
                                                            </div>
                                                            <button onClick={() => setSelectedMessage(null)} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg">
                                                                <CuteXIcon className="w-4 h-4 text-slate-400" />
                                                            </button>
                                                        </div>

                                                        <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 mb-4">
                                                            <p className="text-sm text-slate-700 dark:text-slate-300">{selected.preview}</p>
                                                        </div>

                                                        <div className="flex-1">
                                                            <div className="flex items-center gap-2 mb-2">
                                                                <CuteSparklesIcon className="w-4 h-4 text-teal-500" />
                                                                <span className="text-sm font-medium text-teal-600 dark:text-teal-400">AI Draft</span>
                                                            </div>
                                                            <motion.div
                                                                initial={{ opacity: 0, y: 10 }}
                                                                animate={{ opacity: 1, y: 0 }}
                                                                transition={{ delay: 0.2 }}
                                                                className="bg-gradient-to-br from-teal-50 to-cyan-50 dark:from-teal-900/20 dark:to-cyan-900/20 rounded-xl p-4 border border-teal-200 dark:border-teal-800"
                                                            >
                                                                <p className="text-sm text-slate-700 dark:text-slate-300 mb-3">{selected.aiDraft}</p>
                                                                <div className="flex gap-2">
                                                                    {approvedMessages.has(selected.id) ? (
                                                                        <motion.div
                                                                            initial={{ scale: 0.8, opacity: 0 }}
                                                                            animate={{ scale: 1, opacity: 1 }}
                                                                            className="flex items-center gap-2 px-4 py-2 bg-green-500 text-white rounded-lg text-sm font-medium"
                                                                        >
                                                                            <motion.div
                                                                                initial={{ scale: 0 }}
                                                                                animate={{ scale: 1 }}
                                                                                transition={{ delay: 0.1, type: "spring" }}
                                                                            >
                                                                                <CuteCheckIcon className="w-4 h-4" />
                                                                            </motion.div>
                                                                            Message Sent!
                                                                        </motion.div>
                                                                    ) : (
                                                                        <>
                                                                            <Button onClick={() => handleApprove(selected.id)} size="sm" className="bg-teal-600 hover:bg-teal-500 text-white">
                                                                                <CuteSendIcon className="w-4 h-4 mr-1" />
                                                                                Approve & Send
                                                                            </Button>
                                                                            <Button variant="outline" size="sm" className="border-slate-300 dark:border-slate-600">
                                                                                <CuteEditIcon className="w-4 h-4 mr-1" />
                                                                                Edit
                                                                            </Button>
                                                                        </>
                                                                    )}
                                                                </div>
                                                            </motion.div>
                                                        </div>
                                                    </motion.div>
                                                ) : (
                                                    <div className="flex-1 flex items-center justify-center text-slate-400">
                                                        <div className="text-center">
                                                            <CuteStarIcon className="w-10 h-10 mx-auto mb-3 opacity-20" />
                                                            <p className="text-sm">Select a message to see AI in action</p>
                                                        </div>
                                                    </div>
                                                )}
                                            </AnimatePresence>
                                        </div>
                                    </div>
                                </>
                            )}

                            {/* Web Mode: Actual AppMeee Interface */}
                            {viewMode === 'web' && (
                                <div className="flex flex-col min-h-[500px] bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-sans">
                                    {/* App Header */}
                                    <div className="h-14 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between px-4 shrink-0">
                                        <div className="flex items-center gap-4">
                                            <div className="font-bold text-lg tracking-tight">COMMAND CENTER</div>
                                            <div className="flex items-center gap-3 text-xs font-medium text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20 px-3 py-1 rounded-full">
                                                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>
                                                108 active
                                            </div>
                                        </div>

                                        <div className="flex-1 max-w-xl mx-4">
                                            <div className="relative group">
                                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                                    <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                                                </div>
                                                <input
                                                    type="text"
                                                    placeholder="Search messages..."
                                                    className="block w-full pl-10 pr-3 py-1.5 border border-slate-200 dark:border-slate-700 rounded-lg leading-5 bg-slate-50 dark:bg-slate-800 placeholder-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-teal-500/20 transition duration-150 ease-in-out sm:text-sm"
                                                />
                                                <div className="absolute inset-y-0 right-0 pr-2 flex items-center gap-1">
                                                    <span className="text-xs text-slate-400 border border-slate-200 dark:border-slate-700 rounded px-1.5 py-0.5">⌘ K</span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            <div className="relative">
                                                <button
                                                    onClick={() => setShowCalendar(!showCalendar)}
                                                    className={`p-2 rounded-lg transition-colors relative ${showCalendar ? 'bg-teal-50 text-teal-600' : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500'}`}
                                                >
                                                    <CuteCalendarIcon className="w-5 h-5" />
                                                    {!showCalendar && <div className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-white dark:border-slate-900" />}
                                                </button>

                                                {/* Calendar Dropdown */}
                                                <AnimatePresence>
                                                    {showCalendar && (
                                                        <motion.div
                                                            initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                                            animate={{ opacity: 1, y: 0, scale: 1 }}
                                                            exit={{ opacity: 0, y: 10, scale: 0.95 }}
                                                            className="absolute top-full right-0 mt-2 w-80 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden z-50"
                                                        >
                                                            <div className="p-3 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-slate-50/50 dark:bg-slate-900/50">
                                                                <h4 className="font-semibold text-sm">Today's Schedule</h4>
                                                                <span className="text-xs text-slate-500">Dec 30</span>
                                                            </div>
                                                            <div className="max-h-64 overflow-y-auto p-2">
                                                                {[
                                                                    { time: '10:00 AM', title: 'Team Sync', type: 'zoom', color: 'bg-blue-500' },
                                                                    { time: '11:30 AM', title: 'Design Review', type: 'figma', color: 'bg-purple-500' },
                                                                    { time: '2:00 PM', title: 'Client Call', type: 'phone', color: 'bg-green-500' },
                                                                    { time: '4:00 PM', title: 'Wrap Up', type: 'meet', color: 'bg-orange-500' }
                                                                ].map((event, i) => (
                                                                    <div key={i} className="flex gap-3 p-2 hover:bg-slate-50 dark:hover:bg-slate-700/50 rounded-lg cursor-default group transition-colors">
                                                                        <div className="flex flex-col items-end gap-1 min-w-[60px]">
                                                                            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{event.time}</span>
                                                                            <div className={`w-1.5 h-1.5 rounded-full ${event.color}`} />
                                                                        </div>
                                                                        <div className="border-l-2 border-slate-100 dark:border-slate-700 pl-3">
                                                                            <p className="text-sm font-medium text-slate-900 dark:text-white">{event.title}</p>
                                                                            <p className="text-xs text-slate-400 group-hover:text-teal-500 transition-colors cursor-pointer">Join Meeting →</p>
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                            <div className="p-2 border-t border-slate-100 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50">
                                                                <button className="w-full py-1.5 text-xs font-medium text-teal-600 hover:text-teal-700 hover:bg-teal-50 dark:hover:bg-teal-900/20 rounded-md transition-colors">
                                                                    View Full Calendar
                                                                </button>
                                                            </div>
                                                        </motion.div>
                                                    )}
                                                </AnimatePresence>


                                            </div>
                                            <button className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-500">
                                                <CuteBellIcon className="w-5 h-5" />
                                            </button>
                                            <div className="py-1.5 px-3 bg-teal-600 text-white text-sm font-medium rounded-lg shadow-sm shadow-teal-500/20 hover:bg-teal-700 transition-colors cursor-pointer flex items-center gap-2">
                                                <CuteSparklesIcon className="w-4 h-4" />
                                                <span>Command</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex flex-1 overflow-hidden">
                                        {/* Left Sidebar */}
                                        <div className="w-64 border-r border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex flex-col">
                                            <div className="p-4">
                                                <div className="flex items-center gap-3 mb-6">
                                                    <div className="w-8 h-8 rounded-lg bg-teal-600 flex items-center justify-center text-white font-bold">A</div>
                                                    <div>
                                                        <div className="font-semibold text-sm">AppMeee</div>
                                                        <div className="text-xs text-slate-500">Unified messaging</div>
                                                    </div>
                                                </div>

                                                <div className="space-y-6">
                                                    <div>
                                                        <div className="flex items-center justify-between px-2 mb-2">
                                                            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Channels</span>
                                                            <span className="text-slate-400 hover:text-slate-600 cursor-pointer text-lg leading-none">+</span>
                                                        </div>
                                                        <div className="space-y-1">
                                                            <button
                                                                onClick={() => setSelectedChannel('all')}
                                                                className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg transition-colors ${selectedChannel === 'all' ? 'bg-white dark:bg-slate-800 shadow-sm border border-slate-200 dark:border-slate-700' : 'hover:bg-slate-100 dark:hover:bg-slate-800/50'}`}
                                                            >
                                                                <span className="text-sm font-medium">All Messages</span>
                                                                <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${selectedChannel === 'all' ? 'text-white bg-slate-900 dark:bg-slate-700' : 'text-slate-500 bg-slate-200 dark:bg-slate-800'}`}>5</span>
                                                            </button>

                                                            <button
                                                                onClick={() => setSelectedChannel('gmail')}
                                                                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg transition-colors ${selectedChannel === 'gmail' ? 'bg-white dark:bg-slate-800 shadow-sm border border-slate-200 dark:border-slate-700' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50'}`}
                                                            >
                                                                <GmailIcon size={16} />
                                                                <span className="text-sm">Gmail</span>
                                                            </button>

                                                            <button
                                                                onClick={() => setSelectedChannel('slack')}
                                                                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg transition-colors ${selectedChannel === 'slack' ? 'bg-white dark:bg-slate-800 shadow-sm border border-slate-200 dark:border-slate-700' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50'}`}
                                                            >
                                                                <SlackIcon size={16} />
                                                                <span className="text-sm">Slack</span>
                                                            </button>

                                                            <button
                                                                onClick={() => setSelectedChannel('discord')}
                                                                className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg transition-colors ${selectedChannel === 'discord' ? 'bg-white dark:bg-slate-800 shadow-sm border border-slate-200 dark:border-slate-700' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50'}`}
                                                            >
                                                                <div className="flex items-center gap-2">
                                                                    <DiscordIcon size={16} />
                                                                    <span className="text-sm">Discord</span>
                                                                </div>
                                                                <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${selectedChannel === 'discord' ? 'text-white bg-slate-900 dark:bg-slate-700' : 'text-slate-500 bg-slate-200 dark:bg-slate-800'}`}>1</span>
                                                            </button>

                                                            <button
                                                                onClick={() => setSelectedChannel('imessage')}
                                                                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg transition-colors ${selectedChannel === 'imessage' ? 'bg-white dark:bg-slate-800 shadow-sm border border-slate-200 dark:border-slate-700' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50'}`}
                                                            >
                                                                <IMessageIcon size={16} />
                                                                <span className="text-sm">iMessage</span>
                                                            </button>

                                                            <button
                                                                onClick={() => setSelectedChannel('whatsapp')}
                                                                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg transition-colors ${selectedChannel === 'whatsapp' ? 'bg-white dark:bg-slate-800 shadow-sm border border-slate-200 dark:border-slate-700' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50'}`}
                                                            >
                                                                <WhatsAppIcon size={16} />
                                                                <span className="text-sm">WhatsApp</span>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Main Content Area */}
                                        <div className="flex flex-1">
                                            {/* Priority Radar Column - Dynamic Views */}
                                            <div className="w-72 border-r border-slate-200 dark:border-slate-800 p-4 hidden xl:block bg-white dark:bg-slate-900 overflow-y-auto">
                                                <div className="flex items-center justify-between mb-4">
                                                    <h3 className="font-semibold flex items-center gap-2">
                                                        {radarView !== 'default' && (
                                                            <button
                                                                onClick={() => setRadarView('default')}
                                                                className="text-slate-400 hover:text-slate-600 mr-1"
                                                            >
                                                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                                                            </button>
                                                        )}
                                                        Priority Radar
                                                    </h3>
                                                    {radarView === 'default' && (
                                                        <div className="text-slate-400 hover:text-slate-600 cursor-pointer">
                                                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                                                        </div>
                                                    )}
                                                </div>

                                                <AnimatePresence mode="wait">
                                                    {radarView === 'default' && (
                                                        <motion.div
                                                            key="default"
                                                            initial={{ opacity: 0, x: -20 }}
                                                            animate={{ opacity: 1, x: 0 }}
                                                            exit={{ opacity: 0, x: -20 }}
                                                            className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 mb-4 border border-slate-200 dark:border-slate-700"
                                                        >
                                                            <div className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300 mb-3">
                                                                <CuteSparklesIcon className="w-4 h-4" />
                                                                AI Assistant
                                                            </div>
                                                            <div className="grid grid-cols-2 gap-2 mb-3">
                                                                <button
                                                                    onClick={handlePrioritize}
                                                                    className="bg-white dark:bg-slate-800 text-xs font-medium py-2 px-2 rounded shadow-sm border border-slate-200 dark:border-slate-700 hover:border-teal-300 dark:hover:border-teal-700 transition-colors text-left flex items-center gap-1.5 relative overflow-hidden"
                                                                >
                                                                    {isPrioritizing && (
                                                                        <motion.div
                                                                            className="absolute inset-0 bg-teal-100/50"
                                                                            initial={{ x: '-100%' }}
                                                                            animate={{ x: '100%' }}
                                                                            transition={{ duration: 0.8, ease: "easeInOut" }}
                                                                        />
                                                                    )}
                                                                    <svg className="w-3 h-3 text-teal-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                                                                    Prioritize
                                                                </button>
                                                                <button
                                                                    onClick={() => setRadarView('summary')}
                                                                    className="bg-white dark:bg-slate-800 text-xs font-medium py-2 px-2 rounded shadow-sm border border-slate-200 dark:border-slate-700 hover:border-purple-300 dark:hover:border-purple-700 transition-colors text-left flex items-center gap-1.5"
                                                                >
                                                                    <svg className="w-3 h-3 text-purple-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16m-7 6h7" /></svg>
                                                                    Summarize
                                                                </button>
                                                                <button
                                                                    onClick={() => setRadarView('extract')}
                                                                    className="bg-white dark:bg-slate-800 text-xs font-medium py-2 px-2 rounded shadow-sm border border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-700 transition-colors text-left flex items-center gap-1.5"
                                                                >
                                                                    <CuteListChecksIcon className="w-3 h-3 text-blue-500" />
                                                                    Extract Actions
                                                                </button>
                                                                <button
                                                                    onClick={() => setRadarView('smart_reply')}
                                                                    className="bg-white dark:bg-slate-800 text-xs font-medium py-2 px-2 rounded shadow-sm border border-slate-200 dark:border-slate-700 hover:border-green-300 dark:hover:border-green-700 transition-colors text-left flex items-center gap-1.5"
                                                                >
                                                                    <CuteSendIcon className="w-3 h-3 text-green-500" />
                                                                    Smart Reply
                                                                </button>
                                                            </div>
                                                            <button
                                                                onClick={() => setViewPending(!viewPending)}
                                                                className={`w-full text-xs font-medium py-2 rounded border transition-colors flex items-center justify-center gap-2 ${viewPending ? 'bg-slate-100 border-slate-300 text-slate-900' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50'}`}
                                                            >
                                                                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
                                                                {viewPending ? 'View All' : 'View Pending (7)'}
                                                            </button>
                                                        </motion.div>
                                                    )}

                                                    {radarView === 'summary' && (
                                                        <motion.div
                                                            key="summary"
                                                            initial={{ opacity: 0, x: 20 }}
                                                            animate={{ opacity: 1, x: 0 }}
                                                            exit={{ opacity: 0, x: 20 }}
                                                            className="space-y-4"
                                                        >
                                                            <div className="bg-teal-50 dark:bg-teal-900/10 rounded-xl p-3 border border-teal-100 dark:border-teal-900/20 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                                                                These messages require attention regarding <span className="font-semibold text-teal-700 dark:text-teal-400">Design Approvals</span> and <span className="font-semibold text-teal-700 dark:text-teal-400">Billing</span>. Also, a family dinner confirmation is pending.
                                                            </div>
                                                            
                                                            <div>
                                                                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Key Points</h4>
                                                                <ul className="space-y-2">
                                                                    {[
                                                                        "Sarah needs logo feedback by EOD",
                                                                        "AWS Invoice ($847.32) is ready",
                                                                        "Mom expects RSVP for Sunday dinner",
                                                                        "Mike has a React hook question"
                                                                    ].map((point, i) => (
                                                                        <li key={i} className="flex gap-2 text-xs text-slate-600 dark:text-slate-300">
                                                                            <span className="w-1 h-1 rounded-full bg-teal-500 mt-1.5 shrink-0" />
                                                                            {point}
                                                                        </li>
                                                                    ))}
                                                                </ul>
                                                            </div>
                                                            
                                                            <div className="pt-2">
                                                                <span className="bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide">Sentiment: Mixed</span>
                                                            </div>
                                                        </motion.div>
                                                    )}

                                                    {radarView === 'extract' && (
                                                        <motion.div
                                                            key="extract"
                                                            initial={{ opacity: 0, x: 20 }}
                                                            animate={{ opacity: 1, x: 0 }}
                                                            exit={{ opacity: 0, x: 20 }}
                                                            className="space-y-4"
                                                        >
                                                            <p className="text-xs text-slate-500">Extracted action items from recent conversations:</p>
                                                            <div className="space-y-2">
                                                                {[
                                                                    { text: "Review Logo Variant B", from: "Sarah (Slack)", prio: "High" },
                                                                    { text: "Forward AWS Invoice", from: "AWS (Gmail)", prio: "High" },
                                                                    { text: "Confirm Dinner 6PM", from: "Mom (iMessage)", prio: "Med" },
                                                                    { text: "Answer React Question", from: "Mike (Discord)", prio: "Low" }
                                                                ].map((item, i) => (
                                                                    <div key={i} className="bg-blue-50 dark:bg-blue-900/10 rounded-lg p-2.5 border border-blue-100 dark:border-blue-900/20 flex gap-2 items-start">
                                                                        <div className="mt-0.5 w-4 h-4 rounded border-2 border-blue-400 shrink-0" />
                                                                        <div>
                                                                            <div className="text-xs font-medium text-slate-800 dark:text-slate-200">{item.text}</div>
                                                                            <div className="text-[10px] text-slate-400 flex gap-2 mt-1">
                                                                                <span>{item.from}</span>
                                                                                <span className={`font-semibold ${item.prio === 'High' ? 'text-orange-500' : 'text-slate-500'}`}>{item.prio}</span>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                            <Button size="sm" className="w-full bg-blue-600 hover:bg-blue-500 text-white h-8 text-xs">
                                                                Add All to Todoist
                                                            </Button>
                                                        </motion.div>
                                                    )}

                                                    {radarView === 'smart_reply' && (
                                                        <motion.div
                                                            key="smart_reply"
                                                            initial={{ opacity: 0, x: 20 }}
                                                            animate={{ opacity: 1, x: 0 }}
                                                            exit={{ opacity: 0, x: 20 }}
                                                            className="space-y-4"
                                                        >
                                                             <p className="text-xs text-slate-500">Drafted fast replies for high priority items:</p>
                                                             
                                                             <div className="space-y-3">
                                                                {[
                                                                    { to: "Sarah Chen", draft: "Logo B looks great! Let's proceed." },
                                                                    { to: "AWS Billing", draft: "Forwarded to accounting." },
                                                                    { to: "Mom", draft: "See you Sunday at 6pm!" }
                                                                ].map((reply, i) => (
                                                                     <div key={i} className="bg-green-50 dark:bg-green-900/10 rounded-lg p-3 border border-green-100 dark:border-green-900/20">
                                                                        <div className="flex justify-between items-center mb-1.5">
                                                                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">To: {reply.to}</span>
                                                                            <button className="text-[10px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 rounded text-slate-500 hover:text-green-600">Edit</button>
                                                                        </div>
                                                                        <div className="text-xs text-slate-600 dark:text-slate-400 italic bg-white/50 dark:bg-black/20 p-2 rounded">"{reply.draft}"</div>
                                                                     </div>
                                                                ))}
                                                             </div>

                                                             <Button size="sm" className="w-full bg-green-600 hover:bg-green-500 text-white h-8 text-xs gap-2">
                                                                <CuteSendIcon className="w-3 h-3" />
                                                                Send All (3)
                                                             </Button>
                                                        </motion.div>
                                                    )}

                                                    {radarView === 'prioritize' && (
                                                        <motion.div
                                                            key="prioritize"
                                                            initial={{ opacity: 0, x: 20 }}
                                                            animate={{ opacity: 1, x: 0 }}
                                                            exit={{ opacity: 0, x: 20 }}
                                                            className="space-y-3"
                                                        >
                                                            <p className="text-xs text-slate-500 mb-2">Critical messages requiring attention</p>
                                                            {sampleMessages.filter(m => m.priority === 'high').map(msg => (
                                                                <div key={msg.id} className="bg-orange-50 dark:bg-orange-900/10 rounded-lg p-3 border border-orange-100 dark:border-orange-900/20">
                                                                    <div className="flex items-center gap-2 mb-1">
                                                                        <span className="bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400 text-[10px] font-bold px-1.5 py-0.5 rounded uppercase">HIGH</span>
                                                                        <span className="text-xs text-slate-400">{msg.platform}</span>
                                                                    </div>
                                                                    <div className="font-semibold text-sm text-slate-900 dark:text-slate-100 mb-0.5">{msg.from}</div>
                                                                    <div className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mb-2 italic">
                                                                        "{msg.preview}"
                                                                    </div>
                                                                    <div className="text-[10px] text-slate-500 border-t border-orange-100 dark:border-orange-900/20 pt-2 flex gap-1">
                                                                         <span className="text-teal-600 dark:text-teal-400 font-medium">Suggestion:</span> 
                                                                         {msg.aiDraft.substring(0, 40)}...
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </motion.div>
                                                    )}
                                                </AnimatePresence>
                                            </div>

                                            {/* Inbox List */}
                                            <div className="w-80 border-r border-slate-200 dark:border-slate-800 flex flex-col bg-white dark:bg-slate-900">
                                                <div className="p-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                                                    <div className="font-semibold flex items-center gap-2">
                                                        Inbox
                                                        <svg className="w-3 h-3 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" /></svg>
                                                    </div>
                                                    <div className="text-slate-400 text-xs font-medium flex gap-3">
                                                        <span className="text-slate-900 dark:text-white cursor-pointer hover:underline">All</span>
                                                        <span className="cursor-pointer hover:text-slate-600">Starred</span>
                                                    </div>
                                                </div>
                                                <div className="overflow-y-auto">
                                                    {displayedMessages.length > 0 ? (
                                                        displayedMessages.map((message, index) => {
                                                            const Icon = platformIcons[message.platform];
                                                            const isSelected = selectedMessage === message.id;
                                                            const isApproved = approvedMessages.has(message.id);

                                                            return (
                                                                <motion.button
                                                                    key={message.id}
                                                                    layout
                                                                    initial={{ opacity: 0, y: 10 }}
                                                                    animate={{ opacity: 1, y: 0 }}
                                                                    transition={{ delay: index * 0.08 }}
                                                                    onClick={() => handleSelectMessage(message.id)}
                                                                    className={`w-full text-left p-4 border-b border-slate-100 dark:border-slate-800 transition-all ${isSelected
                                                                        ? 'bg-teal-50 dark:bg-teal-900/20'
                                                                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                                                                        }`}
                                                                >
                                                                    <div className="flex gap-3">
                                                                        <div className="relative shrink-0 pt-1">
                                                                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white bg-gradient-to-br ${platformColors[message.platform]}`}>
                                                                                {message.from.charAt(0)}
                                                                            </div>
                                                                            <div className="absolute -bottom-1 -right-1 bg-white dark:bg-slate-900 rounded-full p-0.5">
                                                                                <Icon size={12} />
                                                                            </div>
                                                                            {message.unread && !readMessages.has(message.id) && !isApproved && (
                                                                                <div className="absolute top-0 right-0 w-2.5 h-2.5 bg-teal-500 rounded-full border-2 border-white dark:border-slate-900" />
                                                                            )}
                                                                        </div>
                                                                        <div className="flex-1 min-w-0">
                                                                            <div className="flex items-center justify-between mb-0.5">
                                                                                <span className={`text-sm truncate pr-2 ${message.unread && !readMessages.has(message.id) && !isApproved ? 'font-bold text-slate-900 dark:text-white' : 'font-medium text-slate-700 dark:text-slate-200'}`}>
                                                                                    {message.from}
                                                                                </span>
                                                                            </div>
                                                                            <p className="text-xs text-slate-600 dark:text-slate-400 truncate mb-1.5">{message.preview}</p>
                                                                            <div className="flex items-center gap-1.5">
                                                                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-500">
                                                                                    <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
                                                                                    Social
                                                                                </span>
                                                                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium border border-slate-200 dark:border-slate-700 text-slate-500">
                                                                                    {message.platform}
                                                                                </span>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                </motion.button>
                                                            );
                                                        })
                                                    ) : (
                                                        <div className="p-8 text-center text-slate-400">
                                                            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 mb-3">
                                                                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 19v-8.93a2 2 0 01.89-1.664l7-4.666a2 2 0 012.22 0l7 4.666A2 2 0 0121 10.07V19M3 19a2 2 0 002 2h14a2 2 0 002-2M3 19l6.75-4.5M21 19l-6.75-4.5M3 10l6.75 4.5M21 10l-6.75 4.5m0 0l-1.14.76a2 2 0 01-2.22 0l-1.14-.76" /></svg>
                                                            </div>
                                                            <p className="text-sm">No messages</p>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Detail Panel */}
                                            <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 border-l border-slate-100 dark:border-slate-800">
                                                <AnimatePresence mode="wait">
                                                    {selected ? (
                                                        <motion.div
                                                            key={selected.id}
                                                            initial={{ opacity: 0 }}
                                                            animate={{ opacity: 1 }}
                                                            exit={{ opacity: 0 }}
                                                            className="flex-1 p-8 flex flex-col max-w-3xl mx-auto w-full"
                                                        >
                                                            {/* Conversation Header */}
                                                            <div className="flex items-center justify-between mb-8 pb-4 border-b border-slate-100 dark:border-slate-800">
                                                                <div className="flex items-center gap-3">
                                                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white bg-gradient-to-br ${platformColors[selected.platform]}`}>
                                                                        {selected.from.charAt(0)}
                                                                    </div>
                                                                    <div>
                                                                        <h3 className="font-bold text-slate-900 dark:text-white text-lg">{selected.from}</h3>
                                                                        <div className="flex items-center gap-2 text-xs text-slate-500">
                                                                            <span>{selected.time}</span>
                                                                            <span>•</span>
                                                                            <span className="capitalize">{selected.platform}</span>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div className="flex gap-2">
                                                                    <button className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400">
                                                                        <CuteStarIcon className="w-5 h-5" />
                                                                    </button>
                                                                    <button className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400">
                                                                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" /></svg>
                                                                    </button>
                                                                </div>
                                                            </div>

                                                            <div className="space-y-6 mb-8">
                                                                <div className="flex gap-4">
                                                                    <div className="flex-1">
                                                                        <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl rounded-tl-none p-5 text-slate-800 dark:text-slate-200 leading-relaxed text-sm shadow-sm ring-1 ring-slate-900/5">
                                                                            <p>{selected.preview}</p>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            <div className="mt-auto">
                                                                <div className="flex items-center gap-2 mb-3">
                                                                    <div className="flex items-center gap-1.5 text-teal-600 bg-teal-50 dark:bg-teal-900/20 px-2 py-1 rounded text-xs font-semibold">
                                                                        <CuteSparklesIcon className="w-3 h-3" />
                                                                        AI Suggested Reply
                                                                    </div>
                                                                </div>
                                                                <motion.div
                                                                    initial={{ opacity: 0, y: 10 }}
                                                                    animate={{ opacity: 1, y: 0 }}
                                                                    className="bg-white dark:bg-slate-800 rounded-2xl border border-teal-100 dark:border-teal-900/30 shadow-lg shadow-teal-900/5 overflow-hidden"
                                                                >
                                                                    <div className="p-4 bg-gradient-to-r from-teal-50/50 to-transparent dark:from-teal-900/10">
                                                                        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{selected.aiDraft}</p>
                                                                    </div>
                                                                    <div className="p-2 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-100 dark:border-slate-700 flex justify-end gap-2">
                                                                        {approvedMessages.has(selected.id) ? (
                                                                            <motion.div
                                                                                initial={{ scale: 0.9 }}
                                                                                animate={{ scale: 1 }}
                                                                                className="flex items-center gap-2 px-4 py-1.5 bg-green-600 text-white rounded-lg text-sm font-medium shadow-sm"
                                                                            >
                                                                                <CuteCheckIcon className="w-4 h-4" />
                                                                                Sent!
                                                                            </motion.div>
                                                                        ) : (
                                                                            <>
                                                                                <button className="px-3 py-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors flex items-center gap-1.5">
                                                                                    <CuteEditIcon className="w-3.5 h-3.5" />
                                                                                    Edit
                                                                                </button>
                                                                                <button
                                                                                    onClick={() => handleApprove(selected.id)}
                                                                                    className="px-3 py-1.5 text-sm font-medium bg-teal-600 hover:bg-teal-700 text-white rounded-lg shadow-sm shadow-teal-600/20 transition-all flex items-center gap-1.5"
                                                                                >
                                                                                    <CuteSendIcon className="w-3.5 h-3.5" />
                                                                                    Send
                                                                                </button>
                                                                            </>
                                                                        )}
                                                                    </div>
                                                                </motion.div>
                                                            </div>
                                                        </motion.div>
                                                    ) : (
                                                        <div className="flex-1 flex flex-col items-center justify-center text-slate-300 dark:text-slate-600">
                                                            <div className="w-16 h-16 rounded-2xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center mb-4">
                                                                <svg className="w-8 h-8 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
                                                            </div>
                                                            <h3 className="text-lg font-medium text-slate-900 dark:text-white mb-2">Select a conversation</h3>
                                                            <p className="text-sm max-w-xs text-center text-slate-500">Choose from your inbox to start messaging</p>
                                                        </div>
                                                    )}
                                                </AnimatePresence>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                        </div>{/* End scale wrapper */}
                    </div>
                </motion.div>
            </div>
        </section>
    );
}
