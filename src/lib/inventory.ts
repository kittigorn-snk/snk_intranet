import type { Permission } from "@/lib/permissions";

export const INVENTORY_KINDS = [
  "computers",
  "software",
  "cctv",
  "iot",
] as const;

export type InventoryKind = (typeof INVENTORY_KINDS)[number];

export type InventoryFieldSection = "basic" | "registry" | "risk";

export type InventorySelectOption = {
  value: string;
  labelKey: string;
};

export type InventoryField = {
  key: string;
  labelKey: string;
  required?: boolean;
  type?: "text" | "number" | "date" | "textarea" | "select";
  max?: number;
  section?: InventoryFieldSection;
  options?: InventorySelectOption[];
  defaultValue?: string;
  /** Show this column in the list table */
  list?: boolean;
};

export type InventoryKindConfig = {
  kind: InventoryKind;
  permission: Permission;
  href: string;
  navKey: "computersDb" | "softwareDb" | "cctvDb" | "iotDb";
  fields: InventoryField[];
};

const RISK_LEVEL_OPTIONS: InventorySelectOption[] = [
  { value: "low", labelKey: "optLow" },
  { value: "medium", labelKey: "optMedium" },
  { value: "high", labelKey: "optHigh" },
];

const DATA_CLASS_OPTIONS: InventorySelectOption[] = [
  { value: "public", labelKey: "optPublic" },
  { value: "internal", labelKey: "optInternal" },
  { value: "confidential", labelKey: "optConfidential" },
  { value: "restricted", labelKey: "optRestricted" },
];

const ASSET_CATEGORY_OPTIONS: InventorySelectOption[] = [
  { value: "desktop", labelKey: "optDesktop" },
  { value: "laptop", labelKey: "optLaptop" },
  { value: "server", labelKey: "optServer" },
  { value: "workstation", labelKey: "optWorkstation" },
  { value: "virtual", labelKey: "optVirtual" },
];

