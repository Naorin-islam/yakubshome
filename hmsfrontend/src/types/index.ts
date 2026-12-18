export type UserRole = "ADMIN" | "OWNER" | "TENANT";

export interface User {
  id: number;
  name: string;
  username?: string | null;
  email: string;
  phone?: string | null;
  role: UserRole;
  nidNumber?: string | null;
  address?: string | null;
  avatar?: string | null;
  blocked?: boolean;
  createdAt?: string;
}

export interface LoginData {
  email: string;
  password: string;
}

export interface RegisterData {
  name: string;
  email: string;
  phone: string;
  password: string;
}

export type RoomStatus = "AVAILABLE" | "OCCUPIED" | "MAINTENANCE";

export interface RoomMedia {
  id: number;
  type: "IMAGE" | "VIDEO";
  fileName: string;
}

export interface Room {
  id: number;
  roomNumber: string;
  roomType: string;
  floor: string;
  size: string;
  rent: number;
  capacity: number;
  kitchens: number;
  washrooms: number;
  status: RoomStatus;
  description: string;
  media: RoomMedia[];
  tenancyId?: number | null;
  tenantId?: number | null;
  tenantName?: string | null;
  tenantPhone?: string | null;
}

export type RoomInput = Omit<
  Room,
  "id" | "media" | "tenancyId" | "tenantId" | "tenantName" | "tenantPhone"
>;

/** What visitors get: no tenant fields. */
export type PublicRoom = Omit<Room, "tenancyId" | "tenantId" | "tenantName" | "tenantPhone">;

export type ApplicationStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

export interface Application {
  id: number;
  userId: number;
  roomId: number;
  nidNumber: string;
  occupation: string;
  familyMembers: number;
  moveInDate: string;
  message: string;
  status: ApplicationStatus;
  ownerNote: string;
  createdAt: string;
  reviewedAt: string | null;
  applicantName: string;
  applicantEmail: string;
  applicantPhone: string | null;
  applicantAvatar: string | null;
  roomNumber: string;
  roomType: string;
  rent: number;
  roomStatus: RoomStatus;
}

export interface Tenancy {
  id: number;
  userId: number;
  roomId: number;
  startDate: string;
  endDate: string | null;
  monthlyRent: number;
  deposit: number;
  status: "ACTIVE" | "ENDED";
  name: string;
  email: string;
  phone: string | null;
  nidNumber: string | null;
  address: string | null;
  avatar: string | null;
  roomNumber: string;
  roomType: string;
  floor: string;
  dueAmount: number;
  bills?: Bill[];
}

export type BillStatus = "UNPAID" | "PARTIAL" | "PAID";

export interface Bill {
  id: number;
  tenancyId: number;
  month: string;
  rentAmount: number;
  previousReading: number;
  currentReading: number;
  units: number;
  unitRate: number;
  electricityAmount: number;
  otherCharges: number;
  otherNote: string;
  totalAmount: number;
  paidAmount: number;
  pendingAmount: number;
  dueDate: string;
  status: BillStatus;
  tenantName: string;
  tenantPhone: string | null;
  roomNumber: string;
  tenantUserId: number;
  payments?: Payment[];
}

export type PaymentMethod = "CASH" | "BKASH" | "NAGAD" | "ROCKET" | "BANK";
export type PaymentStatus = "PENDING" | "CONFIRMED" | "REJECTED";

export interface Payment {
  id: number;
  billId: number;
  userId: number;
  amount: number;
  method: PaymentMethod;
  transactionId: string;
  note: string;
  status: PaymentStatus;
  createdAt: string;
  reviewedAt: string | null;
  tenantName: string;
  tenantPhone: string | null;
  roomNumber: string;
  month: string;
  billTotal: number;
  billPaid: number;
}

export interface PaymentInput {
  billId: number;
  amount: number;
  method: PaymentMethod;
  transactionId: string;
  note: string;
}

export type MaintenanceStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";
export type MaintenancePriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";
export type MaintenanceCategory =
  | "ELECTRICAL"
  | "PLUMBING"
  | "FURNITURE"
  | "APPLIANCE"
  | "CLEANING"
  | "OTHER";

export interface MaintenanceRequest {
  id: number;
  userId: number;
  roomId: number | null;
  title: string;
  description: string;
  category: MaintenanceCategory;
  priority: MaintenancePriority;
  status: MaintenanceStatus;
  ownerResponse: string;
  createdAt: string;
  updatedAt: string;
  tenantName: string;
  tenantPhone: string | null;
  roomNumber: string | null;
}

export type ComplaintStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED";

export interface Complaint {
  id: number;
  userId: number;
  subject: string;
  details: string;
  status: ComplaintStatus;
  reply: string;
  createdAt: string;
  tenantName: string;
  tenantPhone: string | null;
  tenantAvatar: string | null;
  roomNumber: string | null;
}

export interface Notification {
  id: number;
  title: string;
  body: string;
  link: string;
  isRead: boolean;
  createdAt: string;
}

export interface Settings {
  propertyName: string;
  propertyAddress: string;
  ownerPhone: string;
  electricityUnitRate: number;
  billDueDay: number;
  currency?: string;
}

export interface DashboardSummary {
  month: string;
  rooms: { total: number; available: number; occupied: number; maintenance: number };
  activeTenants: number;
  pendingApplications: number;
  pendingPayments: number;
  openMaintenance: number;
  unpaidBills: number;
  totalDue: number;
  expectedRent: number;
  billedThisMonth: number;
  collectedThisMonth: number;
  income: { month: string; amount: number }[];
  recentPayments: {
    id: number;
    amount: number;
    method: PaymentMethod;
    status: PaymentStatus;
    createdAt: string;
    tenantName: string;
    roomNumber: string;
  }[];
  overdueBills: {
    id: number;
    month: string;
    totalAmount: number;
    paidAmount: number;
    dueDate: string;
    tenantName: string;
    roomNumber: string;
  }[];
}
