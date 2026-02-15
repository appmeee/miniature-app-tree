"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useState, useRef, ComponentType } from "react";
import {
  CuteSearchIcon,
  CuteCalendarIcon,
  CuteBellIcon,
  CuteSparklesIcon,
  CuteStarIcon,
  CuteMoreHorizontalIcon,
  CuteSendIcon,
  CutePencilIcon,
  CuteFilterIcon,
  CuteChevronLeftIcon,
  CuteCheckIcon,
  CuteZapIcon,
  CuteListChecksIcon,
  CuteFileIcon,
} from "@/components/icons/cute-icons";
import {
  GmailIcon,
  SlackIcon,
  DiscordIcon,
  IMessageIcon,
  WhatsAppIcon,
  OutlookIcon,
  TeamsIcon,
  GoogleMessagesIcon,
  GoogleVoiceIcon,
  LinkedInIcon,
  TelegramIcon,
  FacebookMessengerIcon,
  InstagramIcon,
  SignalIcon,
} from "@/components/icons/channel-icons";
import { AppLogo } from "@/components/icons/app-logo";

interface IconProps {
  className?: string;
  size?: number;
}

interface Message {
  id: number;
  avatar: string;
  avatarColor: string;
  name: string;
  preview: string;
  platform: string;
  Icon: ComponentType<IconProps>;
  urgent?: boolean;
  priority?: "high" | "medium" | "low";
}

type RadarView =
  | "default"
  | "prioritize"
  | "summarize"
  | "extract"
  | "smart_reply";
type ControlMode = "manual" | "semi_auto" | "full_auto";

const messages: Message[] = [
  {
    id: 1,
    avatar: "S",
    avatarColor: "bg-brand-500",
    name: "Sarah Chen",
    preview: "Hey! Can you review the new logo variants?",
    platform: "slack",
    Icon: SlackIcon,
    urgent: true,
    priority: "high",
  },
  {
    id: 2,
    avatar: "A",
    avatarColor: "bg-orange-500",
    name: "AWS Billing",
    preview: "Your invoice for December 2024 is now...",
    platform: "gmail",
    Icon: GmailIcon,
    priority: "high",
  },
  {
    id: 3,
    avatar: "J",
    avatarColor: "bg-blue-500",
    name: "Jennifer Park",
    preview: "RE: Q1 Planning Meeting - Can we reschedule?",
    platform: "outlook",
    Icon: OutlookIcon,
    priority: "medium",
  },
  {
    id: 4,
    avatar: "D",
    avatarColor: "bg-indigo-500",
    name: "David Kim",
    preview: "@channel Sprint retro in 15 minutes!",
    platform: "teams",
    Icon: TeamsIcon,
    priority: "high",
  },
  {
    id: 5,
    avatar: "M",
    avatarColor: "bg-emerald-500",
    name: "Mike Johnson",
    preview: "Anyone know how to properly handle...",
    platform: "discord",
    Icon: DiscordIcon,
    priority: "low",
  },
  {
    id: 6,
    avatar: "M",
    avatarColor: "bg-rose-500",
    name: "Mom",
    preview: "Are you coming to dinner on Sunday?",
    platform: "imessage",
    Icon: IMessageIcon,
    priority: "high",
  },
  {
    id: 7,
    avatar: "A",
    avatarColor: "bg-amber-500",
    name: "Alex Rivera",
    preview: "Sent you the photos from the offsite!",
    platform: "whatsapp",
    Icon: WhatsAppIcon,
    priority: "low",
  },
  {
    id: 8,
    avatar: "R",
    avatarColor: "bg-sky-500",
    name: "Rachel Wong",
    preview: "Let's connect! I saw your post about AI...",
    platform: "linkedin",
    Icon: LinkedInIcon,
    priority: "medium",
  },
  {
    id: 9,
    avatar: "T",
    avatarColor: "bg-cyan-500",
    name: "Tom Anderson",
    preview: "Running late, be there in 10 mins",
    platform: "googlemessages",
    Icon: GoogleMessagesIcon,
    priority: "low",
  },
  {
    id: 10,
    avatar: "C",
    avatarColor: "bg-lime-500",
    name: "Client Support",
    preview: 'Voicemail: "Hi, calling about the project..."',
    platform: "googlevoice",
    Icon: GoogleVoiceIcon,
    priority: "medium",
  },
  {
    id: 11,
    avatar: "L",
    avatarColor: "bg-sky-500",
    name: "Lisa Nguyen",
    preview: "Forwarded you the contract draft",
    platform: "telegram",
    Icon: TelegramIcon,
    priority: "high",
  },
  {
    id: 12,
    avatar: "K",
    avatarColor: "bg-violet-500",
    name: "Kevin O'Brien",
    preview: "Check out this reel I tagged you in",
    platform: "instagram",
    Icon: InstagramIcon,
    priority: "low",
  },
  {
    id: 13,
    avatar: "N",
    avatarColor: "bg-purple-500",
    name: "Nadia Petrov",
    preview: "Hey! Are we still meeting at 3?",
    platform: "messenger",
    Icon: FacebookMessengerIcon,
    priority: "medium",
  },
  {
    id: 14,
    avatar: "P",
    avatarColor: "bg-blue-600",
    name: "Paul Martinez",
    preview: "Sent you a disappearing photo",
    platform: "signal",
    Icon: SignalIcon,
    priority: "low",
  },
];

