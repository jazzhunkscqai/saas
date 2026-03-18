import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  Mail, 
  Lock, 
  User, 
  Phone, 
  MapPin, 
  ArrowLeft, 
  CheckCircle, 
  Building2,
  Check,
  Sparkles,
} from 'lucide-react';
import { businessAPI } from '@/lib/api';

const logo = '/logo.png';

const plans = [
  {
    id: 'starter',
    name: 'Starter',
    price: '₹2,999',
    period: '/month',
    description: 'Perfect for small coaching institutes',
    features: [
      'Up to 100 students',
      '1 Branch',
      '2 Staff accounts',
      'Student management',
      'Fee management',
      'Basic analytics',
      'Email support',
    ],
    highlighted: false,
  },
  {
    id: 'professional',
    name: 'Professional',
    price: '₹7,999',
    period: '/month',
    description: 'Best for growing institutes',
    features: [
      'Up to 500 students',
      '3 Branches',
      '10 Staff accounts',
      'Everything in Starter',
      'Lead management',
      'Advanced analytics',
      'Material management',
      'Expense tracking',
      'Team chat',
      'Priority support',
    ],
    highlighted: true,
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: 'Custom',
    period: '',
    description: 'For large institutions',
    features: [
      'Unlimited students',
      'Unlimited branches',
      'Unlimited staff',
      'Everything in Professional',
      'Approval workflows',
      'Custom integrations',
      'API access',
      'Dedicated support',
      'On-premise option',
    ],
    highlighted: false,
  },
];

