// SPDX-License-Identifier: AGPL-3.0-only
import "dotenv/config";
import { prisma } from "../database/prisma.js";
import { detectFolderCycles, repairFolderCycles } from "../services/folderHierarchy.js";
import { syncCache } from "../services/syncCache.service.js";

function parseArgs(argv: string[]) {
  const repair = argv.includes("--repair");
  const orgIndex = argv.indexOf("--org");
  const orgId = orgIndex !== -1 ? argv[orgIndex + 1] : undefined;
  return { repair, orgId };
}

async function main() {
  const { repair, orgId } = parseArgs(process.argv.slice(2));
  const folders = await prisma.folder.findMany({
    where: {
      deleted: false,
      ...(orgId ? { orgId } : {}),
    },
    select: {
      id: true,
      name: true,
      orgId: true,
      parentId: true,
      deleted: true,
    },
  });

  const byOrg = new Map<string, typeof folders>();
  for (const folder of folders) {
    const list = byOrg.get(folder.orgId) ?? [];
    list.push(folder);
    byOrg.set(folder.orgId, list);
  }

  let totalCycles = 0;
  let totalRepaired = 0;

  for (const [tenantId, orgFolders] of byOrg) {
    const { cycles } = detectFolderCycles(orgFolders);
    if (cycles.length === 0) continue;

    totalCycles += cycles.length;
    console.log(`[org:${tenantId}] Detected ${cycles.length} folder cycle(s):`, cycles);

    if (repair) {
      const repairedIds = await prisma.$transaction(async (tx) => {
        return repairFolderCycles(tx as never, cycles);
      });
      await syncCache.invalidate(tenantId, "folders");
      totalRepaired += repairedIds.length;
      console.log(`[org:${tenantId}] Repaired folder(s) by detaching to root:`, repairedIds);
    }
  }

  if (totalCycles === 0) {
    console.log(
      `Checked ${folders.length} active folder(s) across ${byOrg.size} org(s). No cycles found.`,
    );
  } else if (!repair) {
    console.log(
      `Found ${totalCycles} cycle(s). Re-run with --repair to detach cycle-closing folders to root.`,
    );
    process.exitCode = 1;
  } else {
    console.log(`Repaired ${totalRepaired} folder(s) across ${totalCycles} cycle(s).`);
  }
}

main()
  .catch((error) => {
    console.error("Failed to check folder cycles:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