const channels = [
  { name: "All Messages", key: "all", count: 14, Icon: null },
  { name: "Gmail", key: "gmail", count: 1, Icon: GmailIcon },
  { name: "Outlook", key: "outlook", count: 1, Icon: OutlookIcon },
  { name: "Teams", key: "teams", count: 1, Icon: TeamsIcon },
  { name: "Slack", key: "slack", count: 1, Icon: SlackIcon },
  { name: "Discord", key: "discord", count: 1, Icon: DiscordIcon },
  { name: "iMessage", key: "imessage", count: 1, Icon: IMessageIcon },
  { name: "WhatsApp", key: "whatsapp", count: 1, Icon: WhatsAppIcon },
  { name: "LinkedIn", key: "linkedin", count: 1, Icon: LinkedInIcon },
  {
    name: "Messages",
    key: "googlemessages",
    count: 1,
    Icon: GoogleMessagesIcon,
  },
  { name: "Voice", key: "googlevoice", count: 1, Icon: GoogleVoiceIcon },
  { name: "Telegram", key: "telegram", count: 1, Icon: TelegramIcon },
  { name: "Instagram", key: "instagram", count: 1, Icon: InstagramIcon },
  {
    name: "Messenger",
    key: "messenger",
    count: 1,
    Icon: FacebookMessengerIcon,
  },
  { name: "Signal", key: "signal", count: 1, Icon: SignalIcon },
];

const calendarEvents = [
  { time: "10:00 AM", title: "Team Sync", type: "zoom", color: "bg-blue-500" },
  {
    time: "11:30 AM",
    title: "Design Review",
    type: "figma",
    color: "bg-purple-500",
  },
  {
    time: "2:00 PM",
    title: "Client Call",
    type: "phone",
    color: "bg-green-500",
  },
  { time: "4:00 PM", title: "Wrap Up", type: "meet", color: "bg-orange-500" },
];

const aiReplies: Record<number, { text: string; confidence: number }> = {
  0: {
    text: "Love variant B! The gradient really pops. Let's go with that one. I'll update the brand guidelines.",
    confidence: 94,
  },
  1: {
    text: "Thanks for the invoice notification. I'll review the charges and reach out if I have any questions.",
    confidence: 88,
  },
  2: {
    text: "Hi Jennifer! Tuesday at 2pm works perfectly for me. I'll send an updated calendar invite.",
    confidence: 91,
  },
  3: {
    text: "Thanks for the reminder David! I'll join the retro in a few minutes. Do we have any prep items?",
    confidence: 89,
  },
  4: {
    text: "Great question! For cleanup, I recommend using useEffect return functions. Happy to pair on this if you want.",
    confidence: 86,
  },
  5: {
    text: "Yes, I'll be there! Should I bring anything? Looking forward to seeing everyone.",
    confidence: 95,
  },
  6: {
    text: "These look amazing! Thanks for sharing. The sunset shots are my favorite.",
    confidence: 92,
  },
  7: {
    text: "Hi Rachel! Thanks for reaching out. I'd love to connect and discuss AI further. Accepted your request!",
    confidence: 87,
  },
  8: {
    text: "No worries Tom, take your time! I'll grab us a table near the window.",
    confidence: 93,
  },
  9: {
    text: "Thanks for the voicemail. I'll call them back within the hour to discuss the project timeline.",
    confidence: 85,
  },
  10: {
    text: "Thanks Lisa! I'll review the contract draft now and get back to you with any questions.",
    confidence: 90,
  },
  11: {
    text: "Ha, that's hilarious Kevin! Thanks for the tag.",
    confidence: 88,
  },
  12: {
    text: "Hey Nadia! Yes, 3pm still works for me. See you there!",
    confidence: 93,
  },
  13: {
    text: "Thanks Paul! I'll check it out before it disappears.",
    confidence: 86,
  },
};

const controlModeConfig = {
  manual: { label: "Manual", color: "bg-blue-500", desc: "/ai commands only" },
  semi_auto: {
    label: "Semi-Auto",
    color: "bg-brand-500",
    desc: "Approval gates",
  },
  full_auto: {
    label: "Full-Auto",
    color: "bg-amber-500",
    desc: "Auto with thresholds",
  },
};

const MESSAGES_PER_PAGE = 5;