export const INVENTORY_CONFIG: Record<InventoryKind, InventoryKindConfig> = {
  computers: {
    kind: "computers",
    permission: "inventory.computers",
    href: "/admin/computers",
    navKey: "computersDb",
    fields: [
      // — พื้นฐาน —
      {
        key: "name",
        labelKey: "name",
        required: true,
        max: 200,
        section: "basic",
        list: true,
      },
      {
        key: "department",
        labelKey: "department",
        max: 100,
        section: "basic",
        list: true,
      },
      {
        key: "location",
        labelKey: "location",
        max: 200,
        section: "basic",
      },
      {
        key: "ipAddress",
        labelKey: "ipAddress",
        max: 80,
        section: "basic",
      },
      {
        key: "username",
        labelKey: "username",
        max: 100,
        section: "basic",
      },
      {
        key: "status",
        labelKey: "status",
        required: true,
        max: 30,
        section: "basic",
        defaultValue: "active",
        list: true,
      },
      {
        key: "notes",
        labelKey: "notes",
        type: "textarea",
        max: 2000,
        section: "basic",
      },

      // — ทะเบียนทรัพย์สิน (ISO 27001 A.8 Asset management) —
      {
        key: "assetTag",
        labelKey: "assetTag",
        max: 100,
        section: "registry",
        list: true,
      },
      {
        key: "serialNumber",
        labelKey: "serialNumber",
        max: 100,
        section: "registry",
      },
      {
        key: "brand",
        labelKey: "brand",
        max: 100,
        section: "registry",
      },
      {
        key: "model",
        labelKey: "model",
        max: 100,
        section: "registry",
      },
      {
        key: "hostname",
        labelKey: "hostname",
        max: 150,
        section: "registry",
      },
      {
        key: "macAddress",
        labelKey: "macAddress",
        max: 50,
        section: "registry",
      },
      {
        key: "osName",
        labelKey: "osName",
        max: 150,
        section: "registry",
      },
      {
        key: "assetCategory",
        labelKey: "assetCategory",
        type: "select",
        max: 40,
        section: "registry",
        options: ASSET_CATEGORY_OPTIONS,
        defaultValue: "desktop",
      },
      {
        key: "dataClassification",
        labelKey: "dataClassification",
        type: "select",
        max: 40,
        section: "registry",
        options: DATA_CLASS_OPTIONS,
        defaultValue: "internal",
      },
      {
        key: "ownerName",
        labelKey: "ownerName",
        max: 150,
        section: "registry",
      },
      {
        key: "purchaseDate",
        labelKey: "purchaseDate",
        type: "date",
        section: "registry",
      },
      {
        key: "warrantyExpiry",
        labelKey: "warrantyExpiry",
        type: "date",
        section: "registry",
      },

      // — ประเมินความเสี่ยง (CIA / ISO 27005) —
      {
        key: "confidentiality",
        labelKey: "confidentiality",
        type: "select",
        max: 20,
        section: "risk",
        options: RISK_LEVEL_OPTIONS,
        defaultValue: "medium",
      },
      {
        key: "integrity",
        labelKey: "integrity",
        type: "select",
        max: 20,
        section: "risk",
        options: RISK_LEVEL_OPTIONS,
        defaultValue: "medium",
      },
      {
        key: "availability",
        labelKey: "availability",
        type: "select",
        max: 20,
        section: "risk",
        options: RISK_LEVEL_OPTIONS,
        defaultValue: "medium",
      },
      {
        key: "overallRisk",
        labelKey: "overallRisk",
        type: "select",
        max: 20,
        section: "risk",
        options: RISK_LEVEL_OPTIONS,
        defaultValue: "medium",
        list: true,
      },
      {
        key: "riskControls",
        labelKey: "riskControls",
        type: "textarea",
        max: 2000,
        section: "risk",
      },
      {
        key: "riskNotes",
        labelKey: "riskNotes",
        type: "textarea",
        max: 2000,
        section: "risk",
      },
      {
        key: "lastRiskAssessedAt",
        labelKey: "lastRiskAssessedAt",
        type: "date",
        section: "risk",
      },
      {
        key: "riskAssessor",
        labelKey: "riskAssessor",
        max: 150,
        section: "risk",
      },
    ],
  },
  software: {
    kind: "software",
    permission: "inventory.software",
    href: "/admin/software",
    navKey: "softwareDb",
    fields: [
      { key: "name", labelKey: "name", required: true, max: 200, list: true },
      {
        key: "department",
        labelKey: "department",
        max: 100,
        list: true,
      },
      { key: "version", labelKey: "version", max: 80, list: true },
      { key: "vendor", labelKey: "vendor", max: 150 },
      { key: "licenseKey", labelKey: "licenseKey", max: 255 },
      { key: "seats", labelKey: "seats", type: "number" },
      { key: "expiresAt", labelKey: "expiresAt", type: "date" },
      {
        key: "status",
        labelKey: "status",
        required: true,
        max: 30,
        defaultValue: "active",
        list: true,
      },
      { key: "notes", labelKey: "notes", type: "textarea", max: 2000 },
    ],
  },
  cctv: {
    kind: "cctv",
    permission: "inventory.cctv",
    href: "/admin/cctv-cameras",
    navKey: "cctvDb",
    fields: [
      { key: "name", labelKey: "name", required: true, max: 200, list: true },
      {
        key: "location",
        labelKey: "location",
        max: 200,
        list: true,
      },
      { key: "ipAddress", labelKey: "ipAddress", max: 80, list: true },
      { key: "channel", labelKey: "channel", max: 50 },
      { key: "nvrName", labelKey: "nvrName", max: 150 },
      {
        key: "status",
        labelKey: "status",
        required: true,
        max: 30,
        defaultValue: "active",
        list: true,
      },
      { key: "notes", labelKey: "notes", type: "textarea", max: 2000 },
    ],
  },
  iot: {
    kind: "iot",
    permission: "inventory.iot",
    href: "/admin/iot",
    navKey: "iotDb",
    fields: [
      { key: "name", labelKey: "name", required: true, max: 200, list: true },
      {
        key: "deviceType",
        labelKey: "deviceType",
        max: 100,
        list: true,
      },
      {
        key: "location",
        labelKey: "location",
        max: 200,
        list: true,
      },
      { key: "ipAddress", labelKey: "ipAddress", max: 80 },
      { key: "macAddress", labelKey: "macAddress", max: 50 },
      {
        key: "status",
        labelKey: "status",
        required: true,
        max: 30,
        defaultValue: "active",
        list: true,
      },
      { key: "notes", labelKey: "notes", type: "textarea", max: 2000 },
    ],
  },
};

export function isInventoryKind(value: string): value is InventoryKind {
  return (INVENTORY_KINDS as readonly string[]).includes(value);
}
