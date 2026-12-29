import { prisma } from "@/server/db/prisma";
import { hashIp } from "@/server/auth/crypto";
import type { AuditOutcome, Prisma } from "@prisma/client";

export async function logAdminAudit(params: {
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  outcome?: AuditOutcome;
  ip?: string | null;
  metadata?: Record<string, unknown>;
}) {
  await prisma.adminAuditLog.create({
    data: {
      actorId: params.actorId,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId,
      outcome: params.outcome ?? "SUCCESS",
      ipHash: hashIp(params.ip),
      metadataJson: (params.metadata ?? {}) as Prisma.InputJsonValue,
    },
  });
}
