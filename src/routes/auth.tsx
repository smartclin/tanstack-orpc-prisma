// src/routes/auth.tsx - COMPLETE REPLACEMENT
import { createFileRoute, useRouter } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowRight,
  Baby,
  CheckCircle,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Shield,
  Stethoscope,
  User
} from "lucide-react";
import { useState } from "react";

import { Alert, AlertDescription } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "#/components/ui/card";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { Separator } from "#/components/ui/separator";
import { authClient } from "#/lib/auth-client";

export const Route = createFileRoute("/auth")({
  component: AuthPage
});

function AuthPage() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const [isSignUp, setIsSignUp] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    confirmPassword: "",
    name: ""
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [touched, setTouched] = useState({
    email: false,
    password: false,
    confirmPassword: false,
    name: false
  });

  // Redirect if already logged in
  if (session?.user && !isPending) {
    router.navigate({ to: "/" });
    return null;
  }

  if (isPending) {
    return (
      <div className='flex min-h-screen items-center justify-center bg-linear-to-br from-blue-50 to-purple-50 dark:from-gray-950 dark:to-gray-900'>
        <div className='text-center'>
          <div className='inline-block h-12 w-12 animate-spin rounded-full border-4 border-blue-500 border-t-transparent' />
          <p className='mt-4 text-gray-600 dark:text-gray-400'>Loading...</p>
        </div>
      </div>
    );
  }

  const validateEmail = (email: string) => {
    const emailRegex = /^[^\s@]+@([^\s@.,]+\.)+[^\s@.,]{2,}$/;
    return emailRegex.test(email);
  };

  const validatePassword = (password: string) => {
    const hasMinLength = password.length >= 8;
    const hasUpperCase = /[A-Z]/.test(password);
    const hasLowerCase = /[a-z]/.test(password);
    const hasNumber = /[0-9]/.test(password);
    const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password);

    return {
      isValid: hasMinLength && hasUpperCase && hasLowerCase && hasNumber && hasSpecialChar,
      criteria: { hasMinLength, hasUpperCase, hasLowerCase, hasNumber, hasSpecialChar }
    };
  };

  const getFieldError = (field: string): string => {
    switch (field) {
      case "email":
        if (touched.email && formData.email && !validateEmail(formData.email)) {
          return "Please enter a valid email address";
        }
        return "";
      case "password":
        if (touched.password && formData.password) {
          const { isValid, criteria } = validatePassword(formData.password);
          if (!isValid) {
            const missing: string[] = [];
            if (!criteria.hasMinLength) missing.push("8+ characters");
            if (!criteria.hasUpperCase) missing.push("uppercase letter");
            if (!criteria.hasLowerCase) missing.push("lowercase letter");
            if (!criteria.hasNumber) missing.push("number");
            if (!criteria.hasSpecialChar) missing.push("special character");
            return `Password must contain: ${missing.join(", ")}`;
          }
        }
        return "";
      case "confirmPassword":
        if (touched.confirmPassword && formData.confirmPassword && formData.password !== formData.confirmPassword) {
          return "Passwords do not match";
        }
        return "";
      case "name":
        if (touched.name && isSignUp && (!formData.name || formData.name.trim().length < 2)) {
          return "Name must be at least 2 characters";
        }
        return "";
      default:
        return "";
    }
  };

  const isFormValid = () => {
    if (!validateEmail(formData.email)) return false;
    const { isValid: passwordValid } = validatePassword(formData.password);
    if (!passwordValid) return false;
    if (isSignUp) {
      if (!formData.name || formData.name.trim().length < 2) return false;
      if (formData.password !== formData.confirmPassword) return false;
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    setTouched({
      email: true,
      password: true,
      confirmPassword: true,
      name: true
    });

    if (!isFormValid()) return;

    setLoading(true);

    try {
      if (isSignUp) {
        const result = await authClient.signUp.email({
          email: formData.email,
          password: formData.password,
          name: formData.name,
          image: `https://ui-avatars.com/api/?background=4F46E5&color=fff&name=${encodeURIComponent(formData.name)}`
        });

        if (result.error) {
          setError(result.error.message || "Sign up failed");
        } else {
          setSuccess("Account created successfully! Redirecting...");
          setTimeout(() => {
            router.navigate({ to: "/" });
          }, 1500);
        }
      } else {
        const result = await authClient.signIn.email({
          email: formData.email,
          password: formData.password,
          callbackURL: "/"
        });

        if (result.error) {
          setError(result.error.message || "Sign in failed");
        }
      }
    } catch (_err) {
      setError("An unexpected error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setError("");
    setSuccess("");
  };

  const handleBlur = (field: string) => {
    setTouched(prev => ({ ...prev, [field]: true }));
  };

  return (
    <div className='flex min-h-screen items-center justify-center bg-linear-to-br from-blue-50 via-white to-purple-50 px-4 py-12 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950'>
      <div className='w-full max-w-md'>
        <div className='mb-8 text-center'>
          <div className='inline-flex items-center justify-center rounded-full bg-linear-to-br from-blue-500 to-purple-500 p-3 shadow-lg'>
            <Stethoscope className='h-8 w-8 text-white' />
          </div>
          <h1 className='mt-4 bg-linear-to-r from-blue-600 to-purple-600 bg-clip-text font-bold text-2xl text-transparent'>
            Pediatric Clinic
          </h1>
          <p className='mt-2 text-gray-500 text-sm dark:text-gray-400'>Comprehensive Healthcare Management System</p>
        </div>

        <Card className='border-0 shadow-xl'>
          <CardHeader className='space-y-1'>
            <CardTitle className='text-center text-2xl'>{isSignUp ? "Create an Account" : "Welcome Back"}</CardTitle>
            <CardDescription className='text-center'>
              {isSignUp
                ? "Enter your information to create your account"
                : "Enter your credentials to access your account"}
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form
              className='space-y-4'
              onSubmit={handleSubmit}
            >
              {error && (
                <Alert
                  className='border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-900/20'
                  variant='destructive'
                >
                  <AlertCircle className='h-4 w-4' />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {success && (
                <Alert className='border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-900/20'>
                  <CheckCircle className='h-4 w-4 text-green-600 dark:text-green-400' />
                  <AlertDescription className='text-green-600 dark:text-green-400'>{success}</AlertDescription>
                </Alert>
              )}

              {isSignUp && (
                <div className='space-y-2'>
                  <Label
                    className='font-medium text-sm'
                    htmlFor='name'
                  >
                    Full Name
                  </Label>
                  <div className='relative'>
                    <User className='absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-400' />
                    <Input
                      className='pl-10'
                      disabled={loading}
                      id='name'
                      onBlur={() => handleBlur("name")}
                      onChange={e => handleInputChange("name", e.target.value)}
                      placeholder='Dr. John Doe'
                      type='text'
                      value={formData.name}
                    />
                  </div>
                  {getFieldError("name") && <p className='text-red-500 text-xs'>{getFieldError("name")}</p>}
                </div>
              )}

              <div className='space-y-2'>
                <Label
                  className='font-medium text-sm'
                  htmlFor='email'
                >
                  Email Address
                </Label>
                <div className='relative'>
                  <Mail className='absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-400' />
                  <Input
                    className='pl-10'
                    disabled={loading}
                    id='email'
                    onBlur={() => handleBlur("email")}
                    onChange={e => handleInputChange("email", e.target.value)}
                    placeholder='doctor@pediatricclinic.com'
                    type='email'
                    value={formData.email}
                  />
                </div>
                {getFieldError("email") && <p className='text-red-500 text-xs'>{getFieldError("email")}</p>}
              </div>

              <div className='space-y-2'>
                <Label
                  className='font-medium text-sm'
                  htmlFor='password'
                >
                  Password
                </Label>
                <div className='relative'>
                  <Lock className='absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-400' />
                  <Input
                    className='pr-10 pl-10'
                    disabled={loading}
                    id='password'
                    onBlur={() => handleBlur("password")}
                    onChange={e => handleInputChange("password", e.target.value)}
                    placeholder='••••••••'
                    type={showPassword ? "text" : "password"}
                    value={formData.password}
                  />
                  <button
                    className='absolute top-1/2 right-3 -translate-y-1/2 text-gray-400 hover:text-gray-600'
                    onClick={() => setShowPassword(!showPassword)}
                    type='button'
                  >
                    {showPassword ? <EyeOff className='h-4 w-4' /> : <Eye className='h-4 w-4' />}
                  </button>
                </div>
                {getFieldError("password") && <p className='text-red-500 text-xs'>{getFieldError("password")}</p>}
              </div>

              {isSignUp && (
                <div className='space-y-2'>
                  <Label
                    className='font-medium text-sm'
                    htmlFor='confirmPassword'
                  >
                    Confirm Password
                  </Label>
                  <div className='relative'>
                    <Lock className='absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-400' />
                    <Input
                      className='pr-10 pl-10'
                      disabled={loading}
                      id='confirmPassword'
                      onBlur={() => handleBlur("confirmPassword")}
                      onChange={e => handleInputChange("confirmPassword", e.target.value)}
                      placeholder='••••••••'
                      type={showConfirmPassword ? "text" : "password"}
                      value={formData.confirmPassword}
                    />
                    <button
                      className='absolute top-1/2 right-3 -translate-y-1/2 text-gray-400 hover:text-gray-600'
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      type='button'
                    >
                      {showConfirmPassword ? <EyeOff className='h-4 w-4' /> : <Eye className='h-4 w-4' />}
                    </button>
                  </div>
                  {getFieldError("confirmPassword") && (
                    <p className='text-red-500 text-xs'>{getFieldError("confirmPassword")}</p>
                  )}
                </div>
              )}

              <Button
                className='w-full bg-linear-to-r from-blue-500 to-purple-500 text-white hover:from-blue-600 hover:to-purple-600'
                disabled={loading || !isFormValid()}
                type='submit'
              >
                {loading ? (
                  <span className='flex items-center gap-2'>
                    <div className='h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent' />
                    <span>{isSignUp ? "Creating account..." : "Signing in..."}</span>
                  </span>
                ) : (
                  <span className='flex items-center justify-center gap-2'>
                    {isSignUp ? "Create Account" : "Sign In"}
                    <ArrowRight className='h-4 w-4' />
                  </span>
                )}
              </Button>
            </form>

            {import.meta.env.DEV && !isSignUp && (
              <div className='mt-6 rounded-lg bg-gray-50 p-4 dark:bg-gray-800'>
                <p className='mb-2 font-semibold text-gray-500 text-xs dark:text-gray-400'>Demo Credentials</p>
                <div className='space-y-1 text-sm'>
                  <p className='text-gray-600 dark:text-gray-300'>
                    <span className='font-medium'>Email:</span> demo@pediatricclinic.com
                  </p>
                  <p className='text-gray-600 dark:text-gray-300'>
                    <span className='font-medium'>Password:</span> Demo123!
                  </p>
                </div>
              </div>
            )}
          </CardContent>

          <CardFooter className='flex flex-col space-y-4'>
            <Separator />

            <div className='text-center text-sm'>
              <span className='text-gray-600 dark:text-gray-400'>
                {isSignUp ? "Already have an account?" : "Don't have an account?"}
              </span>{" "}
              <button
                className='font-medium text-blue-600 hover:text-blue-500 dark:text-blue-400'
                onClick={() => {
                  setIsSignUp(!isSignUp);
                  setError("");
                  setSuccess("");
                  setFormData({
                    email: "",
                    password: "",
                    confirmPassword: "",
                    name: ""
                  });
                  setTouched({
                    email: false,
                    password: false,
                    confirmPassword: false,
                    name: false
                  });
                }}
                type='button'
              >
                {isSignUp ? "Sign In" : "Create an Account"}
              </button>
            </div>

            <div className='flex items-center justify-center gap-2 text-center text-gray-500 text-xs dark:text-gray-400'>
              <Shield className='h-3 w-3' />
              <span>Secure & HIPAA Compliant</span>
            </div>
          </CardFooter>
        </Card>

        <div className='mt-8 text-center'>
          <div className='flex items-center justify-center gap-2 text-gray-500 text-xs'>
            <Baby className='h-3 w-3' />
            <span>Pediatric Clinic Management System</span>
          </div>
          <p className='mt-2 text-gray-400 text-xs'>© {new Date().getFullYear()} All rights reserved.</p>
        </div>
      </div>
    </div>
  );
}