export default function BusinessSignup() {
  const [searchParams] = useSearchParams();
  const initialPlan = searchParams.get('plan') || 'professional';
  
  const [step, setStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [formData, setFormData] = useState({
    // Plan
    plan: initialPlan,
    // Business Details
    businessName: '',
    businessEmail: '',
    businessPhone: '',
    businessAddress: '',
    // Admin Details
    adminName: '',
    adminEmail: '',
    adminPhone: '',
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateStep1 = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.plan) newErrors.plan = 'Please select a plan';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateStep2 = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.businessName) newErrors.businessName = 'Business name is required';
    if (!formData.businessEmail) newErrors.businessEmail = 'Email is required';
    if (!formData.businessPhone) newErrors.businessPhone = 'Phone is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateStep3 = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.adminName) newErrors.adminName = 'Name is required';
    if (!formData.adminEmail) newErrors.adminEmail = 'Email is required';
    if (!formData.password) newErrors.password = 'Password is required';
    if (formData.password.length < 6) newErrors.password = 'Password must be at least 6 characters';
    if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (step === 1 && validateStep1()) {
      setStep(2);
    } else if (step === 2 && validateStep2()) {
      setStep(3);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep3()) return;

    setIsLoading(true);
    try {
      await businessAPI.register({
        businessName: formData.businessName,
        businessEmail: formData.businessEmail,
        businessPhone: formData.businessPhone,
        businessAddress: formData.businessAddress,
        adminName: formData.adminName,
        adminEmail: formData.adminEmail,
        adminPhone: formData.adminPhone,
        password: formData.password,
        plan: formData.plan,
      });
      
      setSuccess(true);
    } catch (error: any) {
      const message = error.response?.data?.message || 'Registration failed. Please try again.';
      setErrors({ submit: message });
    } finally {
      setIsLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const selectPlan = (planId: string) => {
    setFormData(prev => ({ ...prev, plan: planId }));
    if (errors.plan) {
      setErrors(prev => ({ ...prev, plan: '' }));
    }
  };

  // Success Screen
  if (success) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-blue-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8 text-center"
        >
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle className="w-10 h-10 text-green-600" />
          </div>
          <h1 className="text-2xl font-bold text-dark-900 mb-2">Registration Submitted!</h1>
          <p className="text-dark-600 mb-6">
            Thank you for registering with Unifyed. Your application is now under review. 
            You will receive an email notification once your account is approved.
          </p>
          <div className="bg-blue-50 rounded-lg p-4 mb-6">
            <p className="text-sm text-blue-800">
              <strong>What's next?</strong><br />
              Our team will review your application within 24-48 hours. 
              Once approved, you can login with your admin credentials.
            </p>
          </div>
          <Link
            to="/"
            className="inline-block w-full py-3 bg-primary-600 text-white font-semibold rounded-lg hover:bg-primary-700 transition-colors"
          >
            Back to Home
          </Link>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-blue-50 py-8 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Back Button */}
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-dark-600 hover:text-primary-600 mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </Link>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-2xl shadow-xl p-8"
        >
          {/* Logo */}
          <div className="flex items-center justify-center mb-6">
            <img src={logo} alt="Unifyed" className="h-12 w-auto" />
          </div>

          <h1 className="text-2xl font-bold text-dark-900 text-center mb-2">
            Start Your Free Trial
          </h1>
          <p className="text-dark-600 text-center mb-8">
            14 days free • No credit card required
          </p>

          {/* Progress Steps */}
          <div className="flex items-center justify-center gap-2 md:gap-4 mb-8">
            {[
              { num: 1, label: 'Choose Plan' },
              { num: 2, label: 'Business Info' },
              { num: 3, label: 'Admin Account' },
            ].map((s, index) => (
              <div key={s.num} className="flex items-center">
                <div className="flex items-center gap-1 md:gap-2">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                    step > s.num 
                      ? 'bg-green-500 text-white' 
                      : step === s.num 
                        ? 'bg-primary-600 text-white' 
                        : 'bg-gray-200 text-dark-500'
                  }`}>
                    {step > s.num ? <Check className="w-5 h-5" /> : s.num}
                  </div>
                  <span className={`text-sm hidden md:block ${
                    step >= s.num ? 'text-primary-600 font-medium' : 'text-dark-500'
                  }`}>
                    {s.label}
                  </span>
                </div>
                {index < 2 && (
                  <div className="w-8 md:w-12 h-0.5 mx-1 md:mx-2 bg-gray-200">
                    <div className={`h-full bg-primary-600 transition-all ${
                      step > s.num ? 'w-full' : 'w-0'
                    }`} />
                  </div>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={handleSubmit}>
            {/* Step 1: Choose Plan */}
            {step === 1 && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                <h2 className="text-lg font-semibold text-dark-900 mb-4 text-center">
                  Choose the plan that fits your needs
                </h2>
                
                <div className="grid md:grid-cols-3 gap-4 mb-6">
                  {plans.map((plan) => (
                    <div
                      key={plan.id}
                      onClick={() => selectPlan(plan.id)}
                      className={`relative rounded-xl border-2 p-4 cursor-pointer transition-all ${
                        formData.plan === plan.id
                          ? 'border-primary-600 bg-primary-50'
                          : 'border-gray-200 hover:border-primary-300'
                      }`}
                    >
                      {plan.highlighted && (
                        <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 bg-primary-600 text-white text-xs font-semibold rounded-full flex items-center gap-1">
                          <Sparkles className="w-3 h-3" /> Most Popular
                        </div>
                      )}
                      
                      <div className="text-center mb-3">
                        <h3 className="font-semibold text-dark-900">{plan.name}</h3>
                        <div className="mt-1">
                          <span className="text-2xl font-bold text-dark-900">{plan.price}</span>
                          <span className="text-dark-500 text-sm">{plan.period}</span>
                        </div>
                        <p className="text-xs text-dark-500 mt-1">{plan.description}</p>
                      </div>
                      
                      <ul className="space-y-1.5 text-sm">
                        {plan.features.slice(0, 5).map((feature, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <Check className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                            <span className="text-dark-600">{feature}</span>
                          </li>
                        ))}
                        {plan.features.length > 5 && (
                          <li className="text-primary-600 text-xs font-medium">
                            +{plan.features.length - 5} more features
                          </li>
                        )}
                      </ul>

                      {formData.plan === plan.id && (
                        <div className="absolute top-2 right-2">
                          <CheckCircle className="w-6 h-6 text-primary-600" />
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {errors.plan && (
                  <p className="text-red-500 text-sm text-center mb-4">{errors.plan}</p>
                )}

                <button
                  type="button"
                  onClick={handleNext}
                  className="w-full py-3 bg-primary-600 text-white font-semibold rounded-lg hover:bg-primary-700 transition-colors"
                >
                  Continue with {plans.find(p => p.id === formData.plan)?.name}
                </button>
              </motion.div>
            )}

            {/* Step 2: Business Details */}
            {step === 2 && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="max-w-md mx-auto space-y-4"
              >
                <div>
                  <label className="block text-sm font-medium text-dark-700 mb-1">
                    Institute/Business Name *
                  </label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="text"
                      name="businessName"
                      value={formData.businessName}
                      onChange={handleChange}
                      placeholder="e.g., Excel Coaching Center"
                      className={`w-full pl-10 pr-4 py-3 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent ${
                        errors.businessName ? 'border-red-500' : 'border-gray-300'
                      }`}
                    />
                  </div>
                  {errors.businessName && (
                    <p className="text-red-500 text-sm mt-1">{errors.businessName}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-dark-700 mb-1">
                    Business Email *
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="email"
                      name="businessEmail"
                      value={formData.businessEmail}
                      onChange={handleChange}
                      placeholder="contact@yourinstitute.com"
                      className={`w-full pl-10 pr-4 py-3 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent ${
                        errors.businessEmail ? 'border-red-500' : 'border-gray-300'
                      }`}
                    />
                  </div>
                  {errors.businessEmail && (
                    <p className="text-red-500 text-sm mt-1">{errors.businessEmail}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-dark-700 mb-1">
                    Business Phone *
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="tel"
                      name="businessPhone"
                      value={formData.businessPhone}
                      onChange={handleChange}
                      placeholder="+91 98765 43210"
                      className={`w-full pl-10 pr-4 py-3 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent ${
                        errors.businessPhone ? 'border-red-500' : 'border-gray-300'
                      }`}
                    />
                  </div>
                  {errors.businessPhone && (
                    <p className="text-red-500 text-sm mt-1">{errors.businessPhone}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-dark-700 mb-1">
                    Business Address
                  </label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-3 w-5 h-5 text-gray-400" />
                    <textarea
                      name="businessAddress"
                      value={formData.businessAddress}
                      onChange={handleChange}
                      placeholder="Enter your institute address"
                      rows={2}
                      className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none"
                    />
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="flex-1 py-3 border border-gray-300 text-dark-700 font-semibold rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="flex-1 py-3 bg-primary-600 text-white font-semibold rounded-lg hover:bg-primary-700 transition-colors"
                  >
                    Continue
                  </button>
                </div>
              </motion.div>
            )}

            {/* Step 3: Admin Account */}
            {step === 3 && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="max-w-md mx-auto space-y-4"
              >
                <div>
                  <label className="block text-sm font-medium text-dark-700 mb-1">
                    Your Name *
                  </label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="text"
                      name="adminName"
                      value={formData.adminName}
                      onChange={handleChange}
                      placeholder="Enter your full name"
                      className={`w-full pl-10 pr-4 py-3 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent ${
                        errors.adminName ? 'border-red-500' : 'border-gray-300'
                      }`}
                    />
                  </div>
                  {errors.adminName && (
                    <p className="text-red-500 text-sm mt-1">{errors.adminName}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-dark-700 mb-1">
                    Your Email *
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="email"
                      name="adminEmail"
                      value={formData.adminEmail}
                      onChange={handleChange}
                      placeholder="you@yourinstitute.com"
                      className={`w-full pl-10 pr-4 py-3 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent ${
                        errors.adminEmail ? 'border-red-500' : 'border-gray-300'
                      }`}
                    />
                  </div>
                  {errors.adminEmail && (
                    <p className="text-red-500 text-sm mt-1">{errors.adminEmail}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-dark-700 mb-1">
                    Phone Number
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="tel"
                      name="adminPhone"
                      value={formData.adminPhone}
                      onChange={handleChange}
                      placeholder="+91 98765 43210"
                      className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-dark-700 mb-1">
                    Password *
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="password"
                      name="password"
                      value={formData.password}
                      onChange={handleChange}
                      placeholder="Create a strong password"
                      className={`w-full pl-10 pr-4 py-3 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent ${
                        errors.password ? 'border-red-500' : 'border-gray-300'
                      }`}
                    />
                  </div>
                  {errors.password && (
                    <p className="text-red-500 text-sm mt-1">{errors.password}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-dark-700 mb-1">
                    Confirm Password *
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="password"
                      name="confirmPassword"
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      placeholder="Confirm your password"
                      className={`w-full pl-10 pr-4 py-3 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent ${
                        errors.confirmPassword ? 'border-red-500' : 'border-gray-300'
                      }`}
                    />
                  </div>
                  {errors.confirmPassword && (
                    <p className="text-red-500 text-sm mt-1">{errors.confirmPassword}</p>
                  )}
                </div>

                {errors.submit && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
                    {errors.submit}
                  </div>
                )}

                {/* Selected Plan Summary */}
                <div className="p-3 bg-gray-50 rounded-lg">
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="text-sm text-dark-600">Selected Plan</p>
                      <p className="font-semibold text-dark-900">
                        {plans.find(p => p.id === formData.plan)?.name}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-dark-900">
                        {plans.find(p => p.id === formData.plan)?.price}
                        <span className="text-sm font-normal text-dark-500">
                          {plans.find(p => p.id === formData.plan)?.period}
                        </span>
                      </p>
                      <p className="text-xs text-green-600">14 days free trial</p>
                    </div>
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="flex-1 py-3 border border-gray-300 text-dark-700 font-semibold rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="flex-1 py-3 bg-primary-600 text-white font-semibold rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50"
                  >
                    {isLoading ? 'Submitting...' : 'Submit Registration'}
                  </button>
                </div>
              </motion.div>
            )}
          </form>

          {/* Terms */}
          <p className="text-xs text-dark-500 text-center mt-6">
            By signing up, you agree to our{' '}
            <a href="#" className="text-primary-600 hover:underline">Terms of Service</a>
            {' '}and{' '}
            <a href="#" className="text-primary-600 hover:underline">Privacy Policy</a>
          </p>

          {/* Login Link */}
          <p className="text-center text-dark-600 mt-6">
            Already have an account?{' '}
            <Link to="/login" className="text-primary-600 font-medium hover:underline">
              Login
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
