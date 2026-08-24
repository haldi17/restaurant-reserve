import { NextRequest, NextResponse } from "next/server"
import { getAuthToken } from "@/lib/auth/middleware"
import { verifyToken } from "@/lib/auth/jwt"
import { prisma } from "@/lib/db/prisma"
import { hashPassword } from "@/lib/auth/password"
import { getIO } from "@/lib/websocket/server"
import { emitAdminStaffInvalidations } from "@/lib/websocket/invalidation"

function requireAdmin(request: NextRequest) {
  const token = getAuthToken(request)
  if (!token) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) }
  const payload = verifyToken(token)
  if (!payload || payload.role !== "admin") {
    return {
      error: NextResponse.json(
        { error: "Unauthorized - Admin access required" },
        { status: 403 }
      ),
    }
  }
  return { payload }
}

const STAFF_ROLES = ["staff", "pos", "kitchen"] as const
type StaffRole = (typeof STAFF_ROLES)[number]

export async function GET(request: NextRequest) {
  const auth = requireAdmin(request)
  if (auth.error) return auth.error

  try {
    const { searchParams } = new URL(request.url)
    const roleParam = searchParams.get("role")?.toLowerCase()
    const roleFilter: StaffRole | null =
      roleParam && STAFF_ROLES.includes(roleParam as StaffRole) ? (roleParam as StaffRole) : null

    const staff = await prisma.user.findMany({
      where: {
        role: roleFilter ? roleFilter : { in: STAFF_ROLES },
      },
      select: {
        id: true,
        phone: true,
        name: true,
        role: true,
        imageUrl: true,
        gender: true,
        passwordHash: true,
        createdAt: true,
        staffSectionAssignments: {
          include: {
            section: {
              select: {
                id: true,
                name: true,
                location: {
                  select: { id: true, name: true },
                },
              },
            },
          },
        },
        staffLocationAssignments: {
          include: {
            location: {
              select: { id: true, name: true },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({ staff })
  } catch (error: any) {
    console.error("Get staff error:", error)
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  const auth = requireAdmin(request)
  if (auth.error) return auth.error

  try {
    const body = await request.json()
    const { phone, name, sectionIds, imageUrl, gender, password, role: requestRole } = body
    // Admin can only assign: staff, pos, kitchen (persist as-is so POS page can filter by pos)
    const role =
      requestRole === "kitchen"
        ? "kitchen"
        : requestRole === "pos"
          ? "pos"
          : "staff"

    if (!phone || typeof phone !== "string" || !phone.trim()) {
      return NextResponse.json(
        { error: "شماره موبایل الزامی است" },
        { status: 400 }
      )
    }

    const normalizedPhone = phone.trim().replace(/\s/g, "")
    const adminId = auth.payload!.userId as string

    // Hash password if provided (required for kitchen, recommended for staff)
    const passwordHash = password && typeof password === "string" && password.trim()
      ? await hashPassword(password.trim())
      : null

    let user = await prisma.user.findUnique({
      where: { phone: normalizedPhone },
    })

    if (user) {
      const existingStaffRoles = ["staff", "pos", "kitchen"]
      if (existingStaffRoles.includes(user.role)) {
        return NextResponse.json(
          { error: "این شماره قبلاً به عنوان کارمند ثبت شده است" },
          { status: 400 }
        )
      }
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          role,
          name: name != null ? (name === "" ? null : String(name)) : user.name,
          imageUrl: imageUrl != null ? (imageUrl === "" ? null : String(imageUrl)) : user.imageUrl,
          gender: gender != null ? (gender === "" ? null : String(gender)) : user.gender,
          passwordHash: passwordHash || user.passwordHash,
        },
      })
    } else {
      user = await prisma.user.create({
        data: {
          phone: normalizedPhone,
          name: name != null && name !== "" ? String(name) : null,
          role,
          imageUrl: imageUrl != null && imageUrl !== "" ? String(imageUrl) : null,
          gender: gender != null && gender !== "" ? String(gender) : null,
          passwordHash,
        },
      })
    }

    const sectionIdsArray =
      (role === "staff" || role === "pos") && Array.isArray(sectionIds) ? sectionIds.filter((id: unknown) => typeof id === "string") : []
    if (sectionIdsArray.length > 0) {
      await prisma.staffSectionAssignment.createMany({
        data: sectionIdsArray.map((sectionId: string) => ({
          staffId: user!.id,
          sectionId,
          assignedBy: adminId,
        })),
        skipDuplicates: true,
      })
    }

    const staffWithAssignments = await prisma.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        phone: true,
        name: true,
        role: true,
        imageUrl: true,
        gender: true,
        createdAt: true,
        staffSectionAssignments: {
          include: {
            section: {
              select: {
                id: true,
                name: true,
                location: { select: { id: true, name: true } },
              },
            },
          },
        },
      },
    })

    emitAdminStaffInvalidations(getIO())
    return NextResponse.json({ staff: staffWithAssignments })
  } catch (error: any) {
    console.error("Create staff error:", error)
    return NextResponse.json(
      { error: error.message || "خطای سرور" },
      { status: 500 }
    )
  }
}
