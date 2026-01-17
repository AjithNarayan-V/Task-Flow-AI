import { Button, Card, Input } from '@/components/ui';
import { useAuth } from '@/features/auth/context/AuthContext';
import { CheckIcon, EyeIcon, EyeSlashIcon, SparklesIcon } from '@heroicons/react/24/outline';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';

export default function RegisterPage() {
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const passwordRequirements = [
    { label: 'At least 8 characters', met: formData.password.length >= 8 },
    { label: 'Contains a number', met: /\d/.test(formData.password) },
    { label: 'Contains uppercase letter', met: /[A-Z]/.test(formData.password) },
    { label: 'Passwords match', met: formData.password === formData.confirmPassword && formData.confirmPassword.length > 0 },
  ];

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (formData.password !== formData.confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      await register(formData.email, formData.username, formData.password, formData.confirmPassword);
      toast.success('Account created successfully!');
      navigate('/dashboard');
    } catch (error) {
      const errorMsg = error.response?.data?.username?.[0] ||
        error.response?.data?.email?.[0] ||
        error.response?.data?.password?.[0] ||
        'Registration failed';
      toast.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center h-12 w-12 rounded-xl bg-indigo-600 text-white shadow-lg mb-4">
            <SparklesIcon className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
            Create an account
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Start your productivity journey today
          </p>
        </div>

        <Card className="p-8 border-slate-200 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-5">
            <Input
              label="Username"
              name="username"
              placeholder="johndoe"
              value={formData.username}
              onChange={handleChange}
              required
              fullWidth
            />

            <Input
              label="Email address"
              name="email"
              type="email"
              placeholder="you@example.com"
              value={formData.email}
              onChange={handleChange}
              required
              fullWidth
            />

            <div className="relative">
              <Input
                label="Password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                value={formData.password}
                onChange={handleChange}
                required
                fullWidth
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-[34px] text-slate-400 hover:text-slate-600 transition-colors"
              >
                {showPassword ? (
                  <EyeSlashIcon className="h-4 w-4" />
                ) : (
                  <EyeIcon className="h-4 w-4" />
                )}
              </button>
            </div>

            <Input
              label="Confirm Password"
              name="confirmPassword"
              type="password"
              placeholder="••••••••"
              value={formData.confirmPassword}
              onChange={handleChange}
              required
              fullWidth
            />

            {/* Password Requirements */}
            {formData.password && (
              <div className="p-4 rounded-xl bg-slate-100 space-y-2">
                <p className="text-xs font-medium text-slate-600 mb-2">
                  Password requirements:
                </p>
                {passwordRequirements.map((req, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <div className={`h-4 w-4 rounded-full flex items-center justify-center ${req.met
                      ? 'bg-emerald-500'
                      : 'bg-slate-300'
                      }`}>
                      {req.met && <CheckIcon className="h-3 w-3 text-white" />}
                    </div>
                    <span className={`text-xs ${req.met
                      ? 'text-emerald-600'
                      : 'text-slate-500'
                      }`}>
                      {req.label}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <Button type="submit" variant="primary" fullWidth size="lg" isLoading={loading}>
              Create Account
            </Button>
          </form>
        </Card>

        <p className="mt-6 text-center text-sm text-slate-500">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-indigo-600 hover:text-indigo-500 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
