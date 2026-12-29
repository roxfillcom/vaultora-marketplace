import "dotenv/config";
import { PrismaClient, RoleType } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const args = process.argv.slice(2);
  const emailArg = args.find((a) => a.startsWith("--email="))?.split("=")[1];
  const roleArg = (args.find((a) => a.startsWith("--role="))?.split("=")[1] || "SUPER_ADMIN") as RoleType;

  if (!emailArg || !["ADMIN", "SUPER_ADMIN"].includes(roleArg)) {
    console.error("Usage: npm run admin:grant -- --email=user@example.com --role=SUPER_ADMIN");
    process.exit(1);
  }

  const user = await prisma.user.findUnique({ where: { email: emailArg.toLowerCase() } });
  if (!user) {
    console.error(`User not found: ${emailArg}`);
    process.exit(1);
  }

  await prisma.$transaction(async (tx) => {
    await tx.userRole.upsert({
      where: { userId_role: { userId: user.id, role: roleArg } },
      update: {},
      create: {
        userId: user.id,
        role: roleArg,
        grantedBy: "CLI_BOOTSTRAP",
      },
    });

    await tx.adminAuditLog.create({
      data: {
        actorId: user.id,
        action: `CLI_GRANT_${roleArg}`,
        targetType: "USER",
        targetId: user.id,
        outcome: "SUCCESS",
        metadataJson: { email: user.email, role: roleArg },
      },
    });

    await tx.securityEvent.create({
      data: {
        userId: user.id,
        eventType: "PRIVILEGED_ROLE_GRANTED",
        severity: "HIGH",
        detailsJson: { role: roleArg, source: "CLI" },
      },
    });
  });

  console.log(`Granted ${roleArg} to ${user.email} (${user.id}). MFA setup is required before accessing /control-center.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
