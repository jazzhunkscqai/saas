import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Building2,
  CheckCircle,
  Menu,
  MessageCircle,
  Package,
  Receipt,
  Shield,
  Star,
  X,
  Zap,
} from 'lucide-react';

const logo = '/logo.png';

const features = [
  {
    icon: Building2,
    title: 'Multi-branch control',
    description: 'Branch-isolated data with consolidated dashboards for leaders.',
    color: 'bg-blue-500',
  },
  {
    icon: Receipt,
    title: 'GST-ready receipts',
    description: 'CGST / SGST / IGST on every payment with filing status tracking.',
    color: 'bg-amber-500',
  },
  {
    icon: MessageCircle,
    title: 'WhatsApp Cloud',
    description: 'Template-based receipts, dues, and follow-ups with audit trail.',
    color: 'bg-emerald-500',
  },
  {
    icon: Shield,
    title: 'RBAC & approvals',
    description: '6 roles and approvals for refunds, edits, and sensitive operations.',
    color: 'bg-indigo-500',
  },
  {
    icon: Package,
    title: 'Materials & logistics',
    description: 'Issue and track study materials per branch with clear accountability.',
    color: 'bg-teal-500',
  },
  {
    icon: Zap,
    title: 'Ops & finance insights',
    description: 'Collections, dues, and filing readiness in live dashboards.',
    color: 'bg-orange-500',
  },
];

const whoFor = [
  'Coaching institutes growing beyond one branch',
  'Franchise-style academies needing central oversight',
  'Education businesses that must stay GST-ready',
];

const benefits = [
  'Branch-isolated data with consolidated reporting',
  'Payment receipts carry CGST/SGST/IGST for filings',
  'WhatsApp Cloud API templates for receipts and reminders',
  'Role-based dashboards with approvals for sensitive changes',
  'Statements and exports for audits and filings',
  'Cloud-ready stack that scales franchises',
];

const testimonials = [
  {
    name: 'Operations Lead',
    role: '3-branch science academy',
    content: 'We moved receipts and GST into one workflow. Month-end filings are predictable now.',
    rating: 5,
  },
  {
    name: 'Founder',
    role: 'Franchise test-prep network',
    content: 'Branch isolation with central visibility was the missing piece. WhatsApp templates reduced calls.',
    rating: 5,
  },
  {
    name: 'Finance Head',
    role: 'Multi-city institute',
    content: 'Installments, dues, and GST statements line up. Audits are simpler with exports.',
    rating: 5,
  },
];