export function AnimatedInboxDemo() {
  const [selectedMessage, setSelectedMessage] = useState<number | null>(null);
  const [typingText, setTypingText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [sentMessages, setSentMessages] = useState<Set<number>>(new Set());
  const [showCursor, setShowCursor] = useState(false);
  const [cursorPos, setCursorPos] = useState({ x: 0, y: 0 });
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);
  const [radarView, setRadarView] = useState<RadarView>("default");
  const [showCalendar, setShowCalendar] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState(0);
  const [currentPage, setCurrentPage] = useState(0);
  const [controlMode, setControlMode] = useState<ControlMode>("semi_auto");
  const [currentConfidence, setCurrentConfidence] = useState<number>(92);
  const autoPlayRef = useRef<NodeJS.Timeout | null>(null);
  const typingRef = useRef<NodeJS.Timeout | null>(null);

  // Stop auto-play and resume timer
  const pauseAutoPlay = () => {
    setIsAutoPlaying(false);
    setShowCursor(false);
    if (autoPlayRef.current) {
      clearTimeout(autoPlayRef.current);
    }
    // Resume auto-play after 10 seconds of no interaction
    autoPlayRef.current = setTimeout(() => {
      setIsAutoPlaying(true);
    }, 10000);
  };

  // Handle message selection
  const handleMessageClick = (index: number) => {
    pauseAutoPlay();
    setShowCalendar(false);
    setRadarView("default");

    setSelectedMessage(index);
    setTypingText("");
    setIsTyping(true);

    // Clear any existing typing animation
    if (typingRef.current) {
      clearInterval(typingRef.current);
    }

    // Start typing the AI reply
    const replyData = aiReplies[index] || {
      text: "Thanks for your message! I'll get back to you shortly.",
      confidence: 85,
    };
    setCurrentConfidence(replyData.confidence);
    const reply = replyData.text;
    let i = 0;
    typingRef.current = setInterval(() => {
      if (i <= reply.length) {
        setTypingText(reply.slice(0, i));
        i++;
      } else {
        setIsTyping(false);
        if (typingRef.current) clearInterval(typingRef.current);
      }
    }, 25);
  };

  // Handle radar view changes
  const handleRadarClick = (view: RadarView) => {
    pauseAutoPlay();
    setShowCalendar(false);
    setRadarView(view);
  };

  // Handle calendar toggle
  const handleCalendarClick = () => {
    pauseAutoPlay();
    setShowCalendar(!showCalendar);
  };

  // Handle channel selection
  const handleChannelClick = (index: number) => {
    pauseAutoPlay();
    setSelectedChannel(index);
    setCurrentPage(0); // Reset to first page when switching channels
  };

  // Handle page change
  const handlePageChange = (page: number) => {
    pauseAutoPlay();
    setCurrentPage(page);
  };

  // Handle send
  const handleSend = () => {
    if (selectedMessage !== null) {
      setSentMessages((prev) => new Set(prev).add(selectedMessage));
      // Brief delay then move to next message or close
      setTimeout(() => {
        const nextMessage =
          selectedMessage < messages.length - 1 ? selectedMessage + 1 : null;
        if (nextMessage !== null) {
          handleMessageClick(nextMessage);
        } else {
          setSelectedMessage(null);
          setTypingText("");
        }
      }, 1500);
    }
  };

  // Comprehensive auto-play animation
  useEffect(() => {
    if (!isAutoPlaying) return;

    let isCancelled = false;

    // Position coordinates for various UI elements (approximate for responsive layout)
    const positions = {
      // Messages in inbox (stacked vertically)
      messages: [
        { x: 620, y: 190 },
        { x: 620, y: 250 },
        { x: 620, y: 310 },
        { x: 620, y: 370 },
        { x: 620, y: 430 },
      ],
      // Send button in detail panel
      sendButton: { x: 1020, y: 490 },
      // AI buttons in Priority Radar panel
      prioritize: { x: 280, y: 270 },
      summarize: { x: 360, y: 270 },
      extract: { x: 280, y: 305 },
      smartReply: { x: 360, y: 305 },
      radarBack: { x: 250, y: 220 },
      // Calendar button in header
      calendar: { x: 950, y: 75 },
      // Channels in sidebar
      channels: [
        { x: 100, y: 200 },
        { x: 100, y: 225 },
        { x: 100, y: 250 },
        { x: 100, y: 275 },
        { x: 100, y: 300 },
        { x: 100, y: 325 },
      ],
    };

    const runAutoPlay = async () => {
      if (isCancelled) return;

      // Reset state at start of cycle
      setSelectedMessage(null);
      setTypingText("");
      setRadarView("default");
      setShowCalendar(false);
      setSelectedChannel(0);
      setCurrentPage(0);
      setSentMessages(new Set());
      setControlMode("semi_auto");

      // Phase 1: Show calendar
      setShowCursor(true);
      setCursorPos(positions.calendar);
      await delay(1200);
      if (isCancelled || !isAutoPlaying) return;
      setShowCalendar(true);
      await delay(2500);
      if (isCancelled || !isAutoPlaying) return;
      setShowCalendar(false);

      // Phase 2: Click through AI buttons
      // Prioritize
      setCursorPos(positions.prioritize);
      await delay(800);
      if (isCancelled || !isAutoPlaying) return;
      setRadarView("prioritize");
      await delay(2000);
      if (isCancelled || !isAutoPlaying) return;

      // Back to default, then Summarize
      setCursorPos(positions.radarBack);
      await delay(500);
      if (isCancelled || !isAutoPlaying) return;
      setRadarView("default");
      await delay(400);
      if (isCancelled || !isAutoPlaying) return;

      setCursorPos(positions.summarize);
      await delay(600);
      if (isCancelled || !isAutoPlaying) return;
      setRadarView("summarize");
      await delay(2000);
      if (isCancelled || !isAutoPlaying) return;

      // Back to default, then Extract
      setCursorPos(positions.radarBack);
      await delay(500);
      if (isCancelled || !isAutoPlaying) return;
      setRadarView("default");
      await delay(400);
      if (isCancelled || !isAutoPlaying) return;

      setCursorPos(positions.extract);
      await delay(600);
      if (isCancelled || !isAutoPlaying) return;
      setRadarView("extract");
      await delay(2000);
      if (isCancelled || !isAutoPlaying) return;

      // Back to default, then Smart Reply
      setCursorPos(positions.radarBack);
      await delay(500);
      if (isCancelled || !isAutoPlaying) return;
      setRadarView("default");
      await delay(400);
      if (isCancelled || !isAutoPlaying) return;

      setCursorPos(positions.smartReply);
      await delay(600);
      if (isCancelled || !isAutoPlaying) return;
      setRadarView("smart_reply");
      await delay(2000);
      if (isCancelled || !isAutoPlaying) return;

      // Reset radar view
      setCursorPos(positions.radarBack);
      await delay(500);
      if (isCancelled || !isAutoPlaying) return;
      setRadarView("default");
      await delay(400);
      if (isCancelled || !isAutoPlaying) return;

      // Phase 3: Switch through channels
      for (let i = 1; i < Math.min(4, channels.length); i++) {
        setCursorPos(positions.channels[i]);
        await delay(600);
        if (isCancelled || !isAutoPlaying) return;
        setSelectedChannel(i);
        await delay(1200);
        if (isCancelled || !isAutoPlaying) return;
      }

      // Back to All Messages
      setCursorPos(positions.channels[0]);
      await delay(600);
      if (isCancelled || !isAutoPlaying) return;
      setSelectedChannel(0);
      await delay(800);
      if (isCancelled || !isAutoPlaying) return;

      // Phase 3.5: Cycle through inbox pages
      const paginationPos = { x: 650, y: 490 };
      setCursorPos(paginationPos);
      await delay(600);
      if (isCancelled || !isAutoPlaying) return;
      setCurrentPage(1);
      await delay(1500);
      if (isCancelled || !isAutoPlaying) return;
      setCurrentPage(0);
      await delay(800);
      if (isCancelled || !isAutoPlaying) return;

      // Phase 4: Message + Reply flow (just first 2 messages for brevity)
      for (let msgIdx = 0; msgIdx < 2; msgIdx++) {
        // Move to message
        setCursorPos(positions.messages[msgIdx]);
        await delay(800);
        if (isCancelled || !isAutoPlaying) return;

        // Select message
        setSelectedMessage(msgIdx);
        setTypingText("");
        setIsTyping(true);

        // Type the reply
        const replyData = aiReplies[msgIdx] || { text: "", confidence: 85 };
        setCurrentConfidence(replyData.confidence);
        const reply = replyData.text;
        for (let i = 0; i <= reply.length; i++) {
          if (isCancelled || !isAutoPlaying) return;
          setTypingText(reply.slice(0, i));
          await delay(20);
        }
        setIsTyping(false);

        // Move to send button
        await delay(800);
        if (isCancelled || !isAutoPlaying) return;
        setCursorPos(positions.sendButton);
        await delay(600);
        if (isCancelled || !isAutoPlaying) return;

        // Click send
        setSentMessages((prev) => new Set(prev).add(msgIdx));
        await delay(1500);
        if (isCancelled || !isAutoPlaying) return;
      }

      // Brief pause before restart
      await delay(2000);
      if (isCancelled || !isAutoPlaying) return;

      // Restart the loop
      runAutoPlay();
    };

    runAutoPlay();

    return () => {
      isCancelled = true;
    };
  }, [isAutoPlaying]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (autoPlayRef.current) clearTimeout(autoPlayRef.current);
      if (typingRef.current) clearInterval(typingRef.current);
    };
  }, []);

  // Filter messages based on selected channel
  const allFilteredMessages =
    selectedChannel === 0
      ? messages
      : messages.filter((m) => m.platform === channels[selectedChannel]?.key);

  // Calculate pagination
  const totalPages = Math.ceil(allFilteredMessages.length / MESSAGES_PER_PAGE);
  const startIndex = currentPage * MESSAGES_PER_PAGE;
  const filteredMessages = allFilteredMessages.slice(
    startIndex,
    startIndex + MESSAGES_PER_PAGE,
  );

  const selectedMsg =
    selectedMessage !== null ? messages[selectedMessage] : null;
  const isSent = selectedMessage !== null && sentMessages.has(selectedMessage);

  return (
    <div className="relative w-full max-w-6xl xl:max-w-7xl mx-auto px-4">
      {/* Main Container - App Window */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="relative rounded-2xl border border-border bg-background shadow-2xl overflow-hidden"
      >
        {/* Window Title Bar */}
        <div className="h-8 bg-muted border-b border-border flex items-center px-4 gap-2">
          <div className="w-3 h-3 rounded-full bg-red-400" />
          <div className="w-3 h-3 rounded-full bg-yellow-400" />
          <div className="w-3 h-3 rounded-full bg-green-400" />
          <span className="ml-4 text-xs text-muted-foreground hidden sm:block">
            AppMeee — Unified Inbox
          </span>
        </div>

        {/* App Header */}
        <div className="h-12 sm:h-14 border-b border-border flex items-center px-3 sm:px-4 gap-2 sm:gap-4 bg-background">
          <div className="flex items-center gap-2">
            <AppLogo size="sm" />
            <span className="font-bold text-sm sm:text-base text-foreground">
              AppMeee
            </span>
          </div>
          {/* Control Mode Indicator */}
          <div className="hidden sm:flex items-center gap-2">
            <span
              className={`flex items-center gap-1 text-xs px-2 py-1 rounded-full ${controlModeConfig[controlMode].color} bg-opacity-10`}
              style={{
                backgroundColor:
                  controlMode === "manual"
                    ? "rgba(59, 130, 246, 0.1)"
                    : controlMode === "semi_auto"
                      ? "rgba(20, 184, 166, 0.1)"
                      : "rgba(245, 158, 11, 0.1)",
              }}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${controlModeConfig[controlMode].color}`}
              />
              <span
                className={
                  controlMode === "manual"
                    ? "text-blue-600 dark:text-blue-400"
                    : controlMode === "semi_auto"
                      ? "text-brand-600 dark:text-brand-400"
                      : "text-amber-600 dark:text-amber-400"
                }
              >
                {controlModeConfig[controlMode].label}
              </span>
            </span>
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              {messages.length - sentMessages.size} active
            </span>
          </div>
          <div className="flex-1 mx-2 sm:mx-4 hidden md:block">
            <div className="flex items-center gap-2 bg-muted rounded-lg px-3 py-1.5 text-sm text-muted-foreground max-w-sm">
              <CuteSearchIcon className="w-4 h-4" />
              <span className="text-sm">Search messages...</span>
              <span className="ml-auto text-xs bg-white/10 dark:bg-white/[0.06] px-1.5 py-0.5 rounded">
                ⌘K
              </span>
            </div>
          </div>
          <div className="flex-1 md:hidden" />
          <div className="relative hidden sm:block">
            <button
              onClick={handleCalendarClick}
              className={`p-1.5 rounded-lg transition-colors ${showCalendar ? "bg-brand-50 text-brand-600" : "hover:bg-muted text-muted-foreground"}`}
            >
              <CuteCalendarIcon className="w-4 h-4 sm:w-5 sm:h-5" />
              {!showCalendar && (
                <div className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full border-2 border-background" />
              )}
            </button>

            {/* Calendar Dropdown */}
            <AnimatePresence>
              {showCalendar && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  className="absolute top-full right-0 mt-2 w-64 bg-card dark:bg-white/[0.06] rounded-xl shadow-xl border border-border overflow-hidden z-50"
                >
                  <div className="p-2 border-b border-border flex justify-between items-center bg-muted/50">
                    <h4 className="font-semibold text-xs">Today's Schedule</h4>
                    <span className="text-[10px] text-muted-foreground">Jan 4</span>
                  </div>
                  <div className="max-h-48 overflow-y-auto p-1.5">
                    {calendarEvents.map((event, i) => (
                      <div
                        key={i}
                        className="flex gap-2 p-1.5 hover:bg-muted/50 rounded-lg cursor-default group transition-colors"
                      >
                        <div className="flex flex-col items-end gap-0.5 min-w-[50px]">
                          <span className="text-[10px] font-medium text-foreground">
                            {event.time}
                          </span>
                          <div
                            className={`w-1.5 h-1.5 rounded-full ${event.color}`}
                          />
                        </div>
                        <div className="border-l-2 border-border pl-2">
                          <p className="text-xs font-medium text-foreground">
                            {event.title}
                          </p>
                          <p className="text-[10px] text-muted-foreground group-hover:text-brand-500 transition-colors cursor-pointer">
                            Join →
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="p-1.5 border-t border-border bg-muted/50">
                    <button className="w-full py-1 text-[10px] font-medium text-brand-600 hover:text-brand-700 hover:bg-brand-50 dark:hover:bg-brand-950/20 rounded-md transition-colors">
                      View Full Calendar
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <CuteBellIcon className="w-4 h-4 sm:w-5 sm:h-5 text-muted-foreground" />
          <button className="flex items-center gap-1 sm:gap-2 bg-brand-600 text-white px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg text-xs sm:text-sm font-medium">
            <CuteSparklesIcon className="w-3 h-3 sm:w-4 sm:h-4" />
            <span className="hidden sm:inline">Command</span>
          </button>
        </div>

        {/* Main Content Area */}
        <div className="flex min-h-[500px] sm:min-h-[520px] lg:min-h-[560px]">
          {/* Sidebar - Hidden on mobile */}
          <div className="hidden lg:block w-52 border-r border-border p-4 bg-background">
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              Channels
            </div>

            <div className="space-y-1">
              {channels.map((channel, i) => (
                <button
                  key={channel.name}
                  onClick={() => handleChannelClick(i)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm cursor-pointer transition-all ${
                    selectedChannel === i
                      ? "bg-muted text-foreground font-medium"
                      : "text-muted-foreground hover:bg-muted/50"
                  }`}
                >
                  {channel.Icon ? (
                    <channel.Icon size={20} />
                  ) : (
                    <div className="w-5" />
                  )}
                  <span>{channel.name}</span>
                  {channel.count && (
                    <span className="ml-auto text-xs bg-brand-500 text-white w-6 h-6 rounded-full flex items-center justify-center font-medium">
                      {channel.count}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Priority Radar Panel - Hidden on smaller screens */}
          <div className="hidden md:block w-72 border-r border-border p-4 overflow-y-auto bg-background">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold flex items-center gap-2">
                {radarView !== "default" && (
                  <button
                    onClick={() => handleRadarClick("default")}
                    className="text-muted-foreground hover:text-foreground mr-1"
                  >
                    <CuteChevronLeftIcon className="w-4 h-4" />
                  </button>
                )}
                Priority Radar
              </h3>
              {radarView === "default" && (
                <CuteChevronLeftIcon className="w-4 h-4 text-muted-foreground" />
              )}
            </div>

            <AnimatePresence mode="wait">
              {radarView === "default" && (
                <motion.div
                  key="default"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="bg-brand-50 dark:bg-brand-950/10 rounded-xl p-4 mb-4 border border-brand-100 dark:border-brand-950/20"
                >
                  <div className="flex items-center gap-2 font-semibold text-brand-800 dark:text-brand-400 mb-3">
                    <CuteSparklesIcon className="w-4 h-4" />
                    AI Assistant
                  </div>

                  <div className="grid grid-cols-2 gap-2 mb-3">
                    <button
                      onClick={() => handleRadarClick("prioritize")}
                      className="bg-card dark:bg-white/[0.06] text-xs font-medium py-2 px-2 rounded shadow-sm border border-border hover:border-brand-300 dark:hover:border-brand-700 transition-colors text-left flex items-center gap-1.5"
                    >
                      <CuteZapIcon className="w-3 h-3 text-brand-500" />
                      Prioritize
                    </button>
                    <button
                      onClick={() => handleRadarClick("summarize")}
                      className="bg-card dark:bg-white/[0.06] text-xs font-medium py-2 px-2 rounded shadow-sm border border-border hover:border-purple-300 dark:hover:border-purple-700 transition-colors text-left flex items-center gap-1.5"
                    >
                      <CuteListChecksIcon className="w-3 h-3 text-purple-500" />
                      Summarize
                    </button>
                    <button
                      onClick={() => handleRadarClick("extract")}
                      className="bg-card dark:bg-white/[0.06] text-xs font-medium py-2 px-2 rounded shadow-sm border border-border hover:border-blue-300 dark:hover:border-blue-700 transition-colors text-left flex items-center gap-1.5"
                    >
                      <CuteFileIcon className="w-3 h-3 text-blue-500" />
                      Extract
                    </button>
                    <button
                      onClick={() => handleRadarClick("smart_reply")}
                      className="bg-card dark:bg-white/[0.06] text-xs font-medium py-2 px-2 rounded shadow-sm border border-border hover:border-green-300 dark:hover:border-green-700 transition-colors text-left flex items-center gap-1.5"
                    >
                      <CuteSendIcon className="w-3 h-3 text-green-500" />
                      Smart Reply
                    </button>
                  </div>

                  <button className="w-full text-xs font-medium py-2 rounded border bg-card dark:bg-white/[0.06] border-border text-muted-foreground hover:bg-muted/50 flex items-center justify-center gap-2">
                    <CuteBellIcon className="w-3 h-3" />
                    Pending ({messages.length - sentMessages.size})
                  </button>
                </motion.div>
              )}

              {radarView === "prioritize" && (
                <motion.div
                  key="prioritize"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="space-y-2"
                >
                  <p className="text-xs text-muted-foreground mb-2">
                    Critical messages:
                  </p>
                  {messages
                    .filter((m) => m.priority === "high")
                    .map((msg) => (
                      <div
                        key={msg.id}
                        className="bg-orange-50 dark:bg-orange-900/10 rounded-lg p-2 border border-orange-100 dark:border-orange-900/20"
                      >
                        <div className="flex items-center gap-1 mb-1">
                          <span className="bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400 text-[9px] font-bold px-1 py-0.5 rounded uppercase">
                            HIGH
                          </span>
                        </div>
                        <div className="font-semibold text-xs text-foreground">
                          {msg.name}
                        </div>
                        <div className="text-[10px] text-muted-foreground truncate">
                          {msg.preview}
                        </div>
                      </div>
                    ))}
                </motion.div>
              )}

              {radarView === "summarize" && (
                <motion.div
                  key="summarize"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="space-y-3"
                >
                  <div className="bg-brand-50 dark:bg-brand-950/10 rounded-lg p-2 border border-brand-100 dark:border-brand-950/20 text-xs text-muted-foreground">
                    Messages about{" "}
                    <span className="font-semibold text-brand-700 dark:text-brand-400">
                      Design
                    </span>{" "}
                    and{" "}
                    <span className="font-semibold text-brand-700 dark:text-brand-400">
                      Billing
                    </span>
                    . Family dinner pending.
                  </div>
                  <div>
                    <h4 className="text-[10px] font-bold text-muted-foreground uppercase mb-1">
                      Key Points
                    </h4>
                    <ul className="space-y-1">
                      {[
                        "Logo feedback by EOD",
                        "AWS Invoice ready",
                        "Sunday dinner RSVP",
                      ].map((p, i) => (
                        <li
                          key={i}
                          className="flex gap-1 text-[10px] text-foreground/80"
                        >
                          <span className="w-1 h-1 rounded-full bg-brand-500 mt-1 shrink-0" />
                          {p}
                        </li>
                      ))}
                    </ul>
                  </div>
                </motion.div>
              )}

              {radarView === "extract" && (
                <motion.div
                  key="extract"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="space-y-3"
                >
                  <p className="text-[10px] text-muted-foreground font-medium">
                    Extracted commitments:
                  </p>

                  {/* Action Items */}
                  <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30">
                    <div className="text-[9px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider mb-1.5">
                      Action Items
                    </div>
                    {[
                      { text: "Review logo variants", due: "EOD" },
                      { text: "Forward AWS invoice", due: "Today" },
                    ].map((item, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-2 text-[10px] py-1"
                      >
                        <div className="w-3 h-3 rounded border-2 border-amber-400 shrink-0" />
                        <span className="text-foreground/80 flex-1">
                          {item.text}
                        </span>
                        <span className="text-amber-600 dark:text-amber-400 text-[9px]">
                          {item.due}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Meetings */}
                  <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30">
                    <div className="text-[9px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider mb-1.5">
                      Meetings
                    </div>
                    <div className="text-[10px] text-foreground/80">
                      Sprint retro • 15 min
                    </div>
                  </div>

                  {/* Promises */}
                  <div className="p-2 rounded-lg bg-purple-50 dark:bg-purple-500/10 border border-purple-200 dark:border-purple-500/30">
                    <div className="text-[9px] font-bold text-purple-600 dark:text-purple-400 uppercase tracking-wider mb-1.5">
                      Promises
                    </div>
                    <div className="text-[10px] text-foreground/80">
                      Confirm dinner • Sunday
                    </div>
                  </div>
                </motion.div>
              )}

              {radarView === "smart_reply" && (
                <motion.div
                  key="smart_reply"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="space-y-2"
                >
                  <p className="text-[10px] text-muted-foreground">
                    AI-generated replies:
                  </p>
                  {[
                    {
                      to: "Sarah",
                      draft: "Logo B looks great!",
                      confidence: 94,
                    },
                    { to: "Mom", draft: "See you at 6pm!", confidence: 95 },
                  ].map((reply, i) => (
                    <div
                      key={i}
                      className="bg-green-50 dark:bg-green-900/10 rounded-lg p-2 border border-green-100 dark:border-green-900/20"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <div className="text-[10px] font-semibold text-foreground/80">
                          To: {reply.to}
                        </div>
                        <div className="text-[9px] font-medium text-green-600 dark:text-green-400 bg-green-100 dark:bg-green-900/30 px-1.5 py-0.5 rounded-full">
                          {reply.confidence}%
                        </div>
                      </div>
                      <div className="text-[10px] text-muted-foreground italic mb-1.5">
                        &ldquo;{reply.draft}&rdquo;
                      </div>
                      <div className="flex gap-1">
                        <button className="flex-1 text-[9px] py-1 rounded bg-card dark:bg-white/[0.06] border border-border text-muted-foreground hover:text-foreground">
                          Edit
                        </button>
                        <button className="flex-1 text-[9px] py-1 rounded bg-green-600 text-white flex items-center justify-center gap-0.5">
                          <CuteCheckIcon className="w-2 h-2" />
                          Approve
                        </button>
                      </div>
                    </div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Inbox - Always visible */}
          <div className="flex-1 min-w-0 border-r border-border">
            <div className="h-10 border-b border-border flex items-center px-3 sm:px-4 gap-3 text-sm">
              <span className="font-medium text-foreground">
                Inbox
              </span>
              <CuteFilterIcon className="w-4 h-4 text-muted-foreground" />
              <span className="ml-auto text-muted-foreground text-xs sm:text-sm">
                All
              </span>
              <span className="text-muted-foreground/60 text-xs sm:text-sm">Starred</span>
            </div>

            <div className="divide-y divide-border">
              {filteredMessages.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground">
                  <p className="text-sm">No messages in this channel</p>
                </div>
              ) : (
                filteredMessages.map((msg, displayIndex) => {
                  // Find original index in messages array for state tracking
                  const originalIndex = messages.findIndex(
                    (m) => m.id === msg.id,
                  );
                  const msgSent = sentMessages.has(originalIndex);
                  return (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: displayIndex * 0.1 }}
                      onClick={() =>
                        !msgSent && handleMessageClick(originalIndex)
                      }
                      className={`flex items-start gap-3 sm:gap-4 px-4 sm:px-5 py-3 sm:py-4 cursor-pointer transition-all ${
                        selectedMessage === originalIndex
                          ? "bg-brand-50 dark:bg-brand-950/20"
                          : msgSent
                            ? "opacity-50 bg-muted/30"
                            : "hover:bg-muted/50"
                      }`}
                    >
                      <div
                        className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full ${msg.avatarColor} flex items-center justify-center text-white text-sm sm:text-base font-semibold shrink-0 relative`}
                      >
                        {msg.avatar}
                        {msgSent && (
                          <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-green-500 rounded-full flex items-center justify-center">
                            <CuteCheckIcon className="w-3 h-3 text-white" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          <span
                            className={`font-semibold ${msgSent ? "text-muted-foreground line-through" : "text-foreground"}`}
                          >
                            {msg.name}
                          </span>
                          {msg.urgent && !msgSent && (
                            <motion.span
                              animate={{ scale: [1, 1.2, 1] }}
                              transition={{ duration: 1.5, repeat: Infinity }}
                              className="w-2 h-2 rounded-full bg-red-500"
                            />
                          )}
                          {msgSent && (
                            <span className="text-xs text-green-600 dark:text-green-400">
                              Replied
                            </span>
                          )}
                        </div>
                        <p
                          className={`text-sm truncate mb-1.5 ${msgSent ? "text-muted-foreground/60" : "text-muted-foreground"}`}
                        >
                          {msg.preview}
                        </p>
                        <div className="flex items-center gap-2">
                          <msg.Icon size={14} />
                          <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">
                            {msg.platform}
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  );
                })
              )}
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="h-10 border-t border-border flex items-center justify-center gap-2 px-4"
              >
                <button
                  onClick={() => handlePageChange(Math.max(0, currentPage - 1))}
                  disabled={currentPage === 0}
                  className="p-1 rounded hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed text-muted-foreground"
                >
                  <CuteChevronLeftIcon className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-1.5">
                  {Array.from({ length: totalPages }).map((_, i) => (
                    <motion.button
                      key={i}
                      onClick={() => handlePageChange(i)}
                      className={`w-2 h-2 rounded-full transition-all ${
                        currentPage === i
                          ? "w-6 bg-brand-500"
                          : "bg-muted-foreground/30 hover:bg-muted-foreground/50"
                      }`}
                      whileHover={{ scale: 1.2 }}
                      whileTap={{ scale: 0.9 }}
                    />
                  ))}
                </div>

                <button
                  onClick={() =>
                    handlePageChange(Math.min(totalPages - 1, currentPage + 1))
                  }
                  disabled={currentPage === totalPages - 1}
                  className="p-1 rounded hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed text-muted-foreground rotate-180"
                >
                  <CuteChevronLeftIcon className="w-4 h-4" />
                </button>

                <span className="text-xs text-muted-foreground ml-2">
                  {currentPage + 1} of {totalPages}
                </span>
              </motion.div>
            )}
          </div>

          {/* Message Detail - Shows on selection */}
          <AnimatePresence>
            {selectedMsg && (
              <motion.div
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: 300 }}
                exit={{ opacity: 0, width: 0 }}
                className="hidden sm:block overflow-hidden bg-background"
              >
                <div className="w-[300px] p-4 h-full flex flex-col">
                  <div className="flex items-start gap-3 mb-4">
                    <div
                      className={`w-10 h-10 rounded-full ${selectedMsg.avatarColor} flex items-center justify-center text-white font-medium`}
                    >
                      {selectedMsg.avatar}
                    </div>
                    <div className="flex-1">
                      <div className="font-semibold text-foreground">
                        {selectedMsg.name}
                      </div>
                      <div className="text-xs text-muted-foreground flex items-center gap-1">
                        <selectedMsg.Icon size={12} />
                        2m ago • {selectedMsg.platform}
                      </div>
                    </div>
                    <CuteStarIcon className="w-4 h-4 text-muted-foreground/40 hover:text-yellow-400 cursor-pointer" />
                    <CuteMoreHorizontalIcon className="w-4 h-4 text-muted-foreground/40" />
                  </div>

                  <div className="bg-muted rounded-xl p-3 text-sm text-foreground/80 mb-4">
                    {selectedMsg.preview} We need to finalize by EOD.
                  </div>

                  {/* AI Suggestion */}
                  {isSent ? (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="flex-1 flex flex-col items-center justify-center text-center"
                    >
                      <div className="w-12 h-12 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center mb-3">
                        <CuteCheckIcon className="w-6 h-6 text-green-600 dark:text-green-400" />
                      </div>
                      <p className="text-sm font-medium text-green-600 dark:text-green-400">
                        Message Sent!
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {controlMode === "full_auto"
                          ? "Auto-sent by AI"
                          : "Approved and sent"}
                      </p>
                    </motion.div>
                  ) : (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex-1 flex flex-col"
                    >
                      {/* AI Header with Confidence */}
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2 text-brand-600 dark:text-brand-400 text-xs">
                          <CuteSparklesIcon className="w-3 h-3" />
                          AI Suggested Reply
                        </div>
                        <div
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            currentConfidence >= 90
                              ? "bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400"
                              : currentConfidence >= 85
                                ? "bg-brand-100 dark:bg-brand-950/30 text-brand-600 dark:text-brand-400"
                                : "bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400"
                          }`}
                        >
                          {currentConfidence}% confidence
                        </div>
                      </div>
                      <div className="bg-card dark:bg-white/[0.06] border border-brand-500/30 rounded-xl p-3 text-sm text-foreground/80 flex-1 min-h-[100px]">
                        {typingText}
                        {isTyping && (
                          <motion.span
                            animate={{ opacity: [1, 0] }}
                            transition={{ duration: 0.5, repeat: Infinity }}
                            className="inline-block w-0.5 h-4 bg-brand-500 ml-0.5 align-middle"
                          />
                        )}
                      </div>
                      {/* Action Buttons - Approval Workflow */}
                      <div className="flex items-center gap-2 mt-3">
                        <button className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
                          Reject
                        </button>
                        <button className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg text-muted-foreground hover:bg-muted transition-colors">
                          <CutePencilIcon className="w-3 h-3" />
                          Edit
                        </button>
                        <motion.button
                          onClick={handleSend}
                          disabled={isTyping}
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          className={`flex items-center gap-1 text-sm px-4 py-1.5 rounded-lg ml-auto transition-colors ${
                            isTyping
                              ? "bg-muted text-muted-foreground cursor-not-allowed"
                              : "bg-brand-600 hover:bg-brand-500 text-white cursor-pointer"
                          }`}
                        >
                          <CuteCheckIcon className="w-3 h-3" />
                          Approve
                        </motion.button>
                      </div>
                    </motion.div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>

      {/* Animated Cursor - Hidden on mobile, only shows during autoplay */}
      <AnimatePresence>
        {showCursor && isAutoPlaying && (
          <motion.div
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{
              opacity: 1,
              scale: 1,
              x: cursorPos.x,
              y: cursorPos.y,
            }}
            exit={{ opacity: 0, scale: 0.5 }}
            transition={{ type: "spring", damping: 20, stiffness: 200 }}
            className="absolute top-0 left-0 pointer-events-none z-50 hidden sm:block"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path
                d="M5 3L19 12L12 13L9 20L5 3Z"
                fill="white"
                stroke="black"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </svg>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Bottom Navigation */}
      <div className="lg:hidden mt-4">
        <div className="bg-background rounded-xl border border-border p-2 shadow-lg">
          <div className="flex items-center justify-around gap-1">
            <button className="flex flex-col items-center gap-0.5 p-2 text-muted-foreground">
              <CuteChevronLeftIcon className="w-5 h-5" />
              <span className="text-[10px]">Back</span>
            </button>
            {channels.slice(0, 6).map((channel, i) => (
              <button
                key={channel.key}
                onClick={() => handleChannelClick(i)}
                className={`flex flex-col items-center gap-0.5 p-2 rounded-lg transition-all relative ${
                  selectedChannel === i
                    ? "text-brand-600 bg-brand-50 dark:bg-brand-950/20"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {channel.Icon ? (
                  <channel.Icon size={20} />
                ) : (
                  <CuteBellIcon className="w-5 h-5" />
                )}
                <span className="text-[10px]">
                  {channel.name === "All Messages" ? "All" : channel.name}
                </span>
                {channel.count && channel.count > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-brand-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                    {channel.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
        <p className="text-center mt-2 text-[10px] text-muted-foreground">
          Tap any message to see AI suggestions
        </p>
      </div>
    </div>
  );
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
