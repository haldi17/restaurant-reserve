"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { useRouter } from "next/navigation"
import toast from "react-hot-toast"

function isSafeRedirect(path: string | null): path is string {
  if (!path || typeof path !== "string") return false
  return path.startsWith("/") && !path.startsWith("//")
}

/** Avoid useSearchParams here — SiteHeader mounts this on every page and breaks static prerender. */
function getRedirectParam(): string | null {
  if (typeof window === "undefined") return null
  return new URLSearchParams(window.location.search).get("redirect")
}

interface User {
  id: string
  phone: string
  name: string | null
  role: string
}

interface AuthResponse {
  success: boolean
  token?: string
  user?: User
}

export function useAuth() {
  const router = useRouter()
  const queryClient = useQueryClient()

  const { data: user, isLoading } = useQuery({
    queryKey: ["auth", "me"],
    queryFn: async () => {
      try {
        const response = await axios.get("/api/auth/me", {
          withCredentials: true,
        })
        return response.data.user as User
      } catch (error: any) {
        // If 401, user is not authenticated - this is expected
        if (error.response?.status === 401) {
          return null
        }
        throw error
      }
    },
    retry: false,
    staleTime: Infinity,
  })

  const sendOTPMutation = useMutation({
    mutationFn: async (phone: string) => {
      const response = await axios.post<{ success: boolean; message: string }>(
        "/api/auth/send-otp",
        { phone }
      )
      return response.data
    },
    onSuccess: () => {
      toast.success("کد تایید ارسال شد")
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "خطا در ارسال کد تایید")
    },
  })

  const verifyOTPMutation = useMutation({
    mutationFn: async ({ phone, code }: { phone: string; code: string }) => {
      const response = await axios.post<AuthResponse>("/api/auth/verify-otp", {
        phone,
        code,
      })
      return response.data
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["auth", "me"], data.user)
      toast.success("ورود موفقیت‌آمیز بود")
      const redirect = getRedirectParam()
      if (data.user?.role === "admin") {
        router.push("/admin")
      } else if (data.user?.role === "staff") {
        router.push("/staff")
      } else if (data.user?.role === "pos") {
        router.push("/pos")
      } else if (data.user?.role === "kitchen") {
        router.push("/kitchen")
      } else if (data.user?.role === "courier_admin") {
        router.push("/courier-admin")
      } else if (data.user?.role === "courier") {
        router.push("/courier")
      } else if (isSafeRedirect(redirect)) {
        router.push(redirect)
      } else {
        router.push("/")
      }
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "کد تایید نامعتبر است")
    },
  })

  // Verify OTP without redirect (for reservation flow inline login). Use this when you must stay on the page.
  const verifyOTPNoRedirectMutation = useMutation({
    mutationFn: async ({ phone, code }: { phone: string; code: string }) => {
      const response = await axios.post<AuthResponse>("/api/auth/verify-otp", {
        phone,
        code,
      })
      return response.data
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["auth", "me"], data.user)
      toast.success("ورود موفقیت‌آمیز بود")
      // No redirect - caller stays on current page (e.g. reservation confirm step)
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "کد تایید نامعتبر است")
    },
  })

  const loginPasswordMutation = useMutation({
    mutationFn: async ({ phone, password }: { phone: string; password: string }) => {
      const response = await axios.post<AuthResponse>("/api/auth/login-password", {
        phone,
        password,
      })
      return response.data
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["auth", "me"], data.user)
      toast.success("ورود موفقیت‌آمیز بود")
      const redirect = getRedirectParam()
      if (data.user?.role === "admin") {
        router.push("/admin")
      } else if (data.user?.role === "staff") {
        router.push("/staff")
      } else if (data.user?.role === "pos") {
        router.push("/pos")
      } else if (data.user?.role === "kitchen") {
        router.push("/kitchen")
      } else if (data.user?.role === "courier_admin") {
        router.push("/courier-admin")
      } else if (data.user?.role === "courier") {
        router.push("/courier")
      } else if (isSafeRedirect(redirect)) {
        router.push(redirect)
      } else {
        router.push("/")
      }
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "شماره موبایل یا رمز عبور اشتباه است")
    },
  })

  const logoutMutation = useMutation({
    mutationFn: async () => {
      await axios.post("/api/auth/logout", {}, { withCredentials: true })
    },
    onSuccess: () => {
      queryClient.clear()
      router.push("/login")
      toast.success("خروج موفقیت‌آمیز بود")
    },
  })

  return {
    user,
    isLoading,
    isAuthenticated: !!user,
    sendOTP: sendOTPMutation.mutate,
    sendOTPAsync: sendOTPMutation.mutateAsync,
    verifyOTP: verifyOTPMutation.mutate,
    verifyOTPNoRedirect: verifyOTPNoRedirectMutation.mutate,
    verifyOTPNoRedirectAsync: verifyOTPNoRedirectMutation.mutateAsync,
    isVerifyingOTPNoRedirect: verifyOTPNoRedirectMutation.isPending,
    loginPassword: loginPasswordMutation.mutate,
    logout: logoutMutation.mutate,
    isSendingOTP: sendOTPMutation.isPending,
    isVerifyingOTP: verifyOTPMutation.isPending,
    isLoggingInPassword: loginPasswordMutation.isPending,
  }
}
