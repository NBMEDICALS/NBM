import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  MessageSquare,
  PhoneCall,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { EMERGENCY_NOTICE } from '../data/pharmacyData';
import type { CallbackRequest, ChatMessage } from '../types/pharmacy';
import { PharmacistDisclaimerBanner } from './StatusTags';

interface PharmacistViewProps {
  messages: ChatMessage[];
  callbacks: CallbackRequest[];
  contextMedicineName?: string;
  contextOrderId?: string;
  onClearContext: () => void;
  onSendMessage: (text: string, attachedMedicineName?: string) => void;
  onSubmitCallback: (cb: Omit<CallbackRequest, 'id' | 'status' | 'createdAt'>) => void;
  onCancelCallback: (id: string) => void;
  compact?: boolean;
}

const QUICK_PROMPTS = [
  'Check medicine interaction',
  'Ask about side effects',
  'Confirm Rx verification time',
  'Check stock alternative',
];

export function PharmacistView({
  messages,
  callbacks,
  contextMedicineName,
  contextOrderId,
  onClearContext,
  onSendMessage,
  onSubmitCallback,
  onCancelCallback,
  compact = false,
}: PharmacistViewProps) {
  const [mobileMode, setMobileMode] = useState<'chat' | 'callback'>(
    contextOrderId ? 'callback' : 'chat'
  );
  const [draft, setDraft] = useState('');
  const [patientName, setPatientName] = useState('');
  const [phone, setPhone] = useState('');
  const [timeWindow, setTimeWindow] = useState('Within 15 minutes');
  const [topic, setTopic] = useState(
    contextOrderId ? 'Order & Prescription Status' : 'Prescription Verification'
  );
  const [notes, setNotes] = useState(contextOrderId ? `Regarding Order #${contextOrderId}` : '');
  const [cbError, setCbError] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (contextOrderId) {
      setMobileMode('callback');
      setTopic('Order & Prescription Status');
      setNotes(`Regarding Order #${contextOrderId}`);
    }
  }, [contextOrderId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const handleSend = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onSendMessage(draft.trim(), contextMedicineName);
    setDraft('');
  };

  const handleCallbackSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!patientName.trim()) {
      setCbError('Please enter your name.');
      return;
    }
    if (phone.trim().replace(/\D/g, '').length < 8) {
      setCbError('Please enter a valid phone number for the pharmacist to call back.');
      return;
    }
    setCbError('');
    onSubmitCallback({
      patientName: patientName.trim(),
      phone: phone.trim(),
      timeWindow,
      topic,
      notes: notes.trim(),
    });
    setPatientName('');
    setPhone('');
    setNotes('');
  };

  return (
    <div className={compact ? 'space-y-5' : 'max-w-7xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 space-y-6'}>
      {!compact && (
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">Pharmacist Care Desk</h1>
          <p className="text-xs sm:text-sm text-[#64748B]">
            Message our licensed pharmacist queue or schedule a callback at your convenience
          </p>
        </div>
      )}

      {/* Emergency notice */}
      <div className="rounded-xl bg-amber-50 border border-amber-300/90 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-950">
        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <p>{EMERGENCY_NOTICE}</p>
      </div>

      {/* Mobile Switch */}
      <div className="lg:hidden grid grid-cols-2 p-1 rounded-xl bg-surface border border-line gap-1">
        <button
          type="button"
          onClick={() => setMobileMode('chat')}
          className={`flex items-center justify-center gap-2 min-h-[42px] rounded-lg text-xs font-semibold transition-colors ${
            mobileMode === 'chat'
              ? 'bg-white text-primary-900 shadow-xs border border-line'
              : 'text-[#475569]'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          Pharmacist Chat
        </button>
        <button
          type="button"
          onClick={() => setMobileMode('callback')}
          className={`flex items-center justify-center gap-2 min-h-[42px] rounded-lg text-xs font-semibold transition-colors ${
            mobileMode === 'callback'
              ? 'bg-white text-primary-900 shadow-xs border border-line'
              : 'text-[#475569]'
          }`}
        >
          <PhoneCall className="w-4 h-4" />
          Callback Request
        </button>
      </div>

      {/* 2-Column Desktop / Switched Mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Column 1: Pharmacist Chat Queue */}
        <section
          className={`lg:col-span-7 rounded-2xl border border-line bg-white overflow-hidden flex flex-col ${
            compact ? 'h-[440px]' : 'h-[540px]'
          } ${mobileMode === 'chat' ? 'flex' : 'hidden lg:flex'}`}
        >
          <div className="px-5 py-3.5 border-b border-line bg-surface flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-primary-100 text-primary-900 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-[#0F172A] truncate">
                  Licensed Pharmacist Message Desk
                </h2>
                <p className="text-[11px] text-[#64748B] truncate">
                  Store hours: 8:00 AM – 10:00 PM · Typical reply 15–20 min
                </p>
              </div>
            </div>
          </div>

          {contextMedicineName && (
            <div className="px-4 py-2 bg-primary-100 border-b border-line flex items-center justify-between gap-2 text-xs text-primary-900">
              <span>
                Asking about: <strong>{contextMedicineName}</strong>
              </span>
              <button
                type="button"
                onClick={onClearContext}
                aria-label="Remove medicine context"
                className="p-1 rounded hover:bg-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-3.5 bg-white">
            {messages.map((msg) => {
              if (msg.sender === 'system') {
                return (
                  <div
                    key={msg.id}
                    className="rounded-xl bg-amber-50/80 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-950 text-center"
                  >
                    {msg.text}
                  </div>
                );
              }
              const isUser = msg.sender === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} gap-1`}
                >
                  <span className="text-[11px] text-[#64748B] px-1">
                    {msg.authorName} · {msg.timestamp}
                  </span>
                  <div
                    className={`max-w-[86%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                      isUser
                        ? 'bg-primary-900 text-white rounded-br-sm'
                        : 'bg-surface text-[#0F172A] border border-line rounded-bl-sm'
                    }`}
                  >
                    {msg.attachedMedicineName && (
                      <p
                        className={`text-[11px] font-semibold mb-1 ${
                          isUser ? 'text-blue-100' : 'text-primary-900'
                        }`}
                      >
                        Ref: {msg.attachedMedicineName}
                      </p>
                    )}
                    <p>{msg.text}</p>
                  </div>
                </div>
              );
            })}
            <div ref={chatEndRef} />
          </div>

          {/* Quick prompts + Composer */}
          <div className="border-t border-line bg-surface p-3 sm:p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => setDraft(prompt)}
                  className="px-3 min-h-[34px] rounded-lg bg-white border border-line hover:border-primary-900/40 text-[11px] font-medium text-[#475569] hover:text-primary-900 whitespace-nowrap shrink-0 transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>

            <form onSubmit={handleSend} className="flex items-center gap-2">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Write a message for the pharmacist..."
                aria-label="Message for pharmacist"
                className="flex-1 h-11 px-4 rounded-xl border border-line bg-white text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-primary-900/20 focus:border-primary-900"
              />
              <button
                type="submit"
                aria-label="Send message"
                className="min-w-[44px] h-11 px-4 rounded-xl bg-primary-900 hover:bg-primary-800 text-white inline-flex items-center justify-center gap-1.5 text-sm font-semibold transition-colors shrink-0"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">Send</span>
              </button>
            </form>
          </div>
        </section>

        {/* Column 2: Callback Request Form + Scheduled Callbacks */}
        <section
          className={`lg:col-span-5 space-y-5 ${
            mobileMode === 'callback' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="rounded-2xl border border-line bg-white p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-primary-100 text-primary-900 flex items-center justify-center shrink-0">
                <PhoneCall className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">Request a Callback</h2>
                <p className="text-xs text-[#64748B]">
                  Speak directly with a licensed pharmacist
                </p>
              </div>
            </div>

            <form onSubmit={handleCallbackSubmit} className="space-y-3.5">
              <div>
                <label htmlFor="cb-name" className="block text-xs font-semibold text-[#0F172A] mb-1">
                  Your Name
                </label>
                <input
                  id="cb-name"
                  type="text"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="Full name"
                  className="w-full h-11 px-3.5 rounded-xl border border-line text-sm focus:outline-none focus:ring-2 focus:ring-primary-900/20 focus:border-primary-900"
                />
              </div>

              <div>
                <label htmlFor="cb-phone" className="block text-xs font-semibold text-[#0F172A] mb-1">
                  Phone Number
                </label>
                <input
                  id="cb-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98400 00000"
                  className="w-full h-11 px-3.5 rounded-xl border border-line text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-primary-900/20 focus:border-primary-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cb-window" className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Preferred Window
                  </label>
                  <select
                    id="cb-window"
                    value={timeWindow}
                    onChange={(e) => setTimeWindow(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-line bg-white text-xs sm:text-sm"
                  >
                    <option value="Within 15 minutes">Within 15 minutes</option>
                    <option value="Morning (9 AM – 12 PM)">Morning (9 AM – 12 PM)</option>
                    <option value="Afternoon (12 PM – 5 PM)">Afternoon (12 PM – 5 PM)</option>
                    <option value="Evening (5 PM – 8 PM)">Evening (5 PM – 8 PM)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="cb-topic" className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Topic
                  </label>
                  <select
                    id="cb-topic"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-line bg-white text-xs sm:text-sm"
                  >
                    <option value="Prescription Verification">Prescription Verification</option>
                    <option value="Order & Prescription Status">Order & Prescription Status</option>
                    <option value="Dosage & Side Effects">Dosage & Side Effects</option>
                    <option value="Medicine Availability">Medicine Availability</option>
                    <option value="Home Delivery">Home Delivery</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="cb-notes" className="block text-xs font-semibold text-[#0F172A] mb-1">
                  Notes <span className="text-[#64748B] font-normal">(optional)</span>
                </label>
                <textarea
                  id="cb-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Share medicine name, order ID, or question..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary-900/20 focus:border-primary-900"
                />
              </div>

              {cbError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                  {cbError}
                </p>
              )}

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-[#0E5A31] hover:bg-[#0A4726] text-white text-sm font-semibold transition-colors"
              >
                Schedule Callback
              </button>
            </form>
          </div>

          {/* Scheduled Callbacks List */}
          {callbacks.length > 0 && (
            <div className="rounded-2xl border border-line bg-white p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-primary-900" />
                Your Callback Requests
              </h3>
              <div className="divide-y divide-[#EEF2F6]">
                {callbacks.map((cb) => (
                  <div key={cb.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold text-[#0F172A]">{cb.id}</span>
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                            cb.status === 'cancelled'
                              ? 'text-[#64748B]'
                              : 'text-[#0E5A31]'
                          }`}
                        >
                          {cb.status === 'scheduled' && <CheckCircle2 className="w-3 h-3" />}
                          {cb.status === 'cancelled' ? 'Cancelled' : 'Scheduled'}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-[#0F172A]">
                        {cb.topic} · {cb.timeWindow}
                      </p>
                      <p className="text-xs text-[#64748B] font-mono tabular-nums">
                        {cb.patientName} · {cb.phone}
                      </p>
                      {cb.notes && <p className="text-xs text-[#475569] pt-0.5">{cb.notes}</p>}
                    </div>
                    {cb.status === 'scheduled' && (
                      <button
                        type="button"
                        onClick={() => onCancelCallback(cb.id)}
                        className="text-xs font-medium text-[#64748B] hover:text-red-700 px-2 py-1 rounded-lg hover:bg-red-50 whitespace-nowrap shrink-0"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      <PharmacistDisclaimerBanner />
    </div>
  );
}
