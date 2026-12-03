import "server-only";
import { SETTING_KEYS } from "@/constants/app";
import { prisma } from "@/lib/prisma";

export async function getAllowedDomains(): Promise<string[]> {
  const row = await prisma.setting.findUnique({
    where: { key: SETTING_KEYS.allowedDomains },
  });
  return Array.isArray(row?.value) ? (row.value as string[]) : [];
}

export async function setAllowedDomains(domains: string[]) {
  const value = [...new Set(domains)];
  await prisma.setting.upsert({
    where: { key: SETTING_KEYS.allowedDomains },
    create: { key: SETTING_KEYS.allowedDomains, value },
    update: { value },
  });
}
