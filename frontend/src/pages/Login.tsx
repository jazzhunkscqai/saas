import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { authAPI } from '@/lib/api';

const logo = '/logo.png';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuthStore();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      console.log('[Login] Submitting form with email:', email);
      const response = await authAPI.login(email, password);
      console.log('[Login] Login successful, response:', response.data);
      
      const { user, access_token, limitedAccess } = response.data;
      console.log('[Login] Extracted user and token:', { user: user?.email, token: access_token?.substring(0, 20) + '...', limitedAccess });
      
      // Update Zustand store - this will trigger localStorage save
      login(user, access_token, limitedAccess || false);
      console.log('[Login] Called store.login()');
      
      // Verify it's in localStorage
      const stored = localStorage.getItem('auth-storage');
      console.log('[Login] Verified in localStorage:', stored ? 'YES' : 'NO');
    } catch (err: any) {
      console.error('[Login] Error:', err);
      const message = err.response?.data?.message || err.message || 'Invalid credentials';
      console.error('[Login] Error message:', message);
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 via-white to-secondary-50 px-4">
      {/* Back to Landing Page */}
      <Link
        to="/"
        className="absolute top-6 left-6 flex items-center gap-2 text-dark-600 hover:text-primary-600 transition-colors"
      >
        <ArrowLeft className="w-5 h-5" />
        <span className="text-sm font-medium">Back to Home</span>
      </Link>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center mb-4">
            <img src={logo} alt="unifyed" className="w-70 h-auto" />
          </div>
          <h1 className="text-3xl font-bold text-dark-900 mb-2">
            Welcome Back
          </h1>
          <p className="text-dark-600">
            Sign in to your account
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl p-8">
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="email" className="label">
                Email Address
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input"
                placeholder="you@example.com"
                required
              />
            </div>

            <div>
              <label htmlFor="password" className="label">
                Password
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input"
                placeholder="••••••••"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

  

          <div className="mt-6 text-center">
            <p className="text-sm text-dark-600">
              Don't have an account?{' '}
              <Link to="/signup" className="text-primary-600 hover:text-primary-700 font-semibold">
                Sign up for free
              </Link>
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
