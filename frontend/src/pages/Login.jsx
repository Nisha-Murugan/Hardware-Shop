// ============================================================================
// Login — Hardware Shop Inventory Management System
// ----------------------------------------------------------------------------
// Premium 50/50 split-screen with hardware shop branding.
// LEFT  = Hardware Shop branding with animated logo, name & dynamic visual effects
// RIGHT = Sign In form with matching hardware color theme
//
// Authentication/API flow is UNCHANGED: AuthContext.login() then navigate().
// ============================================================================
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  FiAlertTriangle,
  FiArrowRight,
  FiEye,
  FiEyeOff,
  FiLoader,
  FiLock,
  FiUser,
  FiZap,
  FiTool,
  FiCpu,
  FiSettings,
  FiPackage,
  FiTrendingUp,
  FiShield,
  FiAward
} from 'react-icons/fi';
import { useAuth } from '../context/AuthContext';

function AnimatedLogo() {
  return (
    <div className="relative mb-6 flex h-24 w-24 items-center justify-center rounded-2xl lg:h-28 lg:w-28">
      <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-amber-500 via-orange-500 to-amber-600 opacity-30 blur-2xl animate-pulse" />
      
      <div className="absolute inset-0 rounded-2xl border-2 border-amber-300/30 animate-spin-slow" />
      <div className="absolute inset-0 rounded-2xl border-2 border-orange-300/20 animate-spin-slow-reverse" />
      
      <div className="relative flex h-full w-full items-center justify-center rounded-2xl bg-gradient-to-br from-amber-600 via-orange-600 to-amber-700 text-white shadow-[0_20px_40px_-12px_rgba(217,119,6,0.5)]">
        <FiTool className="text-4xl lg:text-5xl" />
      </div>
      
      <div className="absolute -bottom-2 -right-2 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 backdrop-blur-sm shadow-lg animate-bounce-subtle">
        <FiZap className="text-amber-600 text-xl" />
      </div>

      <div className="absolute -top-3 -left-3 h-6 w-6 rounded-full bg-gradient-to-br from-amber-400 to-orange-400 opacity-60 animate-ping" />
      <div className="absolute -bottom-3 -right-3 h-4 w-4 rounded-full bg-gradient-to-br from-yellow-400 to-amber-400 opacity-40 animate-ping" style={{ animationDelay: '1s' }} />
    </div>
  );
}

function BrandMark() {
  return (
    <div className="flex flex-col items-center text-center relative z-10 animate-slide-fade-in">
      <AnimatedLogo />
      <div className="space-y-2">
        <p className="text-3xl lg:text-4xl font-bold tracking-tight bg-gradient-to-r from-slate-900 via-slate-700 to-amber-700 bg-clip-text text-transparent animate-text-reveal">
          Hardware Shop
        </p>
        
      </div>
      <div className="mt-10 flex items-center justify-center gap-8 text-slate-400 animate-text-reveal" style={{ animationDelay: '0.4s' }}>
        <div className="flex flex-col items-center gap-1.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-amber-100 to-orange-100 text-amber-600">
            <FiCpu className="text-xl" />
          </div>
          <span className="text-xs font-semibold text-slate-600">Tools</span>
        </div>
        <div className="flex flex-col items-center gap-1.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-orange-100 to-amber-100 text-orange-600">
            <FiSettings className="text-xl" />
          </div>
          <span className="text-xs font-semibold text-slate-600">Electrical</span>
        </div>
        <div className="flex flex-col items-center gap-1.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-yellow-100 to-orange-100 text-yellow-600">
            <FiPackage className="text-xl" />
          </div>
          <span className="text-xs font-semibold text-slate-600">Supplies</span>
        </div>
      </div>
      
      <div className="mt-12 flex items-center justify-center gap-3 text-xs text-slate-400 animate-text-reveal" style={{ animationDelay: '0.6s' }}>
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/80 border border-slate-200/50 backdrop-blur-sm">
          <FiTrendingUp className="text-amber-500" />
          <span>Growing</span>
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/80 border border-slate-200/50 backdrop-blur-sm">
          <FiShield className="text-orange-500" />
          <span>Secure</span>
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/80 border border-slate-200/50 backdrop-blur-sm">
          <FiAward className="text-yellow-500" />
          <span>Trusted</span>
        </div>
      </div>
    </div>
  );
}

function InputField({
  id,
  label,
  type = 'text',
  value,
  onChange,
  placeholder,
  icon: Icon,
  autoComplete,
  rightSlot = null,
  invalid = false
}) {
  const paddingClass = rightSlot ? 'pl-11 pr-11' : 'pl-11 pr-4';
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-semibold text-slate-700">
        {label}
      </label>
      <div className="group relative flex items-center">
        <Icon
          className={`pointer-events-none absolute left-4 text-base transition-colors duration-200 ${
            invalid ? 'text-red-400' : 'text-slate-400 group-focus-within:text-amber-600'
          }`}
        />
        <input
          id={id}
          name={id}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required
          aria-invalid={invalid}
          className={`w-full rounded-xl border-[1.5px] py-3 text-sm text-slate-900 outline-none transition-all duration-200 placeholder:text-slate-400 focus:ring-4 ${paddingClass} ${
            invalid
              ? 'border-red-300 bg-red-50/50 focus:border-red-400 focus:ring-red-500/10'
              : 'border-slate-200 bg-white hover:border-slate-300 focus:border-amber-500 focus:bg-white focus:ring-amber-500/10'
          }`}
        />
        {rightSlot}
      </div>
    </div>
  );
}

