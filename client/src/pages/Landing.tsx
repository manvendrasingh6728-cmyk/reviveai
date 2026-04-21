import React from 'react';
import { Link } from 'react-router-dom';
import { Zap, Star, RotateCcw, Calendar, Shield, BarChart3, MessageSquare, CheckCircle, ArrowRight } from 'lucide-react';

const FEATURES = [
  {
    icon: Star,
    color: 'bg-yellow-100 text-yellow-600',
    title: 'Review Agent',
    desc: 'Automatically texts customers 2 hours after a visit asking for a Google review — then follows up after 24 hours if they haven\'t left one yet.',
  },
  {
    icon: RotateCcw,
    color: 'bg-blue-100 text-blue-600',
    title: 'Winback Agent',
    desc: 'Scans your customer list daily and sends personalized offers to anyone who hasn\'t visited in 30, 60, or 90 days.',
  },
  {
    icon: Calendar,
    color: 'bg-green-100 text-green-600',
    title: 'Rebook Agent',
    desc: 'After every visit, sends a warm text encouraging the customer to book their next appointment with your direct booking link.',
  },
  {
    icon: Shield,
    color: 'bg-purple-100 text-purple-600',
    title: 'Reputation Monitor',
    desc: 'Monitors your Google Business reviews in real-time and alerts you to any new review under 4 stars with an AI-suggested response.',
  },
];

const PLANS = [
  { name: 'Starter', price: 49, color: 'border-gray-200', features: ['Up to 500 customers', 'Review Agent', 'Rebook Agent', '1,000 SMS/month', 'Basic analytics'] },
  { name: 'Growth', price: 99, color: 'border-sky-500 ring-2 ring-sky-500', badge: 'Most Popular', features: ['Up to 2,000 customers', 'All 4 AI Agents', '5,000 SMS/month', 'Reputation Monitor', 'Advanced analytics', 'Priority support'] },
  { name: 'Pro', price: 199, color: 'border-gray-200', features: ['Unlimited customers', 'All 4 AI Agents', 'Unlimited SMS', 'White-label option', 'API access', 'Dedicated support'] },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-white">
      {/* Nav */}
      <nav className="flex items-center justify-between px-6 py-4 max-w-7xl mx-auto">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-gradient-to-br from-sky-500 to-violet-600 rounded-lg flex items-center justify-center">
            <Zap size={16} className="text-white" />
          </div>
          <span className="font-bold text-xl text-gray-900">ReviveAI</span>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/login" className="text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors">Log in</Link>
          <Link to="/register" className="text-sm font-semibold bg-gray-900 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition-colors">Get started free</Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="max-w-4xl mx-auto text-center px-6 pt-20 pb-16">
        <div className="inline-flex items-center gap-2 bg-sky-50 text-sky-700 text-sm font-semibold px-4 py-1.5 rounded-full mb-6 border border-sky-200">
          <Zap size={14} /> Powered by Claude AI
        </div>
        <h1 className="text-5xl md:text-6xl font-extrabold text-gray-900 leading-tight tracking-tight mb-6">
          Turn every visit into<br />
          <span className="bg-gradient-to-r from-sky-500 to-violet-600 bg-clip-text text-transparent">lifetime loyalty</span>
        </h1>
        <p className="text-xl text-gray-500 max-w-2xl mx-auto mb-10">
          ReviveAI runs 4 AI agents 24/7 — collecting reviews, winning back lost customers, prompting rebookings, and protecting your online reputation. All on autopilot.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link to="/register" className="flex items-center gap-2 bg-gradient-to-r from-sky-500 to-violet-600 text-white font-semibold px-8 py-3.5 rounded-xl hover:opacity-90 transition-opacity text-base shadow-lg shadow-sky-200">
            Start free trial <ArrowRight size={18} />
          </Link>
          <span className="text-sm text-gray-400">No credit card required · 14 days free</span>
        </div>
      </section>

      {/* Stats */}
      <section className="bg-gray-900 py-14">
        <div className="max-w-4xl mx-auto px-6 grid grid-cols-3 gap-8 text-center">
          {[
            { n: '3.2×', label: 'More Google reviews' },
            { n: '28%', label: 'Customers won back' },
            { n: '41%', label: 'Increase in rebookings' },
          ].map(({ n, label }) => (
            <div key={label}>
              <div className="text-4xl font-extrabold text-white mb-1">{n}</div>
              <div className="text-gray-400 text-sm">{label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="max-w-6xl mx-auto px-6 py-20">
        <h2 className="text-3xl font-bold text-center text-gray-900 mb-4">4 agents, zero manual work</h2>
        <p className="text-center text-gray-500 mb-12 max-w-xl mx-auto">Upload your customer list once and let ReviveAI handle the outreach automatically.</p>
        <div className="grid md:grid-cols-2 gap-6">
          {FEATURES.map(({ icon: Icon, color, title, desc }) => (
            <div key={title} className="bg-white border border-gray-200 rounded-2xl p-6 hover:shadow-md transition-shadow">
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center mb-4 ${color}`}>
                <Icon size={22} />
              </div>
              <h3 className="font-bold text-gray-900 text-lg mb-2">{title}</h3>
              <p className="text-gray-500 text-sm leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="bg-gray-50 py-20">
        <div className="max-w-4xl mx-auto px-6">
          <h2 className="text-3xl font-bold text-center text-gray-900 mb-12">Up and running in 3 steps</h2>
          <div className="grid md:grid-cols-3 gap-8">
            {[
              { step: '01', title: 'Upload your customers', desc: 'Import your customer list via CSV with name, phone, email, and last visit date.' },
              { step: '02', title: 'Configure your agents', desc: 'Customize the messages, offers, and timing for each of the 4 AI agents.' },
              { step: '03', title: 'Watch it work', desc: 'ReviveAI handles review collection, winbacks, rebookings, and reputation monitoring automatically.' },
            ].map(({ step, title, desc }) => (
              <div key={step} className="text-center">
                <div className="text-5xl font-black text-gray-100 mb-3">{step}</div>
                <h3 className="font-bold text-gray-900 mb-2">{title}</h3>
                <p className="text-gray-500 text-sm">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="max-w-5xl mx-auto px-6 py-20">
        <h2 className="text-3xl font-bold text-center text-gray-900 mb-4">Simple, transparent pricing</h2>
        <p className="text-center text-gray-500 mb-12">Start free for 14 days. Cancel anytime.</p>
        <div className="grid md:grid-cols-3 gap-6">
          {PLANS.map(({ name, price, color, badge, features }) => (
            <div key={name} className={`relative bg-white border-2 rounded-2xl p-7 ${color}`}>
              {badge && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-sky-500 text-white text-xs font-bold px-3 py-1 rounded-full">{badge}</div>
              )}
              <div className="text-lg font-bold text-gray-900 mb-1">{name}</div>
              <div className="flex items-end gap-1 mb-6">
                <span className="text-4xl font-extrabold text-gray-900">${price}</span>
                <span className="text-gray-400 mb-1">/mo</span>
              </div>
              <ul className="space-y-2.5 mb-7">
                {features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm text-gray-600">
                    <CheckCircle size={15} className="text-green-500 mt-0.5 flex-shrink-0" />
                    {f}
                  </li>
                ))}
              </ul>
              <Link to="/register" className={`block text-center font-semibold py-2.5 rounded-lg text-sm transition-colors ${name === 'Growth' ? 'bg-sky-500 text-white hover:bg-sky-600' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
                Get started
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-200 py-8 text-center text-gray-400 text-sm">
        © {new Date().getFullYear()} ReviveAI. All rights reserved.
      </footer>
    </div>
  );
}
