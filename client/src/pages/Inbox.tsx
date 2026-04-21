import React, { useEffect, useState, useRef } from 'react';
import api from '../lib/api';
import { InboxMessage, Conversation, CallLog } from '../types';
import { cn, formatRelative } from '../lib/utils';
import {
  MessageCircle, Send, Phone, PhoneCall, PhoneMissed,
  Trash2, RefreshCw, Clock, CheckCheck, ChevronRight,
} from 'lucide-react';

function formatDuration(secs?: number): string {
  if (!secs) return '0s';
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

export default function Inbox() {
  const [tab, setTab] = useState<'sms' | 'calls'>('sms');
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [totalUnread, setTotalUnread] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [messages, setMessages] = useState<InboxMessage[]>([]);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [callLogs, setCallLogs] = useState<CallLog[]>([]);
  const [selectedCall, setSelectedCall] = useState<CallLog | null>(null);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const fetchConversations = async () => {
    const r = await api.get('/inbox');
    setConversations(r.data.conversations);
    setTotalUnread(r.data.totalUnread);
  };

  const fetchCallLogs = async () => {
    const r = await api.get('/inbox/calls/logs');
    setCallLogs(r.data.logs);
  };

  useEffect(() => {
    fetchConversations();
    fetchCallLogs();
    const timer = setInterval(fetchConversations, 15000); // poll every 15s
    return () => clearInterval(timer);
  }, []);

  const selectConversation = async (phone: string) => {
    setSelected(phone);
    setLoadingMsgs(true);
    try {
      const r = await api.get(`/inbox/${encodeURIComponent(phone)}`);
      setMessages(r.data);
      setConversations((prev) =>
        prev.map((c) => (c.phone === phone ? { ...c, unread: 0 } : c))
      );
    } finally {
      setLoadingMsgs(false);
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reply.trim() || !selected) return;
    setSending(true);
    try {
      const r = await api.post(`/inbox/${encodeURIComponent(selected)}/reply`, { message: reply });
      setMessages((prev) => [...prev, r.data]);
      setReply('');
      fetchConversations();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const deleteConversation = async (phone: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Delete this conversation?')) return;
    await api.delete(`/inbox/${encodeURIComponent(phone)}`);
    if (selected === phone) { setSelected(null); setMessages([]); }
    fetchConversations();
  };

  const viewCallTranscript = async (log: CallLog) => {
    setSelectedCall(log);
  };

  return (
    <div className="max-w-6xl h-[calc(100vh-8rem)] flex flex-col space-y-4">
      <div className="flex items-center justify-between flex-shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Inbox</h1>
          <p className="text-sm text-gray-500 mt-0.5">Two-way SMS + call transcripts</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => { fetchConversations(); fetchCallLogs(); }}
            className="p-2 rounded-lg hover:bg-gray-100 text-gray-500 transition-colors">
            <RefreshCw size={16} />
          </button>
          {totalUnread > 0 && (
            <span className="bg-sky-500 text-white text-xs font-bold px-2.5 py-1 rounded-full">
              {totalUnread} unread
            </span>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 gap-6 flex-shrink-0">
        {(['sms', 'calls'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={cn('pb-2.5 text-sm font-medium border-b-2 -mb-px transition-colors capitalize',
              tab === t ? 'border-sky-500 text-sky-600' : 'border-transparent text-gray-500 hover:text-gray-700')}>
            {t === 'sms' ? (
              <span className="flex items-center gap-1.5">
                <MessageCircle size={14} />SMS Conversations
                {totalUnread > 0 && <span className="bg-sky-500 text-white text-xs font-bold px-1.5 py-0.5 rounded-full">{totalUnread}</span>}
              </span>
            ) : (
              <span className="flex items-center gap-1.5"><PhoneCall size={14} />Call Logs ({callLogs.length})</span>
            )}
          </button>
        ))}
      </div>

      {tab === 'sms' && (
        <div className="flex flex-1 min-h-0 gap-4">
          {/* Conversation list */}
          <div className="w-72 flex-shrink-0 bg-white rounded-xl border border-gray-200 shadow-sm flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100">
              <p className="text-sm font-semibold text-gray-700">Conversations</p>
            </div>
            {!conversations.length ? (
              <div className="flex-1 flex items-center justify-center p-6 text-center">
                <div>
                  <MessageCircle size={32} className="text-gray-300 mx-auto mb-2" />
                  <p className="text-sm text-gray-400">No conversations yet</p>
                  <p className="text-xs text-gray-400 mt-1">Messages appear here when customers text back after a missed call</p>
                </div>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
                {conversations.map((conv) => (
                  <button key={conv.phone} onClick={() => selectConversation(conv.phone)}
                    className={cn('w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors relative group',
                      selected === conv.phone && 'bg-sky-50')}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-gray-900 truncate">{conv.phone}</span>
                          {conv.unread > 0 && (
                            <span className="bg-sky-500 text-white text-xs font-bold px-1.5 py-0.5 rounded-full flex-shrink-0">{conv.unread}</span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 truncate mt-0.5">{conv.lastMessage}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{formatRelative(conv.lastAt)}</p>
                      </div>
                      <button onClick={(e) => deleteConversation(conv.phone, e)}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-50 text-gray-400 hover:text-red-500 transition-all flex-shrink-0">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Message thread */}
          <div className="flex-1 bg-white rounded-xl border border-gray-200 shadow-sm flex flex-col overflow-hidden">
            {!selected ? (
              <div className="flex-1 flex items-center justify-center text-center p-8">
                <div>
                  <MessageCircle size={40} className="text-gray-200 mx-auto mb-3" />
                  <p className="text-gray-400 font-medium">Select a conversation</p>
                  <p className="text-gray-400 text-sm mt-1">to read and reply to messages</p>
                </div>
              </div>
            ) : (
              <>
                {/* Thread header */}
                <div className="px-5 py-3.5 border-b border-gray-100 flex items-center gap-3">
                  <div className="w-9 h-9 bg-sky-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <Phone size={16} className="text-sky-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900 text-sm">{selected}</p>
                    <p className="text-xs text-gray-400">{messages.length} messages</p>
                  </div>
                </div>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {loadingMsgs ? (
                    <div className="text-center text-gray-400 text-sm py-8">Loading…</div>
                  ) : (
                    messages.map((msg) => (
                      <div key={msg.id} className={cn('flex', msg.direction === 'outbound' ? 'justify-end' : 'justify-start')}>
                        <div className={cn('max-w-xs lg:max-w-md px-4 py-2.5 rounded-2xl text-sm',
                          msg.direction === 'outbound'
                            ? 'bg-sky-500 text-white rounded-br-sm'
                            : 'bg-gray-100 text-gray-900 rounded-bl-sm')}>
                          <p>{msg.body}</p>
                          <div className={cn('flex items-center gap-1 mt-1', msg.direction === 'outbound' ? 'justify-end' : 'justify-start')}>
                            {msg.type === 'missed_call_reply' && (
                              <span className={cn('text-xs', msg.direction === 'outbound' ? 'text-sky-200' : 'text-gray-400')}>
                                Auto-reply
                              </span>
                            )}
                            <span className={cn('text-xs', msg.direction === 'outbound' ? 'text-sky-200' : 'text-gray-400')}>
                              {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                            {msg.direction === 'outbound' && <CheckCheck size={12} className="text-sky-200" />}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Reply input */}
                <form onSubmit={sendReply} className="px-4 py-3 border-t border-gray-100 flex gap-2">
                  <input value={reply} onChange={(e) => setReply(e.target.value)}
                    placeholder="Type your reply…"
                    className="flex-1 border border-gray-300 rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
                  <button type="submit" disabled={sending || !reply.trim()}
                    className="bg-sky-500 text-white p-2.5 rounded-xl hover:bg-sky-600 transition-colors disabled:opacity-50 flex-shrink-0">
                    <Send size={16} />
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {tab === 'calls' && (
        <div className="flex flex-1 min-h-0 gap-4">
          {/* Call log list */}
          <div className="flex-1 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden flex flex-col">
            {!callLogs.length ? (
              <div className="flex-1 flex items-center justify-center text-center p-12">
                <div>
                  <PhoneCall size={40} className="text-gray-200 mx-auto mb-3" />
                  <p className="text-gray-400 font-medium">No calls yet</p>
                  <p className="text-gray-400 text-sm mt-1">Call logs appear here once the AI Receptionist starts answering calls</p>
                </div>
              </div>
            ) : (
              <div className="overflow-y-auto divide-y divide-gray-100">
                {callLogs.map((log) => (
                  <button key={log.id} onClick={() => viewCallTranscript(log)}
                    className={cn('w-full text-left px-5 py-4 hover:bg-gray-50 transition-colors',
                      selectedCall?.id === log.id && 'bg-sky-50')}>
                    <div className="flex items-center gap-4">
                      <div className={cn('w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0',
                        log.status === 'missed' ? 'bg-red-100' : 'bg-green-100')}>
                        {log.status === 'missed'
                          ? <PhoneMissed size={16} className="text-red-600" />
                          : <PhoneCall size={16} className="text-green-600" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm text-gray-900">{log.callerPhone}</span>
                          {log.appointmentBooked && (
                            <span className="badge bg-green-100 text-green-700 text-xs">Appointment</span>
                          )}
                        </div>
                        {log.summary && <p className="text-xs text-gray-500 truncate mt-0.5">{log.summary}</p>}
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-xs text-gray-500 flex items-center gap-1 justify-end">
                          <Clock size={11} />{formatDuration(log.duration)}
                        </p>
                        <p className="text-xs text-gray-400 mt-0.5">{formatRelative(log.createdAt)}</p>
                      </div>
                      <ChevronRight size={16} className="text-gray-300 flex-shrink-0" />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Transcript panel */}
          {selectedCall && (
            <div className="w-96 bg-white rounded-xl border border-gray-200 shadow-sm flex flex-col overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-gray-900 text-sm">{selectedCall.callerPhone}</p>
                  <p className="text-xs text-gray-400">{new Date(selectedCall.createdAt).toLocaleString()}</p>
                </div>
                <button onClick={() => setSelectedCall(null)} className="text-gray-400 hover:text-gray-600 text-xs">Close</button>
              </div>

              {selectedCall.summary && (
                <div className="mx-4 mt-4 bg-sky-50 border border-sky-200 rounded-xl p-3">
                  <p className="text-xs font-semibold text-sky-700 mb-1">AI Summary</p>
                  <p className="text-sm text-sky-900">{selectedCall.summary}</p>
                </div>
              )}

              <div className="flex-1 overflow-y-auto p-4 space-y-2">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">Full Transcript</p>
                {selectedCall.transcript ? (
                  (() => {
                    try {
                      const turns = JSON.parse(selectedCall.transcript) as Array<{ role: string; text: string; timestamp: string }>;
                      return turns.map((t, i) => (
                        <div key={i} className={cn('flex', t.role === 'receptionist' ? 'justify-end' : 'justify-start')}>
                          <div className={cn('max-w-[85%] px-3 py-2 rounded-xl text-sm',
                            t.role === 'receptionist'
                              ? 'bg-sky-100 text-sky-900 rounded-br-sm'
                              : 'bg-gray-100 text-gray-900 rounded-bl-sm')}>
                            <p className={cn('text-xs font-semibold mb-0.5',
                              t.role === 'receptionist' ? 'text-sky-600' : 'text-gray-500')}>
                              {t.role === 'receptionist' ? '🤖 AI' : '📞 Caller'}
                            </p>
                            <p>{t.text}</p>
                          </div>
                        </div>
                      ));
                    } catch {
                      return <p className="text-sm text-gray-500 whitespace-pre-wrap">{selectedCall.transcript}</p>;
                    }
                  })()
                ) : (
                  <p className="text-sm text-gray-400 text-center py-4">No transcript available</p>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