function Login() {
  const [username, setUsername] = useState(() => {
    try {
      // 'hs.rememberEmail' is the old key — still read so nothing is lost.
      return localStorage.getItem('hs.rememberUsername') || localStorage.getItem('hs.rememberEmail') || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => {
    try {
      return Boolean(localStorage.getItem('hs.rememberUsername') || localStorage.getItem('hs.rememberEmail'));
    } catch {
      return false;
    }
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const { login, isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-50">
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-4 text-sm font-semibold text-slate-600 shadow-sm">
          <FiLoader className="animate-spin text-lg text-amber-600" />
          Restoring session…
        </div>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (!username.trim() || !password) {
      setError('Please enter both your username and password.');
      return;
    }

    setSubmitting(true);
    try {
      await login(username.trim(), password);

      try {
        if (rememberMe) localStorage.setItem('hs.rememberUsername', username.trim());
        else localStorage.removeItem('hs.rememberUsername');
        localStorage.removeItem('hs.rememberEmail');
      } catch {
        /* ignore storage errors */
      }

      navigate('/dashboard');
    } catch (err) {
      setError(err?.message || 'Invalid Username or Password');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex h-screen w-screen overflow-hidden bg-slate-50">
      {/* LEFT PANEL — Brand with dynamic animated background */}
      <div className="hidden lg:flex lg:w-1/2 flex-col items-center justify-center px-12 relative">
        <div className="absolute inset-0 bg-gradient-to-br from-amber-50 via-orange-50 to-amber-100 animate-gradient-x" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(217,119,6,0.12)_0%,_transparent_60%),_radial-gradient(ellipse_at_bottom_left,_rgba(249,115,22,0.1)_0%,_transparent_50%)]" />
        <div className="absolute inset-0 opacity-5" style={{
          backgroundImage: `
            linear-gradient(rgba(217,119,6,0.1) 1px, transparent 1px),
            linear-gradient(90deg, rgba(217,119,6,0.1) 1px, transparent 1px)
          `,
          backgroundSize: '80px 80px'
        }} />
        
        {/* Main brand content */}
        <BrandMark />
      </div>

      {/* RIGHT PANEL — Sign In form with matching theme */}
      <div className="relative flex w-full lg:w-1/2 items-center justify-center px-6 py-12">
        <div className="absolute inset-0 bg-gradient-to-bl from-amber-50/50 via-white to-orange-50/30" />
        <div className="absolute inset-0 opacity-3" style={{
          backgroundImage: `
            linear-gradient(rgba(217,119,6,0.08) 1px, transparent 1px),
            linear-gradient(90deg, rgba(217,119,6,0.08) 1px, transparent 1px)
          `,
          backgroundSize: '60px 60px'
        }} />

        <div className="relative z-10 w-full max-w-md">
          <div className="bg-white/95 backdrop-blur-xl rounded-2xl border border-slate-200/50 shadow-[0_25px_50px_-12px_rgba(15,23,42,0.08)] p-8 sm:p-10">
            <header className="mb-10 text-center">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-amber-700 text-white shadow-[0_8px_20px_-8px_rgba(217,119,6,0.4)] mb-4">
                <FiTool className="text-xl" />
              </div>
              <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-slate-900">Welcome Back</h1>
              <p className="mt-2 text-sm text-slate-500">Sign in to your account</p>
            </header>

            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              {error && (
                <div
                  className="mb-2 flex items-center gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-600 animate-shake"
                  role="alert"
                >
                  <FiAlertTriangle className="flex-shrink-0 text-base" />
                  <span>{error}</span>
                </div>
              )}

              <InputField
                id="username"
                label="Username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username"
                icon={FiUser}
                autoComplete="username"
                invalid={Boolean(error)}
              />

              <InputField
                id="password"
                label="Password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                icon={FiLock}
                autoComplete="current-password"
                invalid={Boolean(error)}
                rightSlot={
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-4 text-slate-400 hover:text-slate-600 transition-colors"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <FiEyeOff className="h-5 w-5" /> : <FiEye className="h-5 w-5" />}
                  </button>
                }
              />

              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-2 focus:ring-amber-500/20 focus:ring-offset-2 transition-colors"
                  />
                  <span className="text-sm font-medium text-slate-700">Remember me</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full mt-2 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 px-6 py-3 text-sm font-semibold text-white shadow-[0_4px_14px_-4px_rgba(217,119,6,0.5)] transition-all duration-200 hover:from-amber-700 hover:to-orange-700 hover:shadow-[0_8px_24px_-6px_rgba(217,119,6,0.55)] focus:outline-none focus:ring-4 focus:ring-amber-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? (
                  <>
                    <FiLoader className="animate-spin h-5 w-5" />
                    Signing in…
                  </>
                ) : (
                  <>
                    Sign In
                    <FiArrowRight className="h-5 w-5" />
                  </>
                )}
              </button>
            </form>
          </div>

                   <p className="mt-6 text-center text-xs text-slate-400">
           
          </p>
        </div>
      </div>
    </div>
  );
}

export default Login;
