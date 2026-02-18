"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { useRouter } from "next/navigation"
import toast from "react-hot-toast"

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
      const response = await axios.get("/api/auth/me", {
        withCredentials: true,
      })
      return response.data.user as User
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
      
      // Redirect based on user role
      if (data.user?.role === "admin") {
        router.push("/admin")
      } else if (data.user?.role === "staff") {
        router.push("/staff")
      } else {
        router.push("/")
      }
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "کد تایید نامعتبر است")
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
    verifyOTP: verifyOTPMutation.mutate,
    logout: logoutMutation.mutate,
    isSendingOTP: sendOTPMutation.isPending,
    isVerifyingOTP: verifyOTPMutation.isPending,
  }
}
