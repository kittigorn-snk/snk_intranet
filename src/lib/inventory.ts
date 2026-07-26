import type { Permission } from "@/lib/permissions";

export const INVENTORY_KINDS = [
  "computers",
  "software",
  "cctv",
  "iot",
] as const;

export type InventoryKind = (typeof INVENTORY_KINDS)[number];

export type InventoryField = {
  key: string;
  labelKey: string;
  required?: boolean;
  type?: "text" | "number" | "date" | "textarea";
  max?: number;
};

export type InventoryKindConfig = {
  kind: InventoryKind;
  permission: Permission;
  href: string;
  navKey: "computersDb" | "softwareDb" | "cctvDb" | "iotDb";
  fields: InventoryField[];
};

export const INVENTORY_CONFIG: Record<InventoryKind, InventoryKindConfig> = {
  computers: {
    kind: "computers",
    permission: "inventory.computers",
    href: "/admin/computers",
    navKey: "computersDb",
    fields: [
      { key: "name", labelKey: "name", required: true, max: 200 },
      { key: "assetTag", labelKey: "assetTag", max: 100 },
      { key: "department", labelKey: "department", max: 100 },
      { key: "location", labelKey: "location", max: 200 },
      { key: "ipAddress", labelKey: "ipAddress", max: 80 },
      { key: "username", labelKey: "username", max: 100 },
      { key: "status", labelKey: "status", required: true, max: 30 },
      { key: "notes", labelKey: "notes", type: "textarea", max: 2000 },
    ],
  },
  software: {
    kind: "software",
    permission: "inventory.software",
    href: "/admin/software",
    navKey: "softwareDb",
    fields: [
      { key: "name", labelKey: "name", required: true, max: 200 },
      { key: "department", labelKey: "department", max: 100 },
      { key: "version", labelKey: "version", max: 80 },
      { key: "vendor", labelKey: "vendor", max: 150 },
      { key: "licenseKey", labelKey: "licenseKey", max: 255 },
      { key: "seats", labelKey: "seats", type: "number" },
      { key: "expiresAt", labelKey: "expiresAt", type: "date" },
      { key: "status", labelKey: "status", required: true, max: 30 },
      { key: "notes", labelKey: "notes", type: "textarea", max: 2000 },
    ],
  },
  cctv: {
    kind: "cctv",
    permission: "inventory.cctv",
    href: "/admin/cctv-cameras",
    navKey: "cctvDb",
    fields: [
      { key: "name", labelKey: "name", required: true, max: 200 },
      { key: "location", labelKey: "location", max: 200 },
      { key: "ipAddress", labelKey: "ipAddress", max: 80 },
      { key: "channel", labelKey: "channel", max: 50 },
      { key: "nvrName", labelKey: "nvrName", max: 150 },
      { key: "status", labelKey: "status", required: true, max: 30 },
      { key: "notes", labelKey: "notes", type: "textarea", max: 2000 },
    ],
  },
  iot: {
    kind: "iot",
    permission: "inventory.iot",
    href: "/admin/iot",
    navKey: "iotDb",
    fields: [
      { key: "name", labelKey: "name", required: true, max: 200 },
      { key: "deviceType", labelKey: "deviceType", max: 100 },
      { key: "location", labelKey: "location", max: 200 },
      { key: "ipAddress", labelKey: "ipAddress", max: 80 },
      { key: "macAddress", labelKey: "macAddress", max: 50 },
      { key: "status", labelKey: "status", required: true, max: 30 },
      { key: "notes", labelKey: "notes", type: "textarea", max: 2000 },
    ],
  },
};

export function isInventoryKind(value: string): value is InventoryKind {
  return (INVENTORY_KINDS as readonly string[]).includes(value);
}