export default function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-white">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-sm border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center">
              <img src={logo} alt="Unifyed" className="h-10 w-auto" />
            </div>

            <div className="hidden md:flex items-center gap-8">
              <a href="#features" className="text-dark-600 hover:text-primary-600 transition-colors">Features</a>
              <a href="#benefits" className="text-dark-600 hover:text-primary-600 transition-colors">Benefits</a>
              <a href="#how" className="text-dark-600 hover:text-primary-600 transition-colors">How it works</a>
              <a href="#trust" className="text-dark-600 hover:text-primary-600 transition-colors">Trust</a>
            </div>

            <div className="hidden md:flex items-center gap-3">
              <Link
                to="/login"
                className="px-4 py-2 text-dark-700 font-medium hover:text-primary-600 transition-colors"
              >
                Login
              </Link>
              <Link
                to="/signup"
                className="px-5 py-2.5 bg-primary-600 text-white font-semibold rounded-lg hover:bg-primary-700 transition-colors shadow-sm"
              >
                Start Free Trial
              </Link>
            </div>

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 text-dark-600"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="md:hidden bg-white border-t border-gray-100 px-4 py-4"
          >
            <div className="flex flex-col gap-3">
              <a href="#features" className="py-2 text-dark-600" onClick={() => setMobileMenuOpen(false)}>Features</a>
              <a href="#benefits" className="py-2 text-dark-600" onClick={() => setMobileMenuOpen(false)}>Benefits</a>
              <a href="#how" className="py-2 text-dark-600" onClick={() => setMobileMenuOpen(false)}>How it works</a>
              <a href="#trust" className="py-2 text-dark-600" onClick={() => setMobileMenuOpen(false)}>Trust</a>
              <hr className="my-2" />
              <Link to="/login" className="py-2 text-dark-700 font-medium">Login</Link>
              <Link to="/signup" className="py-2.5 bg-primary-600 text-white font-semibold rounded-lg text-center">
                Start Free Trial
              </Link>
            </div>
          </motion.div>
        )}
      </nav>

      {/* Hero Section */}
      <section className="pt-24 pb-16 md:pt-32 md:pb-24 bg-gradient-to-br from-primary-50 via-white to-blue-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-4xl mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <span className="inline-block px-4 py-1.5 bg-primary-100 text-primary-700 rounded-full text-sm font-medium mb-6">
                Multi-branch · GST-ready · WhatsApp Cloud
              </span>
              <h1 className="text-4xl md:text-6xl font-bold text-dark-900 mb-6 leading-tight">
                Multi-Branch Coaching SaaS for India
              </h1>
              <p className="text-lg md:text-xl text-dark-600 mb-8 max-w-2xl mx-auto">
                Run admissions, fees, GST filings, WhatsApp notifications, and branch operations from one secure platform.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <Link
                  to="/signup"
                  className="w-full sm:w-auto px-8 py-3.5 bg-primary-600 text-white font-semibold rounded-xl hover:bg-primary-700 transition-all shadow-lg shadow-primary-500/30 flex items-center justify-center gap-2"
                >
                  Request a Demo
                  <ArrowRight className="w-5 h-5" />
                </Link>
                <a
                  href="#features"
                  className="w-full sm:w-auto px-8 py-3.5 bg-white text-dark-700 font-semibold rounded-xl border border-gray-200 hover:border-primary-300 hover:bg-gray-50 transition-all flex items-center justify-center gap-2"
                >
                  Get Started
                </a>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-8"
            >
              {[
                { value: 'Multi-tenant', label: 'Business -> Branch -> Users' },
                { value: 'GST-ready', label: 'CGST / SGST / IGST' },
                { value: 'WhatsApp', label: 'Cloud API templates' },
                { value: 'RBAC', label: '6 roles, approvals' },
              ].map((stat, index) => (
                <div key={index} className="text-center">
                  <p className="text-3xl md:text-4xl font-bold text-primary-600">{stat.value}</p>
                  <p className="text-dark-600 mt-1">{stat.label}</p>
                </div>
              ))}
            </motion.div>
          </div>
        </div>
      </section>

      {/* Who It’s For */}
      <section className="py-16 bg-white" id="who">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <h2 className="text-3xl md:text-4xl font-bold text-dark-900 mb-4">Built for modern coaching institutes</h2>
            <p className="text-lg text-dark-600">From single-city founders to franchise networks.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {whoFor.map((item) => (
              <div key={item} className="bg-gray-50 border border-gray-100 rounded-2xl p-5 text-dark-700">
                {item}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-dark-900 mb-4">Core platform features</h2>
            <p className="text-lg text-dark-600 max-w-2xl mx-auto">
              Multi-branch control, GST compliance, and operational workflows built for Indian coaching institutes.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, index) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: index * 0.1 }}
                className="bg-white rounded-2xl p-6 shadow-sm hover:shadow-lg transition-shadow border border-gray-100"
              >
                <div className={`w-12 h-12 ${feature.color} rounded-xl flex items-center justify-center mb-4`}>
                  <feature.icon className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-xl font-semibold text-dark-900 mb-2">{feature.title}</h3>
                <p className="text-dark-600">{feature.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Why Choose */}
      <section id="benefits" className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-3xl md:text-4xl font-bold text-dark-900 mb-6">Why institutes pick this SaaS</h2>
              <p className="text-lg text-dark-600 mb-8">
                Purpose-built for multi-branch academies that need GST compliance, branch isolation, and WhatsApp-ready engagement.
              </p>

              <div className="space-y-4">
                {benefits.map((benefit, index) => (
                  <motion.div
                    key={benefit}
                    initial={{ opacity: 0, y: 8 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.2, delay: index * 0.05 }}
                    className="flex items-start gap-3"
                  >
                    <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
                    <span className="text-dark-700">{benefit}</span>
                  </motion.div>
                ))}
              </div>
            </div>

            <div className="relative">
              <div className="bg-gradient-to-br from-primary-500 to-primary-700 rounded-3xl p-8 text-white">
                <h3 className="text-2xl font-bold mb-6">Quick Overview</h3>
                <div className="space-y-4">
                  <div className="bg-white/20 rounded-xl p-4">
                    <p className="text-sm opacity-80">Today's Collections</p>
                    <p className="text-3xl font-bold">₹1,25,000</p>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-white/20 rounded-xl p-4">
                      <p className="text-sm opacity-80">New Enrollments</p>
                      <p className="text-2xl font-bold">24</p>
                    </div>
                    <div className="bg-white/20 rounded-xl p-4">
                      <p className="text-sm opacity-80">Pending Follow-ups</p>
                      <p className="text-2xl font-bold">12</p>
                    </div>
                  </div>
                  <div className="bg-white/20 rounded-xl p-4">
                    <p className="text-sm opacity-80">This Month's Revenue</p>
                    <p className="text-3xl font-bold">₹18,50,000</p>
                    <p className="text-sm text-green-300 mt-1">↑ 23% vs last month</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how" className="py-20 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-dark-900 mb-4">How it works</h2>
            <p className="text-lg text-dark-600">4 steps to go live.</p>
          </div>
          <div className="grid gap-6 md:grid-cols-4">
            {[
              { title: 'Create business', desc: 'Provision a tenant with branches and Super Admin.' },
              { title: 'Add branches & users', desc: 'Assign roles for counselors, finance, logistics.' },
              { title: 'Enroll & collect fees', desc: 'Capture GST on receipts, manage installments.' },
              { title: 'File GST & track growth', desc: 'Generate monthly statements, export, mark filed.' },
            ].map((step, idx) => (
              <div key={step.title} className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
                <div className="text-sm font-semibold text-primary-600 mb-2">Step {idx + 1}</div>
                <h3 className="text-lg font-bold text-dark-900 mb-2">{step.title}</h3>
                <p className="text-dark-600 text-sm">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Trust & Testimonials */}
      <section id="trust" className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-dark-900 mb-4">Trust & compliance</h2>
            <p className="text-lg text-dark-600">Built for GST, WhatsApp Cloud, and secure RBAC.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6 mb-16">
            {[{
              title: 'GST compliant', desc: 'Payment-level CGST/SGST/IGST and monthly statements with filing status.'
            }, {
              title: 'WhatsApp Cloud API', desc: 'Template-based notifications with logs and retries.'
            }, {
              title: 'Secure RBAC', desc: '6 roles, approvals, and branch isolation per tenant DB.'
            }].map((card) => (
              <div key={card.title} className="bg-gray-50 border border-gray-100 rounded-2xl p-6">
                <h3 className="text-lg font-semibold text-dark-900 mb-2">{card.title}</h3>
                <p className="text-dark-600 text-sm">{card.desc}</p>
              </div>
            ))}
          </div>

          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-dark-900 mb-4">Loved by coaching teams</h2>
            <p className="text-lg text-dark-600">Real results from multi-branch institutes.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {testimonials.map((testimonial, index) => (
              <motion.div
                key={testimonial.name}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: index * 0.1 }}
                className="bg-gray-50 rounded-2xl p-8"
              >
                <div className="flex gap-1 mb-4">
                  {[...Array(testimonial.rating)].map((_, i) => (
                    <Star key={i} className="w-5 h-5 text-yellow-400 fill-current" />
                  ))}
                </div>
                <p className="text-dark-700 mb-6">"{testimonial.content}"</p>
                <div>
                  <p className="font-semibold text-dark-900">{testimonial.name}</p>
                  <p className="text-sm text-dark-500">{testimonial.role}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-gradient-to-br from-primary-600 to-primary-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-6">Ready to Transform Your Institute?</h2>
          <p className="text-lg text-primary-100 mb-8 max-w-2xl mx-auto">
            Join 500+ coaching institutes already using Unifyed. Start your free trial today - no credit card required.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/signup"
              className="w-full sm:w-auto px-8 py-3.5 bg-white text-primary-600 font-semibold rounded-xl hover:bg-primary-50 transition-all shadow-lg flex items-center justify-center gap-2"
            >
              Start Free Trial
              <ArrowRight className="w-5 h-5" />
            </Link>
            <a
              href="mailto:sales@unifyed.com"
              className="w-full sm:w-auto px-8 py-3.5 border-2 border-white text-white font-semibold rounded-xl hover:bg-white/10 transition-all flex items-center justify-center gap-2"
            >
              Contact Sales
            </a>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-dark-900 text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            <div className="col-span-2 md:col-span-1">
              <div className="flex items-center mb-4">
                <img src={logo} alt="Unifyed" className="h-10 w-auto" />
              </div>
              <p className="text-gray-400 text-sm">The complete SaaS platform for coaching institutes.</p>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Product</h4>
              <ul className="space-y-2 text-gray-400 text-sm">
                <li><a href="#features" className="hover:text-white transition-colors">Features</a></li>
                <li><a href="#how" className="hover:text-white transition-colors">How it works</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Updates</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Company</h4>
              <ul className="space-y-2 text-gray-400 text-sm">
                <li><a href="#" className="hover:text-white transition-colors">About</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Blog</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Careers</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Support</h4>
              <ul className="space-y-2 text-gray-400 text-sm">
                <li><a href="#" className="hover:text-white transition-colors">Help Center</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Contact</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Privacy Policy</a></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-gray-800 mt-12 pt-8 text-center text-gray-400 text-sm">
            <p>© 2026 Unifyed. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
