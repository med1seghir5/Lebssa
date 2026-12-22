// Auth & Roles — logique métier : gestion des comptes, rôles & permissions (Admin).
import { prisma } from "../../config/database";
import { Prisma } from "../../generated/prisma/client";
import { ApiError } from "../../utils/api-response";
import { pageArgs, paginate, type Paginated } from "../../utils/pagination";
import { getPrismaErrorCode, mapPrismaError } from "../../utils/prisma-errors";
import { hashPassword } from "../auth/auth.password";
import type { PublicUser } from "../auth/auth.types";
import type {
  CreateUserInput,
  ListUsersQuery,
  UpdateUserInput,
  UpdateUserRoleInput,
} from "./users.validation";

const userSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  role: true,
  createdAt: true,
} as const;

function mapUserError(error: unknown): unknown {
  if (getPrismaErrorCode(error) === "P2002") {
    return ApiError.conflict(
      "EMAIL_ALREADY_REGISTERED",
      "An account with this email already exists",
    );
  }
  return mapPrismaError(error, { notFoundResource: "User" });
}

/** Un Admin ne peut pas être supprimé ou rétrogradé s'il est le dernier compte Admin actif. */
async function assertNotLastAdmin(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true },
  });
  if (!user) {
    throw ApiError.notFound("USER_NOT_FOUND", "User not found");
  }
  if (user.role !== "ADMIN") {
    return;
  }
  const otherAdmins = await prisma.user.count({
    where: { role: "ADMIN", deactivatedAt: null, id: { not: userId } },
  });
  if (otherAdmins === 0) {
    throw ApiError.conflict(
      "LAST_ADMIN",
      "The last admin account cannot be removed or demoted",
    );
  }
}

export async function listUsers(query: ListUsersQuery): Promise<Paginated<PublicUser>> {
  const where: Prisma.UserWhereInput = {
    ...(query.role ? { role: query.role } : {}),
    ...(query.search
      ? {
          OR: [
            { firstName: { contains: query.search, mode: "insensitive" } },
            { lastName: { contains: query.search, mode: "insensitive" } },
            { email: { contains: query.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const { skip, take } = pageArgs(query);

  const [users, total] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      select: userSelect,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip,
      take,
    }),
    prisma.user.count({ where }),
  ]);

  return paginate(users, total, query);
}

export async function getUser(id: string): Promise<PublicUser> {
  const user = await prisma.user.findUnique({ where: { id }, select: userSelect });
  if (!user) {
    throw ApiError.notFound("USER_NOT_FOUND", "User not found");
  }
  return user;
}

/** Création d'un compte par un Admin (rôle choisi, jamais de compte auto-promu). */
export async function createUser(input: CreateUserInput): Promise<PublicUser> {
  const passwordHash = await hashPassword(input.password);
  try {
    return await prisma.user.create({
      data: {
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email,
        passwordHash,
        role: input.role,
      },
      select: userSelect,
    });
  } catch (error) {
    throw mapUserError(error);
  }
}

export async function updateUser(id: string, input: UpdateUserInput): Promise<PublicUser> {
  try {
    return await prisma.user.update({
      where: { id },
      data: {
        ...(input.firstName !== undefined ? { firstName: input.firstName } : {}),
        ...(input.lastName !== undefined ? { lastName: input.lastName } : {}),
        ...(input.email !== undefined ? { email: input.email } : {}),
      },
      select: userSelect,
    });
  } catch (error) {
    throw mapUserError(error);
  }
}

export async function updateUserRole(
  id: string,
  input: UpdateUserRoleInput,
): Promise<PublicUser> {
  if (input.role !== "ADMIN") {
    await assertNotLastAdmin(id);
  }
  try {
    return await prisma.user.update({
      where: { id },
      data: { role: input.role },
      select: userSelect,
    });
  } catch (error) {
    throw mapUserError(error);
  }
}

export async function deleteUser(id: string): Promise<void> {
  await assertNotLastAdmin(id);
  try {
    await prisma.user.delete({ where: { id } });
  } catch (error) {
    throw mapUserError(error);
  }
}
